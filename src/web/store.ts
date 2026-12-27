/** What the web process keeps on disk: the account, sessions and the event list. Never an API key. */
import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { privateDir, privateFile } from '../shared/guard.ts';
import type { Log } from '../shared/log.ts';

export interface Account {
  name: string;
  password: string;
}

export interface Session {
  cookieHash: string;
  tokenHash: string;
  createdAt: number;
  seenAt: number;
}

export const EVENTS = [
  'setup_done',
  'setup_failed',
  'login_ok',
  'login_failed',
  'login_blocked',
  'strangers_blocked',
  'logout',
  'logout_all',
  'password_changed',
  'password_failed',
  'login_reset',
  'connection_created',
  'connection_changed',
  'connection_deleted',
  'contact_failed',
  'search_on',
  'search_off',
  'search_stopped',
  'search_resumed',
  'waits_reset',
  'files_accepted',
  'settings_changed',
] as const;
export type EventName = (typeof EVENTS)[number];

export interface EventRow {
  at: number;
  event: string;
  address: string | null;
  detail: string | null;
}

/** For each kind of event, so that a flood of one kind cannot push out the others. */
const KEEP_EVENTS = 500;

export class WebStore {
  readonly #db: Database;

  constructor(
    dir: string,
    private readonly log: Log = () => {},
  ) {
    privateDir(dir);
    const file = join(dir, 'web.db');
    this.#db = new Database(file, { create: true, strict: true });
    privateFile(file);
    this.#db.run('PRAGMA busy_timeout = 3000');
    // Not WAL: it needs memory that is shared through a file, and not every file system of a home server can do that.
    this.#db.run('PRAGMA journal_mode = DELETE');
    this.#db.run('PRAGMA secure_delete = ON');
    // The fixed id allows one account and one setup code at most, even if two requests race.
    this.#db.run(`CREATE TABLE IF NOT EXISTS account (
      id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT NOT NULL, password TEXT NOT NULL
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS setup (
      id INTEGER PRIMARY KEY CHECK (id = 1), codeHash TEXT NOT NULL
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS sessions (
      cookieHash TEXT PRIMARY KEY, tokenHash TEXT NOT NULL, createdAt INTEGER NOT NULL, seenAt INTEGER NOT NULL
    ) STRICT`);
    this.#db.run(`CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, event TEXT NOT NULL, address TEXT, detail TEXT
    ) STRICT`);
  }

  account(): Account | null {
    return this.#db.query<Account, []>('SELECT name, password FROM account WHERE id = 1').get();
  }

  /** False if an account exists already or the code was replaced. The code is used up in the same step. */
  createAccount(account: Account, codeHash: string): boolean {
    return this.#db.transaction(() => {
      const { changes } = this.#db
        .query(
          `INSERT INTO account (id, name, password)
           SELECT 1, $name, $password WHERE EXISTS (SELECT 1 FROM setup WHERE codeHash = $codeHash)
           ON CONFLICT DO NOTHING`,
        )
        .run({ ...account, codeHash });
      if (changes === 0) return false;
      this.#db.run('DELETE FROM setup');
      return true;
    })();
  }

  /**
   * Every other session ends in the same step. If only one of the two worked, someone could stay signed in
   * although the password is new. False if the password that was checked is no longer the current one.
   */
  setPassword(password: string, checked: string, session: Session): boolean {
    return this.#db.transaction(() => {
      const { changes } = this.#db.query('UPDATE account SET password = ? WHERE password = ?').run(password, checked);
      if (changes === 0) return false;
      this.removeSessions();
      return this.addSession(session, password);
    })();
  }

  setupCodeHash(): string | null {
    return this.#db.query<{ codeHash: string }, []>('SELECT codeHash FROM setup WHERE id = 1').get()?.codeHash ?? null;
  }

  setSetupCodeHash(codeHash: string): void {
    this.#db
      .query('INSERT INTO setup (id, codeHash) VALUES (1, $codeHash) ON CONFLICT (id) DO UPDATE SET codeHash = $codeHash')
      .run({ codeHash });
  }

  /** Only called by the command on the server itself, never by a request. */
  resetAccount(codeHash: string): void {
    this.#db.transaction(() => {
      this.#db.run('DELETE FROM account');
      this.removeSessions();
      this.setSetupCodeHash(codeHash);
      this.log('login_reset', { address: null });
      // Without this entry, logins from before the reset would still count. So then there is no reset.
      this.#note('login_reset', null, null, Date.now());
    })();
  }

  /** False if the password that was checked is no longer the current one. A check takes a moment. */
  addSession(session: Session, checked: string): boolean {
    const { changes } = this.#db
      .query(
        `INSERT INTO sessions (cookieHash, tokenHash, createdAt, seenAt)
         SELECT $cookieHash, $tokenHash, $createdAt, $seenAt
         WHERE EXISTS (SELECT 1 FROM account WHERE password = $checked)`,
      )
      .run({ ...session, checked });
    return changes > 0;
  }

  session(cookieHash: string): Session | null {
    return this.#db
      .query<Session, [string]>('SELECT cookieHash, tokenHash, createdAt, seenAt FROM sessions WHERE cookieHash = ?')
      .get(cookieHash);
  }

  touchSession(cookieHash: string, seenAt: number): void {
    this.#db.query('UPDATE sessions SET seenAt = ? WHERE cookieHash = ?').run(seenAt, cookieHash);
  }

  removeSession(cookieHash: string): void {
    this.#db.query('DELETE FROM sessions WHERE cookieHash = ?').run(cookieHash);
  }

  removeSessions(): void {
    this.#db.run('DELETE FROM sessions');
  }

  removeExpiredSessions(createdBefore: number, seenBefore: number): void {
    this.#db.query('DELETE FROM sessions WHERE createdAt < ? OR seenAt < ?').run(createdBefore, seenBefore);
  }

  /**
   * The list is short, so whoever has got in could still push out older entries. The log keeps them. It also
   * has those that cannot be stored: a full disk must not make something fail that has been done already.
   */
  addEvent(event: EventName, address: string | null, detail: string | null = null, at = Date.now()): void {
    this.log(event, { address, ...(detail === null ? {} : { detail }) });
    try {
      this.#note(event, address, detail, at);
    } catch (error) {
      this.log('event_not_stored', { event, error: String(error) });
    }
  }

  /** In one step, so that the disk is only waited for once. */
  #note(event: EventName, address: string | null, detail: string | null, at: number): void {
    this.#db.transaction(() => {
      this.#db.query('INSERT INTO events (at, event, address, detail) VALUES (?, ?, ?, ?)').run(at, event, address, detail);
      this.#db
        .query(
          `DELETE FROM events WHERE event = $event
           AND id <= (SELECT id FROM events WHERE event = $event ORDER BY id DESC LIMIT 1 OFFSET $keep)`,
        )
        .run({ event, keep: KEEP_EVENTS });
    })();
  }

  /** The newest ones first, and of each kind only so many. */
  events(ofEachKind: number): EventRow[] {
    return this.#db
      .query<EventRow, [number]>(
        `SELECT at, event, address, detail
         FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY event ORDER BY id DESC) AS place FROM events)
         WHERE place <= ? ORDER BY id DESC`,
      )
      .all(ofEachKind);
  }

  /**
   * Whoever created the account had the code from the log, so that counts as much as a login. What was
   * before a reset does not count: perhaps someone else had got in.
   */
  signedInFrom(address: string, since: number): boolean {
    return (
      this.#db
        .query(
          `SELECT 1 FROM events WHERE event IN ('login_ok', 'setup_done') AND address = ? AND at > ?
           AND id > IFNULL((SELECT MAX(id) FROM events WHERE event = 'login_reset'), 0) LIMIT 1`,
        )
        .get(address, since) !== null
    );
  }

  close(): void {
    this.#db.close();
  }
}
