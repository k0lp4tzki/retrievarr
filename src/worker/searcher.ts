/**
 * Starts the searches: for each app one at a time and within the limits. Before each one, the app is
 * asked whether it can take it, and the item is read again, because the apps themselves search and
 * load whatever they are told to.
 */
import { uptime } from 'node:os';
import type { Log } from '../shared/log.ts';
import { LIMITS, REASONS, type Outcome, type Pause, type PauseCode, type SearchView } from '../shared/protocol.ts';
import { clip, maybe, pick } from '../shared/schema.ts';
import { ArrError, readOne, startSearch, type Order, type Target } from './arr.ts';
import {
  bytesToCome,
  countDownloads,
  itemsIn,
  readCondition,
  readRootFolders,
  rootOf,
  type Download,
  type RootFolder,
} from './condition.ts';
import type { Connections } from './connections.ts';
import { date, readAgain, type Library } from './library.ts';
import { buildPlan, dueAgain, nextAttempt, nextSlot, spend, usedBudget, type Memory, type Plan, type Search } from './plan.ts';
import type { Scanner } from './scanner.ts';
import type { StoredSearch, WorkerStore } from './store.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const GB = 2 ** 30;

const EVERY = 15_000;
/** So long nothing is tried when an app cannot take a search, or when nothing is due. */
const REST = 10 * MINUTE;
/** Milliseconds by which the two clocks of a computer may drift apart before it is worth to show another time. */
const SAME = 2000;
/** Longer than any search. An app that was set up anew never says that it is over. */
const LONGEST_SEARCH = 6 * HOUR;
/** The library is read every six hours. After a day without that, something is wrong. */
const OLDEST_CHECK = 24 * HOUR;
/** So many items in a row may turn out to be settled. The next step goes on from there. */
const MAX_TRIES = 5;
/** If more files than this vanish within a day, it is rather a disk that is missing. */
const MAX_LOST = 20;
/** The apps notice a missing disk one title after the other, so a check can fall right into the middle of it. */
const LOST_WITHIN = DAY;

interface Folders {
  readonly at: number;
  readonly roots: readonly RootFolder[];
  /** What was still to come when the free space was read. */
  readonly toCome: number;
}

interface Lane {
  /** Ends the step that is running right now. */
  step: AbortController | null;
  /** Something has changed during the step, so what it says at its end may no longer be true. */
  woken: boolean;
  /** Without a pause, there was just nothing to do. It ends earlier if the library was read again. */
  rest: { readonly until: number; readonly pause: Pause | null; readonly checkedAt: number | null } | null;
  /** Why some items are left out, although others can be searched. */
  skipped: Pause | null;
  /** The last pause in the log, so that it does not appear there every ten minutes. */
  logged: PauseCode | null;
  /** The last check of the library that was looked at as a whole. */
  examined: number | null;
  folders: Folders | null;
}

/** What a step says at its end. Null means: go on with the next one, a few seconds later. */
type Result = Pause | 'nothing due' | null;

/** The emergency stop, the switch or a limit got in between, right before the search would have gone out. */
class NotAllowed extends Error {}

interface Parts {
  readonly store: WorkerStore;
  readonly connections: Pick<Connections, 'list' | 'target'>;
  readonly scanner: Pick<Scanner, 'library' | 'view' | 'replace' | 'scan'>;
  readonly log: Log;
}

const pauseFor = (code: PauseCode, more: Partial<Pause> = {}): Pause => ({ code, error: null, found: null, limit: null, ...more });

const commandShape = pick({ status: clip(20), message: maybe(clip(300)), started: date });

