/** Which searches are due, in which order, when and why. Nothing here contacts an app. */
import { REASONS, type Reason, type Settings } from '../shared/protocol.ts';
import type { Entry, Library } from './library.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Days to wait after the first, second and third search in a row without success, and after every later one. */
const WAITS = [7, 14, 30, 90] as const;

export interface Search {
  readonly scope: 'movie' | 'episode' | 'season';
  /** The movie, or the open episodes. Afterwards, all of them count as searched. */
  readonly ids: readonly number[];
  readonly series: number | null;
  readonly folder: string | null;
  readonly title: string;
  readonly season: number | null;
  readonly episodes: readonly number[];
  readonly reason: Reason;
  readonly counts: Readonly<Record<Reason, number>>;
  /** Null for a whole season and for something that is missing. */
  readonly quality: string | null;
  readonly score: number | null;
  readonly cutoff: string | null;
  readonly minScore: number;
  readonly targetScore: number;
  readonly lastSearch: number | null;
  /** From when on it may run. Null if none of the items was ever searched or loaded. */
  readonly due: number | null;
  /** Stands in the queue of the app, at least a part of it. */
  readonly loading: boolean;
  readonly released: number | null;
}

export interface Plan {
  /** The moment it was made for. */
  readonly at: number;
  /** May run now, in the order in which they will. */
  readonly due: readonly Search[];
  /** Due as well, but nothing can be done for them at the moment. */
  readonly skipped: readonly Search[];
  /** Stand in the queue of the app. A search could load a second release on top of that. */
  readonly loading: readonly Search[];
  /** Were searched or loaded not long ago. The one that is due first comes first. */
  readonly waiting: readonly Search[];
}

/** With a wrong clock, the date of a search can lie in the future. */
export interface Dated {
  readonly at: number;
  /** When it was noticed that this date lies in the future. */
  readonly met: number | null;
}

/** What the program remembers about its own searches for one item. */
export interface Attempt extends Dated {
  /** So many in a row for the same cause. 0 after someone has started the counting anew. */
  readonly count: number;
  readonly cause: string;
}
export type Attempts = ReadonlyMap<number, Attempt>;

export interface Memory {
  readonly attempts?: Attempts;
  /**
   * When an item was last seen in the queue. That counts like a search: the queue of an app is also empty
   * right after its start and while its client is away, and the downloads come back afterwards.
   */
  readonly queued?: ReadonlyMap<number, number>;
}

/** How much each reason is ahead of the others or behind them. See `mix`. */
export type Credit = Readonly<Record<Reason, number>>;
export const NO_CREDIT: Credit = { violates: 0, missing: 0, quality: 0, score: 0 };

/** New releases are left to Radarr and Sonarr for a while: they watch the feeds of the indexers. */
export function isFresh(entry: Pick<Entry, 'released'>, freshDays: number, now: number): boolean {
  return entry.released !== null && entry.released > now - freshDays * DAY;
}

export function countReasons(entries: readonly Pick<Entry, 'reason'>[]): Record<Reason, number> {
  const counts = { violates: 0, missing: 0, quality: 0, score: 0 };
  for (const { reason } of entries) if (reason) counts[reason]++;
  return counts;
}

/**
 * With another cause, the counting starts again: other rules in the profile, or for example a wrong
 * file instead of none. A new file alone is no reason. A release that promises more than it holds
 * would otherwise be loaded again and again, every week.
 */
export const causeOf = ({ profile, reason }: Pick<Entry, 'profile' | 'reason'>): string => `${profile.rules} ${reason}`;

/** What to remember about the items of a search that is about to start. */
export const nextAttempt = (entry: Pick<Entry, 'id' | 'profile' | 'reason'>, attempts: Attempts, at: number) => {
  const before = attempts.get(entry.id);
  const cause = causeOf(entry);
  return { item: entry.id, at, met: null, cause, count: before?.cause === cause ? before.count + 1 : 1 };
};

/** Nothing is ever searched again earlier than this. */
export const SHORTEST_WAIT = WAITS[0] * DAY;

/** When a search was started. In the future, it counts from when that was noticed: nothing is locked for years. */
export const startOf = ({ at, met }: Dated, now: number): number => (at > now + HOUR ? (met ?? now) : at);

interface Dates {
  readonly searched: number | null;
  /** Until then, nothing may search for it, not even on the way for something else. */
  readonly rested: number | null;
  readonly due: number | null;
}

