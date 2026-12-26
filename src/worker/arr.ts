/**
 * The only way to Radarr and Sonarr. It can read a fixed list of paths and start a search for one item,
 * and nothing else: there is no parameter for the method, for a free path or for the name of a command.
 */
import { VERSION, type Kind, type ScanError } from '../shared/protocol.ts';
import { leadsToBlocked } from '../shared/address.ts';
import { int, Invalid, pick, type Check } from '../shared/schema.ts';

export interface Target {
  readonly kind: Kind;
  readonly url: string;
  readonly key: string;
  /** Ends every request to this app at once, for example because the connection was deleted. */
  readonly ended?: AbortSignal;
}

/** Carries a code only. Texts from the other side never reach log or browser. */
export class ArrError extends Error {
  constructor(
    readonly code: ScanError,
    /** Only if the app did answer, but turned the request down. */
    readonly status?: number,
  ) {
    super(code);
    this.name = 'ArrError';
  }
}

/** In both apps. A # stands for the number of one item. */
const COMMON = {
  status: 'system/status',
  profiles: 'qualityprofile',
  mediaManagement: 'config/mediamanagement',
  queue: 'queue/details',
  health: 'health',
  folders: 'rootfolder',
  commands: 'command',
  command: 'command/#',
} as const;
export const READABLE = {
  radarr: { ...COMMON, movies: 'movie', oneMovie: 'movie/#', movieFiles: 'moviefile' },
  sonarr: { ...COMMON, series: 'series', oneSeries: 'series/#', episodes: 'episode' },
} as const;

type Path = keyof (typeof READABLE)['radarr'] | keyof (typeof READABLE)['sonarr'];
export type Numbered = 'command' | 'oneMovie' | 'oneSeries';
export type Readable = Exclude<Path, Numbered>;
export type Query = Readonly<Record<string, number | true | readonly number[]>>;

export interface Limits {
  readonly ms: number;
  readonly bytes: number;
  /** For one item of a list, in characters. The largest movies and series have some 10,000. */
  readonly item?: number;
}
export const SHORT: Limits = { ms: 10_000, bytes: 2_000_000 };
/** A movie takes up to 8,000 bytes. Lists are read item by item, so this needs no memory. */
export const LONG: Limits = { ms: 60_000, bytes: 400_000_000 };
const LONGEST_ITEM = 1_000_000;

const itemId = int(1, 2 ** 31 - 1);

/** Reads a short answer as a whole. */
export function read<T>(target: Target, what: Readable, shape: Check<T>, limits = SHORT): Promise<T> {
  return request(target, { what, limits }, whole(shape, what));
}

/** Reads one item by its number. Null if the app does not know it, or no longer. */
export async function readOne<T>(target: Target, what: Numbered, id: number, shape: Check<T>, limits = SHORT): Promise<T | null> {
  try {
    return await request(target, { what, id, limits }, whole(shape, what));
  } catch (error) {
    if (error instanceof ArrError && error.status === 404) return null;
    throw error;
  }
}

/** Reads a list and hands over one item after the other. Whoever takes them decides what to keep. */
export function readList<T>(
  target: Target,
  what: Readable,
  shape: Check<T>,
  query: Query,
  take: (item: T) => void,
  limits = LONG,
): Promise<void> {
  return request(target, { what, query, limits }, async (chunks) => {
    for await (const item of itemsOf(chunks, limits.item)) take(shape(parseJson(item), what));
  });
}

/** What a search is for: exactly one movie, one episode or one season. There is no list and no "everything". */
export type Order =
  | { readonly scope: 'movie' | 'episode'; readonly id: number }
  | { readonly scope: 'season'; readonly series: number; readonly season: number };

/** The only three messages that this program ever sends to an app. */
function searchFor(kind: Kind, order: Order): object {
  if (kind === 'radarr' && order.scope === 'movie') return { name: 'MoviesSearch', movieIds: [itemId(order.id, 'movie')] };
  if (kind === 'sonarr' && order.scope === 'episode') return { name: 'EpisodeSearch', episodeIds: [itemId(order.id, 'episode')] };
  if (kind === 'sonarr' && order.scope === 'season') {
    return { name: 'SeasonSearch', seriesId: itemId(order.series, 'series'), seasonNumber: itemId(order.season, 'season') };
  }
  throw new ArrError('wrong_app');
}

/** Enough for an app that is busy. Not to know whether a search has started is worse than to wait. */
const PATIENT: Limits = { ms: 30_000, bytes: 2_000_000 };

/**
 * The only thing that this program asks an app to do. `permit` runs directly before the message goes
 * out, after everything that takes time. If it throws, nothing is sent. The answer is the number under
 * which the app can be asked how the search went.
 */
export async function startSearch(target: Target, order: Order, permit: () => void): Promise<number> {
  const body = JSON.stringify(searchFor(target.kind, order));
  return request(target, { limits: PATIENT, body, permit }, whole((value, at) => pick({ id: itemId })(value, at).id, 'search'));
}

type Call =
  | { readonly what: Path; readonly id?: number; readonly query?: Query; readonly limits: Limits }
  | { readonly body: string; readonly permit: () => void; readonly limits: Limits };
type Chunks = AsyncIterable<Uint8Array>;

