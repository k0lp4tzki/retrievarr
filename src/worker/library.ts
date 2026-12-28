/** Reads one app completely and turns it into a short list of what the profile says about each item. */
import { score, type Kind, type Reason } from '../shared/protocol.ts';
import { bool, clip, int, list, maybe, pick, type Check, type Infer } from '../shared/schema.ts';
import { ArrError, read, readList, readOne, type Query, type Readable, type Target } from './arr.ts';
import { itemsIn, readDownloads } from './condition.ts';
import { audioCodes, storedButNotHeard } from './languages.ts';

export interface Profile {
  readonly id: number;
  readonly name: string;
  readonly upgrades: boolean;
  /** Ids of the qualities that the app may load. */
  readonly allowed: ReadonlySet<number>;
  readonly cutoff: string | null;
  readonly minScore: number;
  readonly targetScore: number;
  /** Changes with everything that decides which releases the app accepts. */
  readonly rules: string;
}

export interface MediaFile {
  readonly id: number;
  readonly score: number;
  /** Decided by the app itself, so quality groups and later changes in the app are covered. */
  readonly belowCutoff: boolean;
  readonly qualityId: number;
  readonly quality: string;
  /** A PROPER or REPACK, that is a corrected edition of a release. */
  readonly proper: boolean;
  /** Languages that the app has stored, but that no audio track has. Null if that cannot be decided. */
  readonly unheard: readonly string[] | null;
  /** The audio tracks, only kept if one is missing. For every file they could fill gigabytes of memory. */
  readonly audio: string | null;
}

export interface Entry {
  readonly id: number;
  readonly title: string;
  readonly series: number | null;
  readonly season: number | null;
  readonly episode: number | null;
  readonly episodeTitle: string | null;
  /** False where Sonarr asks for each episode anyway: specials and anime. One search for all saves nothing there. */
  readonly bundled: boolean;
  /** False if an episode of its season is not monitored. Sonarr then turns down every pack of the whole season. */
  readonly packed: boolean;
  readonly profile: Profile;
  readonly available: boolean;
  readonly released: number | null;
  readonly lastSearch: number | null;
  /** Where it lies, to find out how much space is left there. Never leaves the worker. */
  readonly folder: string | null;
  readonly file: MediaFile | null;
  readonly reason: Reason | null;
}

export interface Library {
  readonly kind: Kind;
  readonly version: string;
  readonly analysis: boolean;
  readonly recycleBin: boolean;
  /** A PROPER or REPACK counts more than any score. Both apps come with this setting. */
  readonly prefersPropers: boolean;
  readonly profiles: Profiles;
  /** Monitored items only. Nothing else is ever searched. */
  readonly entries: readonly Entry[];
  /** What stands in the queue of the app at the moment, also if it is not monitored. */
  readonly loading: ReadonlySet<number>;
  /** Had a file in one answer of the app and none in the next. They are missing above, but are not to be forgotten. */
  readonly unread: readonly number[];
}
type Profiles = ReadonlyMap<number, Profile>;

/** Before these versions, files, scores or the last search are missing in the answers, without any error. */
export const OLDEST: Readonly<Record<Kind, string>> = { radarr: '5.10.4', sonarr: '4.0.10' };

/** Several times what the largest collections have. */
const MAX_ITEMS = 200_000;
const id = int(0, 2 ** 31 - 1);
const label = clip(300);

/** The apps cannot name a later one. With one at the very end of all dates, the next sum would no longer be a date. */
const LAST_DATE = Date.UTC(9999, 11, 31, 23, 59, 59, 999);

/** ISO text to milliseconds. An unreadable or impossible date counts as unknown. */
export const date: Check<number | null> = (value) => {
  const ms = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Math.abs(ms) <= LAST_DATE ? ms : null;
};

