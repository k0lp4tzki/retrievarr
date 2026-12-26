/** Setup, login and sessions. All decisions rest on what is stored here, never on what a client claims. */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { throttleKey } from './net.ts';
import type { EventName, Session, WebStore } from './store.ts';
import { Throttle } from '../shared/throttle.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const SESSION_LIFETIME = 7 * 24 * HOUR;
export const SESSION_IDLE = 24 * HOUR;
/** Someone who signed in from an address within this time is known there. */
export const KNOWN_FOR = 30 * 24 * HOUR;

/** 64 MiB and three passes per attempt make guessing expensive. */
export const PASSWORD_HASH = { algorithm: 'argon2id', memoryCost: 65_536, timeCost: 3 } as const;
export const MIN_PASSWORD = 12;

/** So many password checks may wait for their turn. */
const MAX_WAITING = 8;

/** Without I, L, O and U, which are easily misread. 16 characters are 80 random bits. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** The answer never says what was wrong. */
export type Failure = { failed: 'wrong' } | { failed: 'wait'; seconds: number } | { failed: 'busy' };
export interface Opened {
  /** For the cookie, which scripts cannot read. */
  cookie: string;
  /** For the page, which only sends it to this address and port. */
  token: string;
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

function newSession(now: number): { session: Session; opened: Opened } {
  const [cookie, token] = [randomBytes(32).toString('base64url'), randomBytes(32).toString('base64url')];
  return { session: { cookieHash: sha256(cookie), tokenHash: sha256(token), createdAt: now, seenAt: now }, opened: { cookie, token } };
}

function sameHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a, 'hex'), Buffer.from(b, 'hex')];
  return x.length === y.length && timingSafeEqual(x, y);
}

const sameName = (a: string, b: string): boolean => sha256(foldName(a)) === sha256(foldName(b));
const foldName = (name: string): string => name.normalize('NFKC').trim().toLowerCase();
const foldCode = (code: string): string =>
  code.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');

/**
 * The second half of the login. Browsers send cookies to every port of a server, so a cookie alone
 * could be collected by another program there. The token stays with this address and port.
 */
function holdsToken(session: Session, token: string | null): boolean {
  return token !== null && sameHash(sha256(token), session.tokenHash);
}

/** What an attempt counts against. */
type Limits = readonly { readonly throttle: Throttle; readonly key: string }[];

export class Auth {
  readonly #bySender = new Throttle(5, 15 * MINUTE);
  readonly #bySession = new Throttle(5, 15 * MINUTE);
  readonly #byAccount = new Throttle(30, 15 * MINUTE);
  /** Checked when there is no such name, so that the answer takes equally long. */
  readonly #decoy: Promise<string>;
  /** When a session was last used, as long as that could not be stored. */
  readonly #unstored = new Map<string, number>();
  #queue: Promise<unknown> = Promise.resolve();
  #waiting = 0;

  constructor(
    private readonly store: WebStore,
    private readonly now: () => number = Date.now,
  ) {
    this.#decoy = Bun.password.hash(randomBytes(24).toString('hex'), PASSWORD_HASH);
  }

  needsSetup(): boolean {
    return this.store.account() === null;
  }

  /** A new code for the log. Only its hash is stored, and the previous code becomes invalid. */
  newSetupCode(reset = false): string {
    const code = Array.from(randomBytes(16), (byte) => ALPHABET[byte & 31]).join('');
    if (reset) this.store.resetAccount(sha256(code));
    else this.store.setSetupCodeHash(sha256(code));
    return code.replace(/(.{4})(?=.)/g, '$1-');
  }

  async setup(input: { code: string; name: string; password: string }, address: string): Promise<Failure | null> {
    const expected = this.store.setupCodeHash();
    if (!expected || !sameHash(sha256(foldCode(input.code)), expected)) {
      // The right code is never held up. Nobody can guess 80 random bits, so a limit for it would only help
      // someone who wants to keep the owner out. This one just keeps event list and log short.
      return this.#take(this.#limitsFor(address)) ?? this.#wrong('setup_failed', address);
    }
    const password = await this.#costly(() => hashPassword(input.password));
    if (password === null) return { failed: 'busy' };
    if (!this.store.createAccount({ name: input.name.trim(), password }, expected)) return { failed: 'wrong' };
    // Usually, a forgotten password was tried a few times before. The login that follows must work at once.
    for (const key of [address, throttleKey(address)]) this.#bySender.clear(key);
    this.store.addEvent('setup_done', address, null, this.now());
    return null;
  }

