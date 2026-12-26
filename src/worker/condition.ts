/** Asks an app whether it can take another search right now. Radarr and Sonarr would not refuse one. */
import type { PauseCode } from '../shared/protocol.ts';
import { bool, clip, int, list, maybe, pick, type Check } from '../shared/schema.ts';
import { ArrError, read, readList, type Limits, type Target } from './arr.ts';
import type { Entry } from './library.ts';

/** One download in the queue of an app. */
export interface Download {
  /** The movie, or all the episodes in it. */
  readonly items: readonly number[];
  /** If Sonarr knows the series, but not which episodes these are. */
  readonly series: number | null;
  /** It loads, or its turn comes by itself. Anything else needs someone to look after it. */
  readonly moving: boolean;
  /** So many bytes are still to come. */
  readonly left: number;
}

export interface Condition {
  readonly downloads: readonly Download[];
  readonly problem: Extract<PauseCode, 'busy' | 'no_indexer' | 'no_client'> | null;
}

export interface RootFolder {
  readonly path: string;
  readonly accessible: boolean;
  /** Bytes. Null if the app does not know. */
  readonly free: number | null;
}

/** Far more than any app can load at the same time. */
const MAX_DOWNLOADS = 50_000;
/** The answer comes from the memory of the app, so only a very long one takes a while. */
const FROM_MEMORY: Limits = { ms: 30_000, bytes: 200_000_000 };
/** Each folder can take five seconds, and its answer names everything in there that the app does not know. */
const FOLDERS: Limits = { ms: 60_000, bytes: 50_000_000, item: 10_000_000 };

const id = int(1, 2 ** 31 - 1);
const bytes: Check<number> = (value) => (typeof value === 'number' && value > 0 ? value : 0);
/** Some network drives report nonsense. That must not make the other folders unreadable. */
const space: Check<number | null> = (value) => (typeof value === 'number' && value >= 0 ? value : null);

const downloadShape = pick({
  movieId: maybe(id),
  episodeId: maybe(id),
  seriesId: maybe(id),
  downloadId: maybe(clip(200)),
  title: maybe(clip(300)),
  status: maybe(clip(40)),
  sizeleft: bytes,
  // The apps have announced that they will rename it.
  sizeLeft: bytes,
});
/** In these states nothing goes on by itself, and some downloads stay like that for months. */
const STUCK: ReadonlySet<string | null> = new Set(['paused', 'warning', 'completed', 'failed']);

export async function readDownloads(target: Target): Promise<Download[]> {
  const found = new Map<string, Download & { items: number[]; series: number | null }>();
  let entries = 0;
  await readList(
    target,
    'queue',
    downloadShape,
    {},
    ({ movieId, episodeId, seriesId, downloadId, title, status, sizeleft, sizeLeft }) => {
      if (++entries > MAX_DOWNLOADS) throw new ArrError('too_large');
      const items = [movieId ?? episodeId ?? []].flat();
      const series = items.length > 0 ? null : seriesId;
      // Sonarr has one entry for each episode of a season, with the whole size every time.
      const name = downloadId ?? title ?? '';
      const known = found.get(name);
      if (known) {
        known.items.push(...items);
        known.series ??= series;
      } else found.set(name, { items, series, moving: !STUCK.has(status), left: Math.max(sizeleft, sizeLeft) });
    },
    FROM_MEMORY,
  );
  return [...found.values()];
}

/**
 * How many of them count for the limit. What was started here counts until it has left the queue, also if it
 * is stuck: with a paused client, there would otherwise be more every day. Of all others, only those count
 * that are on their way, or a few that someone has forgotten would be enough to end the searches for good.
 */
export const countDownloads = (downloads: readonly Download[], isOwn: (item: number) => boolean): number =>
  downloads.filter(({ items, moving }) => moving || items.some(isOwn)).length;

/** All of them will need their place on the disk one day. */
export const bytesToCome = (downloads: readonly Download[]): number => downloads.reduce((sum, { left }) => sum + left, 0);