const statusShape = pick({ appName: clip(40), version: clip(40) });
const mediaManagementShape = pick({
  recycleBin: maybe(clip(1000)),
  enableMediaInfo: bool,
  downloadPropersAndRepacks: maybe(clip(40)),
});
const singleQuality = maybe(pick({ id, name: clip(60) }));
const profileShape = pick({
  id,
  name: clip(100),
  upgradeAllowed: bool,
  cutoff: int(0, 2 ** 31 - 1),
  minFormatScore: score,
  cutoffFormatScore: score,
  // These two only matter because the count of vain searches begins anew when they change. The number of a
  // language can be negative, so its name has to do.
  minUpgradeFormatScore: maybe(score),
  language: maybe(pick({ name: clip(60) })),
  formatItems: maybe(list(pick({ format: id, score }), 10_000)),
  items: list(
    pick({
      id: maybe(id),
      name: maybe(clip(60)),
      quality: singleQuality,
      items: maybe(list(pick({ quality: singleQuality }), 1000)),
      allowed: bool,
    }),
    1000,
  ),
});
const fileShape = pick({
  id,
  customFormatScore: score,
  qualityCutoffNotMet: bool,
  quality: pick({
    quality: pick({ id, name: clip(60) }),
    revision: maybe(pick({ version: maybe(int(0, 1e9)), real: maybe(int(0, 1e9)) })),
  }),
  languages: maybe(list(pick({ name: clip(60) }), 100)),
  mediaInfo: maybe(pick({ audioLanguages: maybe(clip(1000)), audioStreamCount: maybe(int(0, 1e9)) })),
});
const movieShape = pick({
  id,
  title: label,
  year: maybe(int(0, 9999)),
  monitored: bool,
  hasFile: maybe(bool),
  isAvailable: bool,
  qualityProfileId: id,
  releaseDate: date,
  lastSearchTime: date,
  path: maybe(clip(1000)),
});
const movieFileShape = pick({ movieId: id, file: fileShape });
const seriesShape = pick({
  id,
  title: label,
  monitored: bool,
  qualityProfileId: id,
  seriesType: maybe(clip(40)),
  path: maybe(clip(1000)),
});
const episodeShape = pick({
  id,
  seasonNumber: int(0, 100_000),
  episodeNumber: int(0, 100_000),
  title: maybe(label),
  airDateUtc: date,
  monitored: bool,
  hasFile: bool,
  lastSearchTime: date,
  episodeFile: maybe(fileShape),
});

/**
 * True if the app turns down every release for a file, although it may be far from the target: upgrades
 * are switched off, or its quality ranks above the cutoff but is not allowed. Lower qualities are then
 * refused as a step back, and its own quality because the profile does not want it.
 */
export function isLocked({ file, profile }: Pick<Entry, 'file' | 'profile'>): boolean {
  if (!file) return false;
  if (!profile.upgrades) return true;
  return !file.belowCutoff && !profile.allowed.has(file.qualityId) && file.score < profile.targetScore;
}

/**
 * Follows the rules of the apps. An item that has already reached the quality cutoff and the target
 * score is never searched, because the app would turn down every release for it.
 */
export function classify(item: Pick<Entry, 'available' | 'file' | 'profile'>): Reason | null {
  const { file, profile } = item;
  if (!file) return item.available ? 'missing' : null;
  if (isLocked(item)) return null;
  if (!file.belowCutoff && file.score >= profile.targetScore) return null;
  if (file.score < profile.minScore) return 'violates';
  return file.belowCutoff ? 'quality' : 'score';
}

const APP_NAME: Record<Kind, string> = { radarr: 'Radarr', sonarr: 'Sonarr' };

/** Makes sure that the address really leads to the expected app and that it accepts the key. */
export async function identify(target: Target): Promise<{ version: string }> {
  const status = await read(target, 'status', statusShape);
  if (status.appName !== APP_NAME[target.kind]) throw new ArrError('wrong_app');
  return { version: status.version };
}

function isTooOld(kind: Kind, version: string): boolean {
  const [own, oldest] = [version, OLDEST[kind]].map((text) => text.split('.').map(Number)) as [number[], number[]];
  const at = oldest.findIndex((number, index) => own[index] !== number);
  return at >= 0 && (own[at] ?? 0) < (oldest[at] ?? 0);
}

export async function loadLibrary(target: Target, now = Date.now()): Promise<Library> {
  const { version } = await identify(target);
  // Not part of identify: the connection form gives the same answer for every failure, on purpose.
  if (isTooOld(target.kind, version)) throw new ArrError('too_old');
  const [settings, profiles, downloads] = await Promise.all([
    read(target, 'mediaManagement', mediaManagementShape),
    read(target, 'profiles', list(profileShape, 1000)),
    readDownloads(target),
  ]);
  const known = new Map(profiles.map((raw) => [raw.id, toProfile(raw)]));
  const unread: number[] = [];
  const entries = await (target.kind === 'radarr' ? allMovies : allEpisodes)(target, known, now, unread);
  const propers = settings.downloadPropersAndRepacks;
  return {
    kind: target.kind,
    version,
    analysis: settings.enableMediaInfo,
    recycleBin: Boolean(settings.recycleBin),
    prefersPropers: propers !== null && propers !== 'doNotPrefer',
    profiles: known,
    entries,
    loading: itemsIn(downloads, entries),
    unread,
  };
}