  async login(input: { name: string; password: string }, address: string): Promise<Failure | Opened> {
    const limits = this.#limitsFor(address);
    const blocked = this.#take(limits);
    if (blocked) return blocked;
    // Asked at once: of several attempts at the same moment, only one is the last.
    const [senderIsOut, strangersAreOut] = limits.map(({ throttle, key }) => throttle.isUsedUp(key));
    const account = this.store.account();
    const stored = account?.password ?? (await this.#decoy);
    const right = await this.#costly(() => checkPassword(input.password, stored));
    if (right === null) return { failed: 'busy' };
    const opened = account && right && sameName(input.name, account.name) ? this.#open(account.password) : null;
    if (!opened) {
      const failure = this.#wrong('login_failed', address);
      if (senderIsOut) this.store.addEvent('login_blocked', address);
      if (strangersAreOut) this.store.addEvent('strangers_blocked', null);
      return failure;
    }
    this.#forgive(limits);
    this.store.addEvent('login_ok', address, null, this.now());
    return opened;
  }

  /** For what a stolen login alone must not be enough for. Null if the password is right. */
  async confirm(session: Session, password: string, address: string): Promise<Failure | null> {
    const checked = await this.#checkAgain(session, password, address);
    if (typeof checked !== 'string') return checked;
    // Someone may have signed out everywhere while the password was being checked.
    return this.store.session(session.cookieHash) ? null : { failed: 'wrong' };
  }

  /** The stored password if the given one is right. */
  async #checkAgain(session: Session, password: string, address: string): Promise<Failure | string> {
    // Counted for this session only: whoever has none must not be able to get in the way of this.
    const limits = [{ throttle: this.#bySession, key: session.cookieHash }];
    const blocked = this.#take(limits);
    if (blocked) return blocked;
    const stored = this.store.account()?.password ?? (await this.#decoy);
    const right = await this.#costly(() => checkPassword(password, stored));
    if (right === null) return { failed: 'busy' };
    if (!right) return this.#wrong('password_failed', address);
    this.#forgive(limits);
    return stored;
  }

  async changePassword(
    session: Session,
    input: { current: string; next: string },
    address: string,
  ): Promise<Failure | Opened> {
    const stored = await this.#checkAgain(session, input.current, address);
    if (typeof stored !== 'string') return stored;
    const password = await this.#costly(() => hashPassword(input.next));
    if (password === null) return { failed: 'busy' };
    // Every session ends, this one as well: someone may hold a copy of it. This device gets a new one.
    const { session: fresh, opened } = newSession(this.now());
    if (!this.store.setPassword(password, stored, fresh)) return this.#wrong('password_failed', address);
    this.store.addEvent('password_changed', address);
    return opened;
  }

  /**
   * Other programs on the same server can plant cookies with this name, even an old one of a session that
   * is still valid. So each one is tried until cookie and token belong together. There are never more
   * than about 300, because the server cuts off longer headers.
   */
  sessionFor(cookies: readonly string[], token: string | null, cookieIsEnough = false): Session | null {
    const now = this.now();
    for (const cookie of cookies) {
      const session = this.store.session(sha256(cookie));
      if (!session || !(cookieIsEnough || holdsToken(session, token))) continue;
      const seenAt = Math.max(session.seenAt, this.#unstored.get(session.cookieHash) ?? 0);
      const isOver = now - session.createdAt > SESSION_LIFETIME || now - seenAt > SESSION_IDLE;
      try {
        if (isOver) this.store.removeSession(session.cookieHash);
        else if (now - seenAt > MINUTE) {
          this.store.touchSession(session.cookieHash, now);
          this.#unstored.delete(session.cookieHash);
        }
      } catch {
        // The disk may be full. Its date decides whether a session counts, not whether this could be stored.
        // And the emergency stop must work above all when something else does not. Another program may have
        // locked the data as well. To wait for that takes seconds, so it is tried once a minute only.
        if (!isOver) this.#unstored.set(session.cookieHash, now);
      }
      if (!isOver) return session;
    }
    return null;
  }

  logout(session: Session, address: string): void {
    this.store.removeSession(session.cookieHash);
    this.store.addEvent('logout', address);
  }

  logoutAll(address: string): void {
    this.store.removeSessions();
    this.store.addEvent('logout_all', address);
  }

  /** Null if the password was changed or reset while it was being checked. */
  #open(checkedPassword: string): Opened | null {
    const now = this.now();
    this.store.removeExpiredSessions(now - SESSION_LIFETIME, now - SESSION_IDLE);
    const { session, opened } = newSession(now);
    return this.store.addSession(session, checkedPassword) ? opened : null;
  }

  /**
   * All strangers together have 30 attempts, so that many addresses do not help with guessing. An address
   * from which someone signed in before has its own, or strangers could use them up and lock out the owner.
   */
  #limitsFor(address: string): Limits {
    if (this.store.signedInFrom(address, this.now() - KNOWN_FOR)) return [{ throttle: this.#bySender, key: address }];
    return [
      { throttle: this.#bySender, key: throttleKey(address) },
      { throttle: this.#byAccount, key: 'strangers' },
    ];
  }

  /**
   * What is refused here counts nowhere. Otherwise strangers could use up the attempts of the owner, or
   * push a guesser out of the list with thousands of refused requests.
   */
  #take(limits: Limits): Failure | null {
    if (this.#waiting >= MAX_WAITING) return { failed: 'busy' };
    const now = this.now();
    const seconds = Math.max(...limits.map(({ throttle, key }) => throttle.wait(key, now)));
    if (seconds > 0) return { failed: 'wait', seconds };
    for (const { throttle, key } of limits) throttle.take(key, now);
    return null;
  }

  /** Only the own attempts, or a guesser would get new ones with every login of the owner. */
  #forgive(limits: Limits): void {
    for (const { throttle, key } of limits) {
      if (throttle === this.#byAccount) throttle.release(key);
      else throttle.clear(key);
    }
  }

  #wrong(event: EventName, address: string): Failure {
    this.store.addEvent(event, address);
    return { failed: 'wrong' };
  }

  /** One password check at a time, and a short queue. Otherwise a flood could use up the memory. */
  async #costly<T>(work: () => Promise<T>): Promise<T | null> {
    if (this.#waiting >= MAX_WAITING) return null;
    this.#waiting++;
    const turn = this.#queue.then(work);
    this.#queue = turn.catch(() => undefined);
    try {
      return await turn;
    } finally {
      this.#waiting--;
    }
  }
}

const foldPassword = (password: string): string => password.normalize('NFKC');
const hashPassword = (password: string) => Bun.password.hash(foldPassword(password), PASSWORD_HASH);
const checkPassword = (password: string, stored: string) => Bun.password.verify(foldPassword(password), stored);