/** What these downloads are for. If only the series is known, any of its episodes can be in there. */
export function itemsIn(downloads: readonly Download[], entries: readonly Pick<Entry, 'id' | 'series'>[]): ReadonlySet<number> {
  const series = new Set(downloads.map((download) => download.series));
  const possible = entries.filter((entry) => entry.series !== null && series.has(entry.series));
  return new Set([...downloads.flatMap(({ items }) => items), ...possible.map((entry) => entry.id)]);
}

const healthShape = pick({ source: maybe(clip(60)), type: maybe(clip(20)), wikiUrl: maybe(clip(400)) });
const commandShape = pick({ name: maybe(clip(60)), status: maybe(clip(20)) });

export async function readCondition(target: Target): Promise<Condition> {
  const [downloads, health, searching] = await Promise.all([
    readDownloads(target),
    read(target, 'health', list(healthShape, 1000)),
    isSearching(target),
  ]);
  return { downloads, problem: problemIn(health) ?? (searching ? 'busy' : null) };
}

/**
 * Someone else may be searching, by hand or with another program. It can also be a search from here whose
 * answer got lost. Two at once would ask the same indexers, and take the place of imports in the app.
 */
async function isSearching(target: Target): Promise<boolean> {
  let found = false;
  const look = ({ name, status }: { name: string | null; status: string | null }) => {
    found ||= name !== null && name.endsWith('Search') && (status === 'queued' || status === 'started');
  };
  await readList(target, 'commands', commandShape, {}, look, FROM_MEMORY);
  return found;
}

interface Finding {
  readonly source: string | null;
  readonly type: string | null;
  readonly wikiUrl: string | null;
}

/**
 * Not every finding matters: both apps can have some that never go away. The texts are translated, so
 * only the name of the check counts, how serious it is, and the anchor of its help page.
 */
function problemIn(health: readonly Finding[]): Condition['problem'] {
  for (const { source, type, wikiUrl } of health) {
    // Without a client, every release found is fetched from the indexer for nothing, and that uses up its limits.
    // Here, a warning means that there is none at all. An error is about a single one, and there may be others.
    if (source === 'DownloadClientCheck' && type === 'warning') return 'no_client';
    // And here it is the other way round: an error means all of them.
    if (source === 'DownloadClientStatusCheck' && type === 'error') return 'no_client';
    if ((source === 'IndexerStatusCheck' || source === 'IndexerLongTermStatusCheck') && type === 'error') return 'no_indexer';
    // Only a warning in the apps, although then nothing can be found. The same check also reports that
    // nobody could search by hand, which does not matter here.
    if (source === 'IndexerSearchCheck' && !wikiUrl?.includes('interactive-search')) return 'no_indexer';
  }
  return null;
}

const folderShape = pick({ path: clip(1000), accessible: maybe(bool), freeSpace: space });

/** Makes the app look at every folder on disk, and can wake up disks for that. So not without need. */
export async function readRootFolders(target: Target): Promise<RootFolder[]> {
  const folders: RootFolder[] = [];
  const keep = ({ path, accessible, freeSpace }: { path: string; accessible: boolean | null; freeSpace: number | null }) => {
    folders.push({ path: tidy(path), accessible: accessible ?? true, free: freeSpace });
    if (folders.length > 1000) throw new ArrError('too_large');
  };
  await readList(target, 'folders', folderShape, {}, keep, FOLDERS);
  // The longest one first: a folder can lie inside of another one.
  return folders.sort((a, b) => b.path.length - a.path.length);
}

/** The root folder in which something lies. Null if it lies somewhere else: then nothing is known about its disk. */
export function rootOf(folder: string | null, roots: readonly RootFolder[]): RootFolder | null {
  if (folder === null) return null;
  const path = `${tidy(folder)}/`;
  return roots.find((root) => path.startsWith(`${root.path}/`)) ?? null;
}

/** Windows does not tell capitals from small letters, and there both slashes are the same. */
const tidy = (path: string): string => path.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
