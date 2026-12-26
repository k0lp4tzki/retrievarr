/** Stands in for Radarr and Sonarr in tests and in the demo. On request it behaves badly. */
import { randomBytes } from 'node:crypto';
import type { Kind } from '../src/shared/protocol.ts';
import { emptyData, type Data } from './sample.ts';

export type Behaviour =
  | 'normal'
  | 'silent' // accepts the request and never answers
  | 'stalls' // starts an answer and never finishes it
  | 'redirects'
  | 'endless' // one item that never ends
  | 'endless_list' // items without end
  | 'garbage'
  | 'html'
  | 'wrong_shape'
  | 'broken'
  | 'zip_bomb';

export interface Seen {
  method: string;
  path: string;
  query: string;
  key: string | null;
  body: string;
}

/** A search as the apps keep it in their list of tasks. */
export interface Command {
  readonly id: number;
  readonly name: string;
  /** Movies or episodes, exactly as asked for. For a season, all of its episodes. */
  readonly items: readonly number[];
  readonly series: number | null;
  readonly season: number | null;
  readonly sender: string | null;
  readonly queued: number;
  /** The same moment, on a clock that nobody can set. */
  readonly began: number;
  status: string;
  message: string | null;
}

type Json = Record<string, unknown>;

export interface FakeArr {
  readonly kind: Kind;
  readonly url: string;
  readonly key: string;
  /** Every request that arrived, whatever the answer was. */
  readonly seen: Seen[];
  behaviour: Behaviour;
  version: string;
  /** Every answer waits for this. */
  gate: Promise<unknown>;
  /** So does every list. The app can still say who it is, so it can be connected. */
  listGate: Promise<unknown>;
  /** Called with every request that has arrived. Its answer waits for what this returns. */
  onRequest: (request: Seen) => unknown;
  redirectTo: string;
  data: Data;
  readonly commands: Command[];
  /** Milliseconds from the order to the end of a search. */
  takes: number;
  /** How many indexers a search can ask. */
  indexers: number;
  /** What a search finds. The answer is the number of releases that the app starts to load. */
  brings: (command: Command) => number;
  /** If set, every order is turned down with this status. */
  refuses: number | null;
  /** The next order is carried out, but its answer gets lost. */
  losesAnswer: boolean;
  /** What the app says after it has taken an order, if it should say something else. */
  answersOrder: (() => Response | Promise<Response>) | null;
  /** An order waits for this before the app takes it. */
  orderGate: Promise<unknown>;
  queue: Json[];
  health: Json[];
  folders: Json[];
  now: () => number;
  /** Like `now`, but nobody can set this one. */
  uptime: () => number;
  stop(): void;
}