/** Names what a search was planned for: one movie, or one season with all of its episodes. */
export type Place = Pick<Entry, 'id' | 'series' | 'season'>;

/**
 * Reads one movie or one season again. The apps carry out a search even for what is no longer monitored
 * or has long been loaded, so this has to happen right before. What is gone or no longer monitored is
 * missing in the result.
 */
export async function readAgain(target: Target, library: Library, place: Place, now = Date.now()): Promise<Library> {
  const { id: movieId, series: seriesId, season } = place;
  const others = library.entries.filter((entry) =>
    seriesId === null ? entry.id !== movieId : entry.series !== seriesId || entry.season !== season,
  );
  let fresh: Entry[] = [];
  if (seriesId === null) {
    const movie = await readOne(target, 'oneMovie', movieId, movieShape);
    if (movie?.monitored) fresh = await toMovies(target, [movie], library.profiles, now);
  } else {
    const series = await readOne(target, 'oneSeries', seriesId, seriesShape);
    if (series?.monitored) fresh = await toEpisodes(target, series, library.profiles, now, { seasonNumber: season ?? 0 });
  }
  return { ...library, entries: [...others, ...fresh] };
}

const withReason = (item: Omit<Entry, 'reason'>): Entry => ({ ...item, reason: classify(item) });

/** Keeps the monitored items of a list. Nothing else is ever searched. */
async function monitored<T extends { monitored: boolean }>(target: Target, what: Readable, shape: Check<T>): Promise<T[]> {
  const found: T[] = [];
  await readList(target, what, shape, {}, (item) => {
    if (item.monitored) found.push(item);
    if (found.length > MAX_ITEMS) throw new ArrError('too_large');
  });
  return found;
}

/** With the setting "Announced", Radarr calls a movie available long before anyone could have it. */
function isOut({ isAvailable, releaseDate, year }: Movie, now: number): boolean {
  if (!isAvailable) return false;
  // Old movies often have a year only.
  return releaseDate !== null ? releaseDate <= now : year !== null && year > 0 && year <= new Date(now).getUTCFullYear();
}

/** Few folders for many movies, and each text exists once only. */
function folderNames(): (path: string | null) => string | null {
  const known = new Map<string, string>();
  return (path) => {
    if (!path) return null;
    const folder = path.replace(/[\\/]+[^\\/]*[\\/]*$/, '') || path;
    const name = known.get(folder) ?? clip(300)(folder, 'folder');
    known.set(folder, name);
    return name;
  };
}

type Movie = Infer<typeof movieShape>;

const allMovies = async (target: Target, profiles: Profiles, now: number, unread: number[]): Promise<Entry[]> =>
  toMovies(target, await monitored(target, 'movies', movieShape), profiles, now, unread);

async function toMovies(
  target: Target,
  wanted: readonly Movie[],
  profiles: Profiles,
  now: number,
  unread: number[] = [],
): Promise<Entry[]> {
  const folderOf = folderNames();
  // The movie list has no scores. They come with the files, fifty movies at a time.
  const files = new Map<number, MediaFile>();
  const batches = chunks(wanted.filter((movie) => movie.hasFile).map((movie) => movie.id), 50);
  await inTurns(batches, 3, async (movieId) => {
    const flat: Check<Infer<typeof movieFileShape>> = (value, at) =>
      movieFileShape({ movieId: (value as { movieId?: unknown } | null)?.movieId, file: value }, at);
    await readList(target, 'movieFiles', flat, { movieId }, ({ movieId: owner, file }) => {
      if (movieId.includes(owner)) files.set(owner, toFile(file));
    });
  });
  return wanted.flatMap((movie) => {
    const profile = profiles.get(movie.qualityProfileId);
    const file = files.get(movie.id) ?? null;
    // Radarr does not know yet whether there is a file, or it vanished while reading: the next check will tell.
    if (movie.hasFile && !file) unread.push(movie.id);
    if (!profile || movie.hasFile === null || (movie.hasFile && !file)) return [];
    return withReason({
      id: movie.id,
      title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
      series: null,
      season: null,
      episode: null,
      episodeTitle: null,
      bundled: false,
      packed: false,
      profile,
      available: isOut(movie, now),
      released: movie.releaseDate,
      lastSearch: movie.lastSearchTime,
      folder: folderOf(movie.path),
      file,
    });
  });
}

