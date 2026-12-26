/** The searching part of the worker with a stand-in app, and with a clock that only moves when it is told to. */
import { Database } from 'bun:sqlite';
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { addMovie, emptyData, type Data } from '../dev/sample.ts';
import { DEFAULT_SETTINGS, type Kind, type Settings } from '../src/shared/protocol.ts';
import { Connections } from '../src/worker/connections.ts';
import { Scanner } from '../src/worker/scanner.ts';
import { Searcher } from '../src/worker/searcher.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { tempDir } from './app.ts';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const GB = 2 ** 30;

// No test here is about a power failure, and waiting for the disk would take most of the time.
const { run } = Database.prototype;
Database.prototype.run = function (this: Database, ...given: Parameters<typeof run>) {
  const done = run.apply(this, given);
  if (given[0] === 'PRAGMA foreign_keys = ON') run.call(this, 'PRAGMA synchronous = OFF');
  return done;
} as typeof run;

const ends: (() => void)[] = [];
/** To be called after each test. */
export const cleanUp = () => ends.splice(0).forEach((end) => end());

/** The clock of the computer can be set by hand. The time since its start cannot. */
export interface Clock {
  now: number;
  jumped: number;
}

export interface Options {
  settings?: Partial<Settings>;
  active?: boolean;
  /** Something that is there already, for a second program or after a restart. */
  dir?: string;
  arr?: FakeArr;
  clock?: Clock;
  /** Gets its hands on the store before the program does. */
  meddle?: (store: WorkerStore) => WorkerStore;
}

export type Stage = Awaited<ReturnType<typeof stage>>;

export async function stage(kind: Kind, data: Data, options: Options = {}) {
  const { active = true, dir = tempDir(), clock = { now: Date.now(), jumped: 0 }, meddle = (store) => store } = options;
  const now = () => clock.now;
  const arr = options.arr ?? startFakeArr(kind, { data });
  const elapsed = () => clock.now - clock.jumped;
  Object.assign(arr, { now, uptime: elapsed });
  const real = new WorkerStore(dir);
  const store = meddle(real);
  const connections = new Connections(store, new Vault('x'.repeat(40)), async () => {}, now);
  const known = connections.list()[0];
  const { id } = known ?? (await connections.create({ name: 'Test', kind, url: arr.url, key: arr.key }));
  if (!known || options.settings) real.saveSettings({ ...DEFAULT_SETTINGS, ...options.settings });
  const log: string[] = [];
  const write = (event: string, fields: object = {}) => void log.push(`${event} ${JSON.stringify(fields)}`);
  const scanner = new Scanner(connections, write, undefined, undefined, now);
  const searcher = new Searcher({ store, connections, scanner, log: write }, now, undefined, elapsed);
  await scanner.scan(id);
  if (active && !known) real.setActive(id, true);

  // Also the steps that the program begins by itself, when someone has changed something.
  const steps = new Set<Promise<void>>();
  const step = searcher.step.bind(searcher);
  searcher.step = (one) => {
    const begun: Promise<void> = step(one).finally(() => steps.delete(begun));
    steps.add(begun);
    return begun;
  };

  /** Until nothing is going on any more. */
  const settled = async () => {
    while (steps.size > 0) await Promise.all(steps);
  };

  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    searcher.stop();
    scanner.stop();
    real.close();
  };
  ends.push(end, () => arr.stop());

  return {
    arr,
    clock,
    connections,
    dir,
    end,
    id,
    log,
    scanner,
    searcher,
    store,
    settled,
    /** Whatever the app was asked to do. */
    orders: () => arr.seen.filter(({ method }) => method !== 'GET').map(({ body }) => JSON.parse(body)),
    /** What the app was asked to search, one list for each search. */
    searched: () => arr.commands.map(({ items }) => items),
    /** Lets the time pass, one step a minute, and reads the library whenever it is due. */
    pass: async (ms: number, each = MINUTE) => {
      for (const until = clock.now + ms; clock.now < until; ) {
        clock.now += each;
        await scanner.scanDue();
        // A step that the program began by itself may still be under way. While it is, another one does nothing.
        await settled();
        await searcher.step(id);
        await settled();
      }
    },
    /** Someone sets the clock of the computer. */
    jump: (ms: number) => {
      clock.now += ms;
      clock.jumped += ms;
    },
    /** The program ends and starts again with the same data, at the same app and at the same time. */
    restart: (more: Options = {}) => {
      end();
      return stage(kind, arr.data, { dir, arr, clock, ...more });
    },
  };
}

type MovieOptions = NonNullable<Parameters<typeof addMovie>[2]>;

/** So many movies that were never searched and have no file. */
export function movies(count: number, options: MovieOptions = {}) {
  const data = emptyData();
  const ids = Array.from({ length: count }, (_, i) => addMovie(data, `Film ${i}`, { file: null, lastSearch: null, ...options }));
  return { data, ids };
}