export const newKey = (): string => randomBytes(16).toString('hex');
const isoOf = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}Z`;

export function startFakeArr(kind: Kind, options: { data?: Data; port?: number; key?: string } = {}): FakeArr {
  const { data = emptyData(), port = 0, key = newKey() } = options;
  const seen: Seen[] = [];

  const notFound = () => Response.json({ message: 'NotFound' }, { status: 404 });

  /** Like the apps: takes everything that has the right form, also for items that do not exist. */
  const order = (request: Request, body: string): Response | Promise<Response> => {
    if (fake.refuses !== null) return Response.json({ message: 'no' }, { status: fake.refuses });
    const { name, movieIds, episodeIds, seriesId, seasonNumber } = JSON.parse(body) as Json;
    const own = kind === 'radarr' ? ['MoviesSearch'] : ['EpisodeSearch', 'SeasonSearch'];
    if (!own.includes(String(name))) return Response.json({ message: 'unknown command' }, { status: 500 });
    const isSeason = name === 'SeasonSearch';
    const inSeason = fake.data.episodes.filter((one) => one.seriesId === seriesId && one.seasonNumber === seasonNumber);
    const command: Command = {
      id: 1000 + fake.commands.length,
      name: String(name),
      items: isSeason ? inSeason.map(({ id }) => id as number) : ((movieIds ?? episodeIds) as number[]),
      series: isSeason ? (seriesId as number) : null,
      season: isSeason ? (seasonNumber as number) : null,
      sender: request.headers.get('useragent'),
      queued: fake.now(),
      began: fake.uptime(),
      status: 'started',
      message: null,
    };
    fake.commands.push(command);
    if (fake.answersOrder) return fake.answersOrder();
    if (!fake.losesAnswer) return Response.json({ id: command.id, name, status: 'queued', trigger: 'manual' }, { status: 201 });
    fake.losesAnswer = false;
    return new Response('{"id": 1', { status: 201 });
  };

  /** Ends the search if its time has come. */
  const look = (command: Command): Json => {
    if (command.status === 'started' && fake.uptime() >= command.began + fake.takes) {
      const all = kind === 'radarr' ? fake.data.movies : fake.data.episodes;
      const items = all.filter(({ id }) => command.items.includes(id as number));
      if (items.length === 0) Object.assign(command, { status: 'failed', message: 'Failed' });
      else {
        if (fake.indexers > 0) for (const item of items) item.lastSearchTime = isoOf(fake.now());
        const found = fake.indexers > 0 ? fake.brings(command) : 0;
        const start = { MoviesSearch: 'Completed search for 1 movies.', EpisodeSearch: 'Episode search completed.' }[command.name];
        const message = `${start ?? 'Season search completed.'} ${found} reports downloaded.`;
        Object.assign(command, { status: 'completed', message });
      }
    }
    const { id, name, status, message, queued } = command;
    return { id, name, status, queued: isoOf(queued), started: isoOf(queued), ...(message ? { message } : {}) };
  };

  const normal = (request: Request, url: URL, body: string): Response | Promise<Response> => {
    if (request.headers.get('x-api-key') !== key) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (request.method === 'POST') return url.pathname === '/api/v3/command' ? order(request, body) : notFound();
    const numbers = (name: string) => url.searchParams.getAll(name).map(Number);
    const numbered = /^\/api\/v3\/(command|movie|series)\/(\d+)$/.exec(url.pathname);
    if (numbered) {
      const [, what, number] = numbered;
      const isIt = ({ id }: { id?: unknown }) => id === Number(number);
      if (what === 'command') {
        const command = fake.commands.find(isIt);
        return command ? Response.json(look(command)) : notFound();
      }
      const found = (kind === 'radarr' && what === 'movie' ? fake.data.movies : []).find(isIt);
      const series = (kind === 'sonarr' && what === 'series' ? fake.data.series : []).find(isIt);
      return found || series ? Response.json(found ?? series) : notFound();
    }
    switch (url.pathname) {
      case '/api/v3/queue/details':
        return Response.json(fake.queue);
      case '/api/v3/command':
        return Response.json(fake.commands.map(look));
      case '/api/v3/health':
        return Response.json(fake.health);
      case '/api/v3/rootfolder':
        return Response.json(fake.folders);
      case '/api/v3/system/status':
        return Response.json({ appName: kind === 'radarr' ? 'Radarr' : 'Sonarr', version: fake.version, branch: 'test' });
      case '/api/v3/qualityprofile':
        return Response.json(fake.data.profiles);
      case '/api/v3/config/mediamanagement':
        return Response.json(fake.data.mediaManagement);
    }
    if (kind === 'radarr' && url.pathname === '/api/v3/movie') return Response.json(fake.data.movies);
    if (kind === 'radarr' && url.pathname === '/api/v3/moviefile') {
      const wanted = new Set(numbers('movieId'));
      return Response.json(fake.data.movieFiles.filter((file) => wanted.has(file.movieId as number)));
    }
    if (kind === 'sonarr' && url.pathname === '/api/v3/series') return Response.json(fake.data.series);
    if (kind === 'sonarr' && url.pathname === '/api/v3/episode') {
      const seasons = numbers('seasonNumber');
      const isMeant = ({ seriesId, seasonNumber }: Json) =>
        numbers('seriesId').includes(seriesId as number) && (seasons.length === 0 || seasons.includes(seasonNumber as number));
      return Response.json(fake.data.episodes.filter(isMeant));
    }
    return notFound();
  };

  const forever = () => new Promise<Response>(() => {});
  const stream = (start: string, more?: string) => {
    const [head, tail] = [start, more ?? ''].map((part) => new TextEncoder().encode(part));
    return new Response(
      new ReadableStream({
        start: (controller) => controller.enqueue(head),
        pull: (controller) => (more ? controller.enqueue(tail) : new Promise<void>(() => {})),
      }),
    );
  };

  const answer = (request: Request, url: URL, body: string): Response | Promise<Response> => {
    switch (fake.behaviour) {
      case 'normal':
        return normal(request, url, body);
      case 'silent':
        return forever();
      case 'stalls':
        return stream('[{"id":1,');
      case 'redirects':
        return new Response(null, { status: 302, headers: { Location: fake.redirectTo } });
      case 'endless':
        return stream('["', 'a'.repeat(65_536));
      case 'endless_list':
        return stream('[{}', ',{}'.repeat(20_000));
      case 'garbage':
        return new Response('{"appName": "Radarr", ', { headers: { 'Content-Type': 'application/json' } });
      case 'html':
        return new Response('<html>router login</html>', { headers: { 'Content-Type': 'text/html' } });
      case 'wrong_shape':
        return Response.json([{ appName: 5, id: '1', monitored: 'yes', __proto__: null }]);
      case 'broken':
        return new Response(`Exception with key ${key}`, { status: 500 });
      case 'zip_bomb':
        return new Response(Bun.gzipSync(new Uint8Array(50_000_000).fill(32)), {
          headers: { 'Content-Encoding': 'gzip', 'Content-Type': 'application/json' },
        });
    }
  };

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port,
    idleTimeout: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      const one = { method: request.method, path: url.pathname, query: url.search, key: request.headers.get('x-api-key'), body };
      seen.push(one);
      await fake.onRequest(one);
      await fake.gate;
      if (url.pathname !== '/api/v3/system/status') await fake.listGate;
      if (request.method === 'POST') await fake.orderGate;
      return answer(request, url, body);
    },
  });

  const fake: FakeArr = {
    kind,
    url: `http://127.0.0.1:${server.port}`,
    key,
    seen,
    behaviour: 'normal',
    version: '9.9.9',
    gate: Promise.resolve(),
    listGate: Promise.resolve(),
    onRequest: () => {},
    redirectTo: 'http://127.0.0.1:1/',
    data,
    commands: [],
    takes: 0,
    indexers: 3,
    brings: () => 0,
    refuses: null,
    losesAnswer: false,
    answersOrder: null,
    orderGate: Promise.resolve(),
    queue: [],
    health: [],
    folders: [{ id: 1, path: '/media/private/', accessible: true, freeSpace: 2e12, unmappedFolders: [] }],
    now: Date.now,
    uptime: Date.now,
    stop: () => void server.stop(true),
  };
  return fake;
}