/** When something was last searched, by this program or by anyone else, and from when on it is due again. */
export function datesOf(
  entry: Pick<Entry, 'id' | 'lastSearch' | 'profile' | 'reason'>,
  { attempts, queued }: Memory,
  now: number,
): Dates {
  // The clock of the app can be wrong as well, but nobody has noticed when. So its future dates do not count.
  const latest = (...dates: (number | null | undefined)[]): number =>
    Math.max(-Infinity, ...dates.filter((at) => typeof at === 'number').filter((at) => at <= now + HOUR));
  const attempt = attempts?.get(entry.id);
  const searched = latest(entry.lastSearch, attempt && startOf(attempt, now));
  // Never less than the first wait, whoever searched and whatever has changed since.
  const inARow = attempt?.cause === causeOf(entry) ? Math.max(attempt.count, 1) : 1;
  const wait = (WAITS[Math.min(inARow, WAITS.length) - 1] ?? WAITS[0]) * DAY;
  const rested = Math.max(searched, latest(queued?.get(entry.id))) + SHORTEST_WAIT;
  const dateOrNull = (at: number) => (Number.isFinite(at) ? at : null);
  return { searched: dateOrNull(searched), rested: dateOrNull(rested), due: dateOrNull(Math.max(searched + wait, rested)) };
}

interface Wanted extends Entry, Dates {
  readonly loading: boolean;
}

interface Circumstances extends Memory {
  readonly credit?: Credit;
  /** Leaves something out for the moment, for example because there is no space for it. */
  readonly skip?: (search: Search) => boolean;
}

export function buildPlan(
  library: Library,
  settings: Settings,
  now: number,
  { credit, skip = () => false, ...memory }: Circumstances = {},
): Plan {
  const { entries, loading, kind } = library;
  const wanted = entries
    .filter((entry) => isOpen(entry, settings) && !isFresh(entry, settings.freshDays, now))
    .map((entry) => ({ ...entry, ...datesOf(entry, memory, now), loading: loading.has(entry.id) }));
  const searches = kind === 'radarr' ? wanted.map((entry) => toSearch([entry], 'movie')) : inSeasons(wanted, library, settings);
  const placeOf = (search: Search) => {
    if (search.loading) return 'loading';
    if (search.due !== null && search.due > now) return 'waiting';
    return skip(search) ? 'skipped' : 'due';
  };
  const places = group(searches.sort(longestWaiting), placeOf);
  const due = group(places.get('due') ?? [], ({ reason }) => reason);
  const queues = Object.fromEntries(REASONS.map((reason) => [reason, due.get(reason) ?? []])) as Record<Reason, Search[]>;
  return {
    at: now,
    due: mix(queues, settings.weights, credit),
    skipped: places.get('skipped') ?? [],
    loading: places.get('loading') ?? [],
    waiting: (places.get('waiting') ?? []).sort((a, b) => (a.due ?? 0) - (b.due ?? 0)),
  };
}

const isOpen = ({ reason }: Entry, { weights }: Settings): boolean => reason !== null && weights[reason] > 0;

/** As many items as the largest library has. One that was made for that must not keep the worker busy for longer. */
const MOST_LOOKS = 200_000;

/**
 * When something is due again, if nothing changes until then. Null if nothing will be by itself.
 * The first date in the plan does not say that. A new release is not in there, and as soon as it gets its turn, it may
 * join a search for the whole season, which waits for all of its episodes. So this goes from one such date to the next.
 */
export function dueAgain(library: Library, settings: Settings, now: number, memory: Memory, { due, waiting }: Pick<Plan, 'due' | 'waiting'>): number | null {
  if (due.length > 0) return now;
  const { entries, loading, kind } = library;
  const young = entries.filter((entry) => isOpen(entry, settings) && isFresh(entry, settings.freshDays, now) && !loading.has(entry.id));
  const turns = young.map(({ released }) => (released ?? 0) + settings.freshDays * DAY).sort((a, b) => a - b);
  const seasons = new Set(young.map(seasonOf));
  const joins = (one: Pick<Entry, 'series' | 'season'>) => kind === 'sonarr' && seasons.has(seasonOf(one));
  // Everywhere else, the plan stays as it is.
  const part = { ...library, entries: kind === 'sonarr' ? entries.filter(joins) : young };
  const elsewhere = waiting.find((search) => !joins(search))?.due ?? Infinity;
  let at = now;
  for (let looks = 0; ; looks += part.entries.length) {
    const then = buildPlan(part, settings, at, memory);
    if (then.due.length > 0) return at;
    const next = Math.min(elsewhere, then.waiting[0]?.due ?? Infinity, turns.find((turn) => turn > at) ?? Infinity);
    if (next === Infinity) return null;
    if (next === elsewhere || looks >= MOST_LOOKS) return next;
    at = next;
  }
}