type Series = Infer<typeof seriesShape>;

async function allEpisodes(target: Target, profiles: Profiles, now: number, unread: number[]): Promise<Entry[]> {
  // Of all series together, because several lists arrive at the same time.
  const total = { items: 0 };
  const series = await monitored(target, 'series', seriesShape);
  return (await inTurns(series, 4, (one) => toEpisodes(target, one, profiles, now, {}, total, unread))).flat();
}

async function toEpisodes(
  target: Target,
  series: Series,
  profiles: Profiles,
  now: number,
  only: Query = {},
  total = { items: 0 },
  unread: number[] = [],
): Promise<Entry[]> {
  const profile = profiles.get(series.qualityProfileId);
  const found: Entry[] = [];
  /** Seasons with an episode that nobody wants. */
  const partial = new Set<number>();
  if (!profile) return found;
  const folder = folderNames()(series.path);
  // Each episode is judged on arrival. Kept as sent, those of a hostile app would fill gigabytes of memory.
  await readList(target, 'episodes', episodeShape, { seriesId: series.id, ...only, includeEpisodeFile: true }, (episode) => {
    if (!episode.monitored) return void partial.add(episode.seasonNumber);
    if (++total.items > MAX_ITEMS) throw new ArrError('too_large');
    if (episode.hasFile && !episode.episodeFile) return void unread.push(episode.id);
    const item = {
      id: episode.id,
      title: series.title,
      series: series.id,
      season: episode.seasonNumber,
      episode: episode.episodeNumber,
      episodeTitle: episode.title,
      bundled: episode.seasonNumber > 0 && series.seriesType !== 'anime',
      packed: true,
      profile,
      available: episode.airDateUtc !== null && episode.airDateUtc <= now,
      released: episode.airDateUtc,
      lastSearch: episode.lastSearchTime,
      folder,
      file: episode.episodeFile ? toFile(episode.episodeFile) : null,
    };
    found.push(withReason(item));
  });
  return partial.size === 0 ? found : found.map((entry) => ({ ...entry, packed: !partial.has(entry.season ?? 0) }));
}

function toProfile(raw: Infer<typeof profileShape>): Profile {
  // The cutoff is the id of a single quality or of a group of qualities.
  const cutoff = raw.items.find((item) => (item.quality ? item.quality.id : item.id) === raw.cutoff);
  // A group is allowed as a whole.
  const allowed = raw.items.filter((item) => item.allowed).flatMap((item) => [item, ...(item.items ?? [])]);
  const { id: _, name, ...rules } = raw;
  return {
    id: raw.id,
    name,
    upgrades: raw.upgradeAllowed,
    allowed: new Set(allowed.flatMap(({ quality }) => quality?.id ?? [])),
    cutoff: cutoff?.quality?.name ?? cutoff?.name ?? null,
    minScore: raw.minFormatScore,
    targetScore: raw.cutoffFormatScore,
    rules: Bun.hash(JSON.stringify(rules)).toString(36),
  };
}

function toFile(raw: Infer<typeof fileShape>): MediaFile {
  const { quality, revision } = raw.quality;
  const audio = audioCodes(raw.mediaInfo?.audioLanguages ?? null, raw.mediaInfo?.audioStreamCount ?? 0);
  const unheard = storedButNotHeard((raw.languages ?? []).map(({ name }) => name), audio);
  return {
    id: raw.id,
    score: raw.customFormatScore,
    belowCutoff: raw.qualityCutoffNotMet,
    qualityId: quality.id,
    quality: quality.name,
    proper: (revision?.version ?? 1) > 1 || (revision?.real ?? 0) > 0,
    unheard,
    audio: unheard?.length ? audio.join(', ') : null,
  };
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/** Works through the list with a few requests at a time, so that a small server is not overrun. */
async function inTurns<T, R>(items: readonly T[], width: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  return results;
}