function addressOf({ kind, url: base }: Target, call: Call): URL {
  if ('body' in call) return new URL(`${base}/api/v3/command`);
  const path = (READABLE[kind] as Record<string, string>)[call.what];
  if (!path) throw new ArrError('wrong_app');
  const url = new URL(`${base}/api/v3/${path.replace('#', () => String(itemId(call.id, call.what)))}`);
  for (const [name, value] of Object.entries(call.query ?? {})) {
    for (const one of Array.isArray(value) ? value : [value]) url.searchParams.append(name, String(one));
  }
  return url;
}

async function request<T>(target: Target, call: Call, use: (chunks: Chunks) => Promise<T>): Promise<T> {
  const url = addressOf(target, call);
  const signal = AbortSignal.any([AbortSignal.timeout(call.limits.ms), ...(target.ended ? [target.ended] : [])]);
  const headers = { 'X-Api-Key': target.key, Accept: 'application/json', 'Accept-Encoding': 'identity' };
  // Both apps read the sender from a header of this name, and show it in their list of tasks.
  const sender = { 'Content-Type': 'application/json', UserAgent: `Retrievarr/${VERSION}` };
  const message =
    'body' in call ? { method: 'POST', headers: { ...headers, ...sender }, body: call.body } : { method: 'GET', headers };

  await understood(signal, async () => {
    if (await Promise.race([leadsToBlocked(url.hostname), expiry(signal)])) throw new ArrError('blocked_address');
  });
  if (signal.aborted) throw new ArrError('timeout');
  // Nothing may come between these two, and above all nothing that waits.
  if ('body' in call) call.permit();
  return understood(signal, async () => {
    const response = await fetch(url, {
      ...message,
      // Following a redirect would hand the key to whatever address the answer names.
      redirect: 'manual',
      // Compressed answers are not unpacked, so a tiny answer cannot grow into gigabytes.
      decompress: false,
      // Said here, because a variable of the system could otherwise turn this check off without a word.
      tls: { rejectUnauthorized: true },
      signal,
    });
    const { status } = response;
    if (status !== 200 && !('body' in call && response.ok)) {
      await response.body?.cancel();
      throw new ArrError(status === 401 || status === 403 ? 'key_rejected' : 'unexpected_answer', status);
    }
    return use(limited(response, call.limits.bytes));
  });
}

/** Turns whatever goes wrong into one of the known codes. */
async function understood<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ArrError) throw error;
    if (error instanceof Invalid) throw new ArrError('unexpected_answer');
    throw new ArrError(signal.aborted ? 'timeout' : 'unreachable');
  }
}

/** For an answer that is read as one piece. */
const whole =
  <T>(shape: Check<T>, at: string) =>
  async (chunks: Chunks): Promise<T> => {
    const decoder = new TextDecoder();
    let raw = '';
    for await (const chunk of chunks) raw += decoder.decode(chunk, { stream: true });
    return shape(parseJson(raw + decoder.decode()), at);
  };

/** Looking up a name has no time limit of its own. */
function expiry(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new ArrError('timeout')), { once: true });
  });
}

/** Whoever stops taking chunks, also because of an error, closes the connection by that. */
async function* limited(response: Response, limit: number): AsyncGenerator<Uint8Array> {
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) throw new ArrError('too_large');
    yield chunk;
  }
}

const [QUOTE, BACKSLASH, COMMA] = [0x22, 0x5c, 0x2c];
const [LIST, LIST_END, OBJECT, OBJECT_END] = [0x5b, 0x5d, 0x7b, 0x7d];
const isBlank = (byte: number) => byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09;

/**
 * Cuts a JSON list into the texts of its items while it arrives. Taken as a whole, a hostile answer
 * would fill gigabytes of memory and hold up everything else for seconds. This only looks at quotes
 * and brackets, so each item still has to prove that it is valid.
 */
export async function* itemsOf(chunks: Chunks, longest = LONGEST_ITEM): AsyncGenerator<string> {
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  let item = '';
  let first = true;
  /** 0 outside of the list, 1 between its items, more inside of one. */
  let depth = 0;
  let ended = false;
  let quoted = false;
  let escaped = false;

  for await (const chunk of chunks) {
    let start = 0;
    const add = (end: number, more: boolean) => {
      item += decoder.decode(chunk.subarray(start, end), { stream: more });
      if (item.length > longest) throw new ArrError('too_large');
      start = end + 1;
    };
    for (let i = 0; i < chunk.length; i++) {
      const byte = chunk[i] as number;
      if (quoted) {
        if (escaped) escaped = false;
        else if (byte === BACKSLASH) escaped = true;
        else if (byte === QUOTE) quoted = false;
      } else if (depth === 0) {
        if (byte === LIST && !ended) {
          depth = 1;
          start = i + 1;
        } else if (!isBlank(byte)) throw new ArrError('unexpected_answer');
      } else if (byte === QUOTE) quoted = true;
      else if (byte === LIST || byte === OBJECT) depth++;
      else if (depth > 1) {
        if (byte === LIST_END || byte === OBJECT_END) depth--;
      } else if (byte === COMMA || byte === LIST_END) {
        add(i, false);
        ended = byte === LIST_END;
        if (ended) depth = 0;
        if (!(ended && first && /^[ \t\r\n]*$/.test(item))) yield item;
        first = false;
        item = '';
      }
    }
    if (depth > 0) add(chunk.length, true);
  }
  if (!ended) throw new ArrError('unexpected_answer');
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new ArrError('unexpected_answer');
  }
}