const seasonOf = ({ series, season }: Pick<Entry, 'series' | 'season'>): string => `${series}/${season}`;

function inSeasons(wanted: readonly Wanted[], library: Library, settings: Settings): Search[] {
  const apart = seasonsToKeepApart(library, settings);
  const whole = group(library.entries, seasonOf);
  return [...group(wanted, seasonOf)].flatMap(([season, open]) => {
    // Sonarr turns down every pack of a season in the search for a single episode. So where everything is
    // open, two are enough: a short series may exist as a pack only.
    const isWhole = whole.get(season)?.length === open.length && open.every((entry) => entry.packed);
    const from = isWhole ? 2 : settings.seasonFrom;
    return splitSeason(open, apart.has(season) ? Infinity : from);
  });
}

/**
 * For a search of a whole season, Sonarr judges every monitored episode in it, and may load or replace each
 * of them. So there must be none that is left alone on purpose. A new release is no reason: for that one,
 * the search only comes a little early. Neither is a finished one: with its default settings, Sonarr may
 * replace that by a PROPER of the same quality, and that is what the owner of these settings wants.
 */
function seasonsToKeepApart({ entries, loading }: Library, { weights }: Settings): ReadonlySet<string> {
  const keepsFiles = weights.violates + weights.quality + weights.score === 0;
  const isLeftAlone = ({ id, file, reason }: Entry) =>
    loading.has(id) || (reason !== null && weights[reason] === 0) || (file !== null && keepsFiles);
  return new Set(entries.filter(isLeftAlone).map(seasonOf));
}

/** Enough gaps in one season are covered by one search. One file with two episodes counts once. */
function splitSeason(entries: Wanted[], seasonFrom: number): Search[] {
  const units = [...group(entries, (e) => (e.file ? `file ${e.file.id}` : `episode ${e.id}`)).values()];
  if (units.length >= seasonFrom && entries.every((e) => e.bundled)) return [toSearch(entries, 'season')];
  return units.map((unit) => toSearch(unit, 'episode'));
}

function toSearch(found: readonly Wanted[], scope: Search['scope']): Search {
  const entries = found.length > 1 ? found.toSorted((a, b) => (a.episode ?? 0) - (b.episode ?? 0)) : found;
  const [first] = entries;
  if (!first) throw new Error('a search needs at least one item');
  const counts = countReasons(entries);
  const file = scope === 'season' ? null : first.file;
  return {
    scope,
    ids: entries.map(({ id }) => id),
    series: first.series,
    folder: first.folder,
    title: first.title,
    season: first.season,
    episodes: entries.flatMap((e) => e.episode ?? []),
    reason: REASONS.find((reason) => counts[reason] > 0) ?? 'score',
    counts,
    quality: file?.quality ?? null,
    score: file?.score ?? null,
    cutoff: first.profile.cutoff,
    minScore: first.profile.minScore,
    targetScore: first.profile.targetScore,
    lastSearch: smallest(entries, (e) => e.searched),
    // A season is due with the first of its episodes. But its search covers all of them, so it waits for
    // one that was searched or loaded only a few days ago.
    due: largest([smallest(entries, (e) => e.due), largest(entries, (e) => e.rested)], (date) => date),
    loading: entries.some((e) => e.loading),
    released: largest(entries, (e) => e.released),
  };
}

/** Null only if all of them have none. */
function largest<T>(items: readonly T[], value: (item: T) => number | null): number | null {
  let found = -Infinity;
  for (const item of items) found = Math.max(found, value(item) ?? -Infinity);
  return found === -Infinity ? null : found;
}

/** Null if one of them has none. A loop, because Math.min cannot take any number of values at once. */
function smallest<T>(items: readonly T[], value: (item: T) => number | null): number | null {
  let found = Infinity;
  for (const item of items) {
    const one = value(item);
    if (one === null) return null;
    found = Math.min(found, one);
  }
  return found;
}

/** For a fixed order only. Comparing as in a dictionary could take minutes for titles made for that. */
export const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Never searched comes first, then the oldest search. Equal cases: newest release first. */
function longestWaiting(a: Search, b: Search): number {
  return (
    (a.lastSearch ?? -Infinity) - (b.lastSearch ?? -Infinity) ||
    (b.released ?? -Infinity) - (a.released ?? -Infinity) ||
    compare(a.title, b.title) ||
    (a.season ?? 0) - (b.season ?? 0) ||
    (a.episodes[0] ?? 0) - (b.episodes[0] ?? 0)
  );
}

