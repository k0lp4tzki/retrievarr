/** Creates, changes and opens connections. API keys go in here and only come out towards the app itself. */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { keepOutOfLog } from '../shared/log.ts';
import { Refused, type ConnectionView, type InputOf, type Kind, type ScanError } from '../shared/protocol.ts';
import { cleanAddress } from '../shared/address.ts';
import { Throttle } from '../shared/throttle.ts';
import type { Target } from './arr.ts';
import type { StoredConnection, WorkerStore } from './store.ts';
import type { Vault } from './vault.ts';

const MAX_CONNECTIONS = 20;
/** Enough for typing mistakes, but far too few to search a network for open ports. */
const MAX_FAILURES = 10;
const FAILURE_WINDOW = 10 * 60_000;

const owner = (c: { id: string; kind: Kind; url: string }) => `${c.id}|${c.kind}|${c.url}`;

/** So many characters of a key in a row are no coincidence. */
const PART = 12;
const partsOf = (key: string): string[] => Array.from({ length: key.length - PART + 1 }, (_, at) => key.slice(at, at + PART));

/**
 * Someone may put a key into the wrong field. Names and addresses are stored and shown as they are, and
 * looking up an address even sends it through the network. Keys have 32 hexadecimal digits, and the field
 * for the name may cut them off. An address can contain that by chance, but no server is called just that.
 */
function refuseMisplaced(parts: readonly string[], name: string, url: string): void {
  // The address also as it would be looked up: a blank or a dot around a key is gone by then.
  const addresses = [url, cleanAddress(url) ?? ''];
  const typed = [name, ...addresses].join('\n').toLowerCase();
  const isKey = /[0-9a-f]{20}/i.test(name) || addresses.some((text) => /(^|\/)[0-9a-f]{32}\.*([:/]|$)/i.test(text));
  if (isKey || parts.some((part) => typed.includes(part.toLowerCase()))) throw new Refused('key_misplaced');
}

/** Takes the same time whatever is typed, so it does not tell how much of a guess was right. */
function isSame(stored: string | null, typed: string): boolean {
  const [a, b] = [stored ?? '', typed].map((key) => createHash('sha256').update(key).digest()) as [Buffer, Buffer];
  return timingSafeEqual(a, b);
}

export class Connections {
  readonly #failures = new Throttle(MAX_FAILURES, FAILURE_WINDOW);

  constructor(
    private readonly store: WorkerStore,
    private readonly vault: Vault,
    /** Asks the app who it is. Throws if the address or key is wrong. */
    private readonly probe: (target: Target) => Promise<void>,
    private readonly now = Date.now,
  ) {}

  list(): ConnectionView[] {
    return this.store.connections().map(({ id, name, kind, url }) => ({ id, name, kind, url }));
  }

  /** Address and key for the worker itself. This never becomes part of an answer. */
  target(id: string): Target | ScanError {
    const stored = this.#stored(id);
    const key = this.vault.unseal(stored.sealedKey, owner(stored));
    if (key === null) return 'key_unreadable';
    keepOutOfLog(key);
    return { kind: stored.kind, url: stored.url, key };
  }

  async create(input: InputOf<'connections.create'>): Promise<{ id: string }> {
    keepOutOfLog(input.key);
    refuseMisplaced(partsOf(input.key), input.name, input.url);
    const url = cleanAddress(input.url);
    if (!url) throw new Refused('bad_address');
    const refuse = () => {
      if (this.list().length >= MAX_CONNECTIONS) throw new Refused('too_many_connections');
      this.#refuseDuplicate(input.kind, url);
      this.#refuseSameKey(input.kind, input.key);
    };
    refuse();
    await this.#contact({ kind: input.kind, url, key: input.key });
    // An answer can take ten seconds. Others may have been added in the meantime.
    refuse();
    const id = `c-${randomBytes(6).toString('hex')}`;
    const connection = { id, name: input.name, kind: input.kind, url };
    this.store.add({ ...connection, sealedKey: this.vault.seal(input.key, owner(connection)) });
    return { id };
  }

  async update(input: InputOf<'connections.update'>): Promise<{ id: string }> {
    if (input.key) keepOutOfLog(input.key);
    const before = this.#stored(input.id);
    // The stored key counts as a whole only, or as much of it as fits into a name. The answer confirms what
    // was typed, so with less, someone with a stolen login could find out a key character by character.
    const stored = input.key ? null : this.vault.unseal(before.sealedKey, owner(before))?.slice(0, 40);
    refuseMisplaced(input.key ? partsOf(input.key) : stored ? [stored] : [], input.name, input.url);
    const url = cleanAddress(input.url);
    if (!url) throw new Refused('bad_address');
    const moved = url !== before.url;
    // Otherwise a hijacked session could point the address at its own server and collect the key.
    if (moved && !input.key) throw new Refused('key_required');
    if (moved) this.#refuseDuplicate(before.kind, url);
    let { sealedKey } = before;
    if (input.key) {
      this.#refuseSameKey(before.kind, input.key, before.id);
      await this.#contact({ kind: before.kind, url, key: input.key });
      if (moved) this.#refuseDuplicate(before.kind, url);
      this.#refuseSameKey(before.kind, input.key, before.id);
      sealedKey = this.vault.seal(input.key, owner({ ...before, url }));
    }
    // An answer can take ten seconds. What was deleted or changed in the meantime stays that way.
    if (!this.store.replace(before, { name: input.name, url, sealedKey })) throw new Refused('changed_meanwhile');
    return { id: before.id };
  }

  remove(id: string): { name: string } {
    const { name } = this.#stored(id);
    this.store.remove(id, this.now());
    return { name };
  }

  #stored(id: string): StoredConnection {
    const found = this.store.connections().find((c) => c.id === id);
    if (!found) throw new Refused('not_found');
    return found;
  }

  #refuseDuplicate(kind: Kind, url: string): void {
    if (this.list().some((c) => c.kind === kind && c.url === url)) throw new Refused('already_connected');
  }

  /** One server often has several addresses. The same app twice would be searched twice as much as allowed. */
  #refuseSameKey(kind: Kind, key: string, own?: string): void {
    const others = this.store.connections().filter((c) => c.kind === kind && c.id !== own);
    if (others.some((c) => isSame(this.vault.unseal(c.sealedKey, owner(c)), key))) throw new Refused('same_key');
  }

  /**
   * Only a connection that works is stored. Every failure gives the same answer, and there are few
   * attempts, because the time an answer takes also tells something. So this cannot be used to find
   * out what runs in the home network.
   */
  async #contact(target: Target): Promise<void> {
    if (this.#failures.take('contact', this.now()) > 0) throw new Refused('too_many_failures');
    try {
      await this.probe(target);
    } catch {
      throw new Refused('no_contact');
    }
    this.#failures.release('contact');
  }
}