export class Searcher {
  readonly #lanes = new Map<string, Lane>();
  /** When searches went out, on a clock that nobody can set. The dates on disk come from one that can jump. */
  readonly #sent = new Map<string, readonly number[]>();
  /** By how much the two clocks are apart, for the page only. */
  #apart = Number.NaN;
  /** Also kept here, so that the stop works even if it cannot be written to the disk. */
  #stopped: boolean;
  #stopIsStored: boolean;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly parts: Parts,
    private readonly now = Date.now,
    private readonly every = EVERY,
    /** Not performance.now: that one stands still while the computer sleeps. */
    private readonly elapsed = () => uptime() * 1000,
  ) {
    this.#stopped = parts.store.isStopped();
    this.#stopIsStored = this.#stopped;
  }

  start(): void {
    this.#timer = setInterval(() => {
      try {
        this.#stepAll();
      } catch (error) {
        // For example while another program has locked the data. An error in a timer would end the program,
        // and with it an emergency stop that could not be written to the disk. So the next turn tries again.
        this.parts.log('search_crashed', { error: String(error) });
      }
    }, this.every);
  }

  /** The end of the program. Not to be confused with the emergency stop. */
  stop(): void {
    clearInterval(this.#timer);
    for (const id of [...this.#lanes.keys()]) this.forget(id);
  }

  /** After a change or removal, nothing that was meant for the old connection goes on. */
  forget(id: string): void {
    this.#lanes.get(id)?.step?.abort();
    this.#lanes.delete(id);
  }

  /** Someone may have stopped another program with the same data. */
  isStopped(): boolean {
    return this.#stopped || this.parts.store.isStopped();
  }

  /** False if the stop would be gone after a restart, for example because the disk is full. */
  isStopStored(): boolean {
    return this.#stopIsStored || !this.#stopped;
  }

  /** False if it was pressed already. A search that an app has taken cannot be called back. */
  emergencyStop(): boolean {
    const changed = !this.#stopped;
    this.#stopped = true;
    for (const lane of this.#lanes.values()) lane.step?.abort();
    const error = this.#storeStop();
    if (error !== null) this.parts.log('stop_not_stored', { error });
    return changed;
  }

  resume(): boolean {
    const changed = this.isStopped();
    // First on the disk: if that fails, the stop stays.
    this.parts.store.setStopped(false);
    this.#stopped = false;
    this.#stopIsStored = false;
    this.wake();
    return changed;
  }

  /** What went wrong. With every step, it is tried again until it works. */
  #storeStop(): string | null {
    if (this.#stopIsStored) return null;
    try {
      this.parts.store.setStopped(true);
      this.#stopIsStored = true;
      return null;
    } catch (error) {
      return String(error);
    }
  }

  /** Something has changed: whatever was in the way is looked at again right now. */
  wake(): void {
    for (const lane of this.#lanes.values()) Object.assign(lane, { rest: null, skipped: null, folders: null, woken: true });
    this.#stepAll();
  }

  #stepAll(): void {
    for (const { id } of this.parts.connections.list()) void this.step(id);
  }

  /** What would be searched. The page shows the same plan that the searches follow. */
  plan(id: string, skip?: (search: Search) => boolean): Plan {
    const { store, scanner } = this.parts;
    const library = scanner.library(id);
    if (!library) return { at: this.now(), due: [], skipped: [], loading: [], waiting: [] };
    const more = { credit: store.credit(id), ...(skip ? { skip } : {}) };
    return buildPlan(library, store.settings(), this.now(), { ...this.memory(id), ...more });
  }

  /** When something is due again, if nothing changes until then. The page counts down to it. */
  dueAgain(id: string, plan = this.plan(id)): number | null {
    const { store, scanner } = this.parts;
    const library = scanner.library(id);
    // Not a moment later than the plan, or what gets its turn in between would be missing in both.
    return library && dueAgain(library, store.settings(), plan.at, this.memory(id), plan);
  }

  /** What is known about earlier searches, to work out when an item is due again. */
  memory(id: string): Memory {
    const { store } = this.parts;
    return { attempts: store.attempts(id), queued: store.queued(id) };
  }

  view(id: string): SearchView {
    const { store } = this.parts;
    const now = this.now();
    const active = store.isActive(id);
    const running = store.running(id);
    const rest = this.#rest(id);
    const slot = this.#shownSlot(id);
    const isOff = !active || this.isStopped();
    const state = running ? 'searching' : isOff ? 'off' : !rest ? 'waiting' : rest.pause ? 'paused' : 'idle';
    return {
      active,
      state,
      now: running && { ...running, episodes: [...running.episodes] },
      next: rest ? rest.until : slot > now ? Math.ceil(slot) : null,
      pause: rest?.pause ?? null,
      skipped: isOff ? null : (this.#lanes.get(id)?.skipped ?? null),
      lost: store.lost(id),
      used: usedBudget(store.searchTimes(id, now), now),
      last: store.lastSearch(id),
    };
  }

  /** From when on the limits allow the next search. In the past if they allow it now. */
  #slot(id: string): number {
    const { store } = this.parts;
    const settings = store.settings();
    const [now, elapsed] = [this.now(), this.elapsed()];
    const wait = nextSlot(this.#sent.get(id) ?? [], settings, elapsed) - elapsed;
    return Math.max(nextSlot(store.searchTimes(id, now), settings, now), now + wait);
  }

  /**
   * The same for the page. The two clocks are read one after the other, and one of them is coarse, so the date
   * would move by some milliseconds with every look, and the page would take that for something new.
   */
  #shownSlot(id: string): number {
    const { store } = this.parts;
    const settings = store.settings();
    const [now, elapsed] = [this.now(), this.elapsed()];
    if (!(Math.abs(now - elapsed - this.#apart) < SAME)) this.#apart = now - elapsed;
    return Math.max(nextSlot(store.searchTimes(id, now), settings, now), nextSlot(this.#sent.get(id) ?? [], settings, elapsed) + this.#apart);
  }

  #lane(id: string): Lane {
    let lane = this.#lanes.get(id);
    if (!lane) {
      lane = { step: null, woken: false, rest: null, skipped: null, logged: null, examined: null, folders: null };
      this.#lanes.set(id, lane);
    }
    return lane;
  }

  #rest(id: string): Lane['rest'] {
    const rest = this.#lanes.get(id)?.rest ?? null;
    if (!rest || rest.checkedAt !== this.parts.scanner.view(id).checkedAt) return null;
    // If the clock was set back, the rest is over as well.
    return rest.until > this.now() && rest.until <= this.now() + REST ? rest : null;
  }

  /** Does one thing for one app: looks how its last search went, or starts the next one if that is allowed. */
  async step(id: string): Promise<void> {
    if (this.#stopped) this.#storeStop();
    const lane = this.#lane(id);
    if (lane.step || this.#rest(id)) return;
    const step = new AbortController();
    lane.step = step;
    lane.woken = false;
    const { checkedAt } = this.parts.scanner.view(id);
    let result: Result;
    let next = Infinity;
    try {
      this.parts.store.noticeFuture(this.now());
      this.#examine(id, lane);
      result = await this.#next(id, lane, step.signal);
      // Still in here, because another program may lock the data at any moment.
      if (result === 'nothing due') next = this.dueAgain(id) ?? Infinity;
    } catch (error) {
      if (error instanceof ArrError) result = pauseFor('no_answer', { error: error.code });
      else {
        // Its own fault, for example with a full disk. Not to be blamed on the app.
        result = pauseFor('own_error');
        if (!step.signal.aborted) this.parts.log('search_crashed', { connection: id, error: String(error) });
      }
    }
    lane.step = null;
    if (!result || step.signal.aborted || lane.woken) return;
    const pause = result === 'nothing due' ? null : result;
    lane.rest = { until: Math.min(this.now() + REST, next), pause, checkedAt };
    if (pause && pause.code !== lane.logged) this.parts.log('search_paused', { connection: id, ...pause });
    lane.logged = pause?.code ?? null;
  }

  /**
   * Looks once at every new check of the library, also in the dry run. If a disk is missing, the apps
   * forget its files and call everything on it missing. Then all of it would be loaded again.
   */
  #examine(id: string, lane: Lane): void {
    const { store, scanner, log } = this.parts;
    const { checkedAt } = scanner.view(id);
    const library = scanner.library(id);
    if (!library || checkedAt === lane.examined) return;
    this.#noteQueue(id, library);
    const before = store.files(id);
    const now = this.now();
    const lately = new Map([...store.vanished(id)].filter(([, at]) => Math.abs(now - at) < LOST_WITHIN));
    const vanished = new Map<number, number>();
    for (const { id: item, reason } of library.entries) {
      const at = lately.get(item) ?? (before.has(item) ? now : null);
      if (reason === 'missing' && at !== null) vanished.set(item, at);
    }
    // What vanished while it was being read shows up as missing the next time only.
    const there = [...withFile(library), ...library.unread.filter((item) => before.has(item) || lately.has(item))];
    const lost = vanished.size;
    if (lost > MAX_LOST) {
      // What has arrived or come back in the meantime can vanish as well. What is there now comes first, because only so many are kept.
      store.setLost(id, vanished, new Set([...there, ...vanished.keys(), ...before]));
      log('files_lost', { connection: id, lost });
    } else store.saveFiles(id, there, vanished);
    lane.examined = checkedAt;
  }

  /** Someone has said that these files are gone for good. Only as many as they have seen: by now, a whole disk may be missing. */
  acceptLoss(id: string, seen: number): 'accepted' | 'not_checked' | 'more_lost' {
    const { store, scanner } = this.parts;
    const library = scanner.library(id);
    if (!library) return 'not_checked';
    this.#examine(id, this.#lane(id));
    const lost = store.lost(id);
    if (lost > seen) return 'more_lost';
    // Only the ones that were counted. Others may have vanished since the check, or during it. The next one finds them.
    const counted = store.vanished(id);
    if (lost > 0) store.saveFiles(id, [...store.files(id)].filter((item) => !counted.has(item)));
    this.wake();
    return 'accepted';
  }

  #noteQueue(id: string, { entries, loading }: Library): void {
    const items = entries.filter((entry) => loading.has(entry.id)).map((entry) => entry.id);
    this.parts.store.sawQueued(id, items, this.now());
  }

  async #next(id: string, lane: Lane, ended: AbortSignal): Promise<Result> {
    const { store, connections, scanner } = this.parts;
    const target = (): Target => {
      const found = connections.target(id);
      if (typeof found === 'string') throw new ArrError(found);
      return { ...found, ended };
    };

    // Also after a stop: only then does the page not claim for ever that something is running.
    const running = store.running(id);
    if (running) return this.#follow(id, lane, target, running);

    if (this.isStopped() || !store.isActive(id)) return null;
    const lost = store.lost(id);
    if (lost > 0) return pauseFor('files_lost', { found: lost });
    if (this.#slot(id) > this.now()) return null;
    const { state, checkedAt, error } = scanner.view(id);
    if (checkedAt === null || Math.abs(this.now() - checkedAt) > OLDEST_CHECK) {
      return state === 'failed' ? pauseFor('not_checked', { error }) : null;
    }
    lane.skipped = null;
    if (this.plan(id).due.length === 0) return 'nothing due';

    const app = target();
    const { downloads, problem } = await readCondition(app);
    const library = scanner.library(id);
    if (library) {
      const updated = { ...library, loading: itemsIn(downloads, library.entries) };
      if (scanner.replace(id, library, updated)) this.#noteQueue(id, updated);
    }
    if (problem) return pauseFor(problem);
    const { maxQueue, minFree } = store.settings();
    const attempts = store.attempts(id);
    const found = countDownloads(downloads, (item) => attempts.has(item));
    if (found >= maxQueue) return pauseFor('queue_full', { found, limit: maxQueue });
    const folders = minFree > 0 ? await this.#readFolders(lane, app, downloads, minFree) : null;
    return this.#choose(id, lane, app, folders, minFree);
  }

  /**
   * The app looks at its disks for this and may wake them up, so an answer counts for an hour. Unless
   * something is wrong: someone may make room, and a disk that was only asleep is awake the next time.
   */
  async #readFolders(lane: Lane, target: Target, downloads: readonly Download[], minFree: number): Promise<Folders> {
    const toCome = bytesToCome(downloads);
    const known = lane.folders;
    const lasts = known?.roots.some((root) => problemWith(root, known.toCome, minFree)) ? REST : HOUR;
    // What has arrived since then is no longer to come, but was not taken off the free space either.
    if (known && Math.abs(this.now() - known.at) < lasts) return { ...known, toCome: Math.max(known.toCome, toCome) };
    lane.folders = { at: this.now(), roots: await readRootFolders(target), toCome };
    return lane.folders;
  }

  /** Goes through the plan until its first search has just proved that it is still needed. */
  async #choose(id: string, lane: Lane, target: Target, folders: Folders | null, minFree: number): Promise<Result> {
    const { store, scanner } = this.parts;
    /** Many items share the same folder. */
    const known = new Map<string | null, Pause | null>();
    const problemOf = ({ folder }: Search): Pause | null => {
      if (!known.has(folder)) known.set(folder, problemIn(folders, folder, minFree));
      return known.get(folder) ?? null;
    };

    let latest = scanner.library(id);
    const justRead = new Set<string>();
    for (let tries = 0; tries <= MAX_TRIES; tries++) {
      const library = scanner.library(id);
      if (!library) return null;
      // A whole check has ended in the meantime. It may have begun long ago.
      if (library !== latest) justRead.clear();
      const plan = this.plan(id, (search) => problemOf(search) !== null);
      const [search] = plan.due;
      const [left] = plan.skipped;
      const problem = left ? problemOf(left) : null;
      if (!search) return problem ?? 'nothing due';
      lane.skipped = problem;
      const place = { id: search.ids[0] ?? 0, series: search.series, season: search.season };
      const name = place.series === null ? `${place.id}` : `${place.series}/${place.season}`;
      if (justRead.has(name)) return this.#send(id, target, search, plan);
      const fresh = await readAgain(target, library, place, this.now());
      if (!scanner.replace(id, library, fresh)) continue;
      latest = fresh;
      justRead.add(name);
      // At the last check, it still had a file. It may be the only one, or the first of a whole disk that is
      // missing. Only a look at everything can tell, and the next step goes on from there.
      const before = store.files(id);
      if (fresh.entries.some((entry) => entry.reason === 'missing' && before.has(entry.id))) {
        await scanner.scan(id);
        const { state, error } = scanner.view(id);
        return state === 'failed' ? pauseFor('not_checked', { error }) : null;
      }
    }
    return null;
  }

  async #send(id: string, target: Target, search: Search, plan: Plan): Promise<Result> {
    const { store, scanner, log } = this.parts;
    const at = this.now();
    const attempts = store.attempts(id);
    const items = new Set(search.ids);
    const entries = scanner.library(id)?.entries.filter((entry) => items.has(entry.id)) ?? [];
    const open = REASONS.filter((reason) => plan.due.some((other) => other.reason === reason));
    const noted = {
      search,
      attempts: entries.map((entry) => nextAttempt(entry, attempts, at)),
      credit: spend(store.credit(id), open, store.settings().weights, search.reason),
    };
    let row = null as number | null;
    try {
      const command = await startSearch(target, orderOf(search), () => {
        // If a check has ended in the meantime, many files may be gone. The next step looks at that first.
        const isExamined = scanner.view(id).checkedAt === this.#lane(id).examined;
        if (isExamined && !this.#stopped && this.#slot(id) <= this.now()) row = store.begin(id, at, noted);
        if (row === null) throw new NotAllowed();
        this.#sent.set(id, [...(this.#sent.get(id) ?? []), this.elapsed()].slice(-LIMITS.perDay.max));
        // With the title, because whoever deletes the connection deletes its history. The log stays. It may be
        // slow, so it has to wait until the search is on its way: nothing may come between that and the permit.
        const { scope, title, season, episodes, reason } = search;
        const episode = scope === 'episode' ? episodes.join('+') : null;
        const started = { connection: id, search: row, scope, title, season, episode, reason };
        queueMicrotask(() => log('search_started', started));
      });
      store.accepted(row ?? 0, command);
      return null;
    } catch (error) {
      if (error instanceof NotAllowed) {
        log('search_held', { connection: id });
        return 'nothing due';
      }
      if (row === null) throw error;
      const code = error instanceof ArrError ? error.code : 'unexpected_answer';
      const refused = isRefusal(error);
      if (refused) store.refused(row, id, search.ids, attempts);
      else store.end(row, 'unknown');
      log('search_failed', { connection: id, search: row, refused, error: code });
      return pauseFor(refused ? 'refused' : 'no_answer', { error: code });
    }
  }

  /** Asks how a search went. The apps know that for some minutes only. */
  async #follow(id: string, lane: Lane, target: () => Target, search: StoredSearch): Promise<Result> {
    const { store, log } = this.parts;
    const end = (outcome: Exclude<Outcome, 'running'>, grabbed: number | null = null): null => {
      store.end(search.id, outcome, grabbed);
      if (outcome === 'no_indexer') store.notAsked(id, search.at);
      // There is more to come now, and soon less space.
      if (grabbed !== 0) lane.folders = null;
      log('search_ended', { connection: id, search: search.id, outcome, grabbed });
      return null;
    };
    // Without a number, the program ended before the answer arrived.
    if (search.command === null || Math.abs(this.now() - search.at) > LONGEST_SEARCH) return end('unknown');
    const app = target();
    const command = await readOne(app, 'command', search.command, commandShape);
    if (!command) return end('unknown');
    if (command.status === 'queued' || command.status === 'started') return null;
    if (command.status !== 'completed') return end('failed');
    // More than three digits are not a result but nonsense, and their sum could become too large to be shown.
    const number = /\b(\d{1,3}) reports? downloaded/.exec(command.message ?? '')?.[1];
    const grabbed = number === undefined ? null : Number(number);
    if (grabbed === 0 && !(await this.#wasAsked(id, app, search, command.started))) return end('no_indexer', 0);
    return end('done', grabbed);
  }

  /**
   * An app that has no indexer for an item also says that its search was successful. The only sign is
   * that it does not note the time of the search. True as well if that cannot be found out.
   */
  async #wasAsked(id: string, target: Target, search: StoredSearch, started: number | null): Promise<boolean> {
    const { scanner } = this.parts;
    const library = scanner.library(id);
    if (!library || started === null) return true;
    const { item, series, season } = search;
    const fresh = await readAgain(target, library, { id: item, series, season }, this.now()).catch(() => null);
    if (!fresh) return true;
    scanner.replace(id, library, fresh);
    const entry = fresh.entries.find((one) => one.id === item && one.series === series);
    return !entry || (entry.lastSearch !== null && entry.lastSearch >= started);
  }
}

const withFile = ({ entries }: Library): number[] => entries.filter(({ file }) => file).map(({ id }) => id);

/** Why nothing should be loaded into a folder at the moment. Nothing is known about one that is in no root folder. */
function problemIn(folders: Folders | null, folder: string | null, minFree: number): Pause | null {
  const root = rootOf(folder, folders?.roots ?? []);
  return folders && root && problemWith(root, folders.toCome, minFree);
}

function problemWith(root: RootFolder, toCome: number, minFree: number): Pause | null {
  if (!root.accessible) return pauseFor('no_folder');
  // If not even the app can say how much space is left, something is wrong with that disk.
  if (root.free === null) return pauseFor('no_space', { limit: minFree });
  const free = Math.floor((root.free - toCome) / GB);
  return free < minFree ? pauseFor('no_space', { found: Math.max(free, 0), limit: minFree }) : null;
}

/**
 * Only then it is certain that the app has not taken the search. A server in between can answer with an
 * error although the message got through, and an app that breaks down after that still remembers it.
 */
const isRefusal = (error: unknown): boolean =>
  error instanceof ArrError && error.status !== undefined && (error.status < 500 || error.status === 503);

const orderOf = ({ scope, ids, series, season }: Search): Order =>
  scope === 'season' ? { scope, series: series ?? 0, season: season ?? 0 } : { scope, id: ids[0] ?? 0 };
