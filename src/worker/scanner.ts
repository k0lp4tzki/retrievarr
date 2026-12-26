/** Reads the connected apps at the start, every six hours and on request. Results stay in memory. */
import type { Log } from '../shared/log.ts';
import type { ScanError, ScanView } from '../shared/protocol.ts';
import { ArrError, type Target } from './arr.ts';
import type { Connections } from './connections.ts';
import { loadLibrary, type Library } from './library.ts';

const MINUTE = 60_000;
const EVERY = 6 * 60 * MINUTE;
/** After a failure that can pass by itself. With every further one, the wait gets twice as long. */
const AGAIN = 10 * MINUTE;
/** An app that is still starting looks like this. A wrong key does not get right by trying it again. */
const PASSING: ReadonlySet<ScanError> = new Set(['unreachable', 'timeout', 'unexpected_answer']);
/** Enough for a large library on a slow server. */
const LONGEST = 30 * MINUTE;

interface State {
  /** Ends the check that is running right now. */
  running: AbortController | null;
  library: Library | null;
  checkedAt: number | null;
  error: ScanError | null;
  /** When the last check ended, whatever came of it. */
  endedAt: number | null;
  /** So many in a row that may pass by themselves. */
  failures: number;
}

export class Scanner {
  readonly #states = new Map<string, State>();
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly connections: Connections,
    private readonly log: Log,
    private readonly load: (target: Target) => Promise<Library> = loadLibrary,
    private readonly longest = LONGEST,
    private readonly now = Date.now,
  ) {}

  start(): void {
    this.scanAll();
    // Looks at the clock instead of waiting for six hours. A server that sleeps at night would not count them.
    const look = () => this.scanDue().catch((error) => this.log('scan_crashed', { error: String(error) }));
    this.#timer = setInterval(look, MINUTE);
  }

  stop(): void {
    clearInterval(this.#timer);
    for (const id of [...this.#states.keys()]) this.forget(id);
  }

  scanAll(): void {
    for (const { id } of this.connections.list()) void this.scan(id);
  }

  /** Starts the checks whose time has come. */
  async scanDue(): Promise<void> {
    const due = this.connections.list().filter(({ id }) => this.#isDue(id));
    await Promise.all(due.map(({ id }) => this.scan(id)));
  }

  #isDue(id: string): boolean {
    const { endedAt, failures } = this.#state(id);
    const wait = failures > 0 ? Math.min(AGAIN * 2 ** (failures - 1), EVERY) : EVERY;
    // Also if the clock was set back: then nobody knows how long ago it was.
    return endedAt === null || Math.abs(this.now() - endedAt) >= wait;
  }

  async scan(id: string): Promise<void> {
    const state = this.#state(id);
    if (state.running) return;
    const run = new AbortController();
    state.running = run;
    const started = performance.now();
    let library: Library | null = null;
    let error: ScanError | null = null;
    try {
      const target = this.connections.target(id);
      if (typeof target === 'string') error = target;
      else library = await this.load({ ...target, ended: AbortSignal.any([run.signal, AbortSignal.timeout(this.longest)]) });
    } catch (thrown) {
      error = thrown instanceof ArrError ? thrown.code : 'unexpected_answer';
      if (!(thrown instanceof ArrError)) this.log('scan_crashed', { connection: id, error: String(thrown) });
    }
    // When one request fails, others of the same check may still be running. Nobody needs them any more.
    run.abort();
    // The connection was changed or removed in the meantime: this result belongs to the past.
    if (this.#states.get(id)?.running !== run) return;
    state.running = null;
    state.error = error;
    state.endedAt = this.now();
    state.failures = error && PASSING.has(error) ? state.failures + 1 : 0;
    if (library) {
      state.library = library;
      state.checkedAt = state.endedAt;
    }
    this.log(error ? 'scan_failed' : 'scan_done', {
      connection: id,
      seconds: Math.round((performance.now() - started) / 1000),
      ...(error ? { error } : { items: library?.entries.length ?? 0 }),
    });
  }

  /** After a change or removal, nothing of the old connection stays visible, and its app is left alone. */
  forget(id: string): void {
    this.#states.get(id)?.running?.abort();
    this.#states.delete(id);
  }

  library(id: string): Library | null {
    return this.#states.get(id)?.library ?? null;
  }

  /** Takes over what was read again in between. False if there is a newer check, which must not be overwritten. */
  replace(id: string, before: Library, after: Library): boolean {
    const state = this.#states.get(id);
    if (state?.library !== before) return false;
    state.library = after;
    return true;
  }

  view(id: string): ScanView {
    const state = this.#states.get(id);
    if (!state) return { state: 'waiting', error: null, checkedAt: null };
    const { running, error, checkedAt } = state;
    if (running) return { state: 'running', error: null, checkedAt };
    return { state: error ? 'failed' : 'done', error, checkedAt };
  }

  #state(id: string): State {
    let state = this.#states.get(id);
    if (!state) {
      state = { running: null, library: null, checkedAt: null, error: null, endedAt: null, failures: 0 };
      this.#states.set(id, state);
    }
    return state;
  }
}