/**
 * Deals out the searches by weight. With 4, 3, 2 and 1, every ten searches contain four, three, two
 * and one of each reason. A thousand missing episodes can therefore never push out the upgrades.
 * The credit goes on from the last search. Otherwise each one would be the first, with the same reason.
 */
export function mix<T>(queues: Record<Reason, readonly T[]>, weights: Record<Reason, number>, start = NO_CREDIT): T[] {
  let credit = start;
  const next = { violates: 0, missing: 0, quality: 0, score: 0 };
  const out: T[] = [];
  for (;;) {
    const open = REASONS.filter((reason) => next[reason] < queues[reason].length);
    const [first] = open;
    if (!first) return out;
    const ahead = (reason: Reason) => credit[reason] + weights[reason];
    const turn = open.reduce((best, reason) => (ahead(reason) > ahead(best) ? reason : best), first);
    credit = spend(credit, open, weights, turn);
    out.push(queues[turn][next[turn]++] as T);
  }
}

/** Every reason with something to search gets its share, and the one whose turn it is pays for all of them. */
export function spend(credit: Credit, open: readonly Reason[], weights: Record<Reason, number>, turn: Reason): Credit {
  const after = { ...credit };
  for (const reason of open) {
    after[reason] += weights[reason];
    after[turn] -= weights[reason];
  }
  return after;
}

type Pace = Pick<Settings, 'perHour' | 'perDay'>;

/** How many searches fit into one day. */
export function dailyBudget(settings: Pace): number {
  return Math.min(settings.perDay, settings.perHour * 24);
}

/** How many of these searches count at the moment. Dates in the future do as well, unless they are absurd. */
export const within = (times: readonly number[], span: number, now: number): number[] =>
  times.filter((at) => Math.abs(now - at) < span).sort((a, b) => a - b);
export const usedBudget = (times: readonly number[], now: number) => ({
  hour: within(times, HOUR, now).length,
  day: within(times, DAY, now).length,
});

/** When the limits allow the next search, given the times of the ones before. A time in the past means now. */
export function nextSlot(times: readonly number[], { perHour, perDay }: Pace, now: number): number {
  const freeIn = (span: number, limit: number) => {
    const counted = within(times, span, now);
    return counted.length < limit ? -Infinity : (counted[counted.length - limit] as number) + span;
  };
  const latest = within(times, HOUR, now).at(-1);
  // Spread over the hour, so that the indexers never get all of them at once.
  const pause = latest === undefined ? -Infinity : latest + HOUR / perHour;
  return Math.max(freeIn(HOUR, perHour), freeIn(DAY, perDay), pause);
}

/** When a search started, and how many downloads it has brought. */
export interface Brought {
  readonly at: number;
  readonly grabbed: number;
}

/**
 * Counts for each day what was searched, and deals out what the plan holds, as far as the limits allow it.
 * An estimate: a search without success comes back later, and new gaps appear.
 * New releases are not in it, because most of them are found by the app itself.
 * @param starts Where each day begins, and where the last one ends.
 * @param counted When something was searched that counts for the limits. That may be more than what is shown.
 */
export function buildCalendar(
  starts: readonly number[],
  brought: readonly Brought[],
  counted: readonly number[],
  { due, waiting }: Pick<Plan, 'due' | 'waiting'>,
  { perHour, perDay }: Pace,
  now: number,
) {
  let open = due.length;
  let arrived = 0;
  const days = starts.slice(0, -1).map((start, index) => {
    const end = starts[index + 1] ?? start;
    const isIn = (at: number) => at >= start && at < end;
    const found = brought.filter(({ at }) => isIn(at));
    const grabbed = found.reduce((sum, search) => sum + search.grabbed, 0);
    for (; arrived < waiting.length && (waiting[arrived]?.due ?? 0) < end; arrived++) open++;
    const hours = Math.max(end - Math.max(start, now), 0) / HOUR;
    const planned = Math.min(open, Math.max(perDay - counted.filter(isIn).length, 0), Math.floor(hours * perHour));
    open -= planned;
    return { searches: found.length, grabbed, planned };
  });
  return { days, later: open + waiting.length - arrived };
}

function group<T>(items: readonly T[], key: (item: T) => string): ReadonlyMap<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item);
    const existing = groups.get(name);
    if (existing) existing.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}
