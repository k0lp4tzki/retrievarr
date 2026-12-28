/** Searching: only what was agreed, only as often as allowed, and never after the emergency stop. */
import { Database } from 'bun:sqlite';
import { afterEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { addEpisode, addMovie, addSeries, daysAgo, emptyData, file, type Data } from '../dev/sample.ts';
import { DEFAULT_SETTINGS, VERSION, type Kind } from '../src/shared/protocol.ts';
import { startSearch, type Order } from '../src/worker/arr.ts';
import { createHandlers } from '../src/worker/handlers.ts';
import { NO_CREDIT, type Search } from '../src/worker/plan.ts';
import { cleanUp, DAY, GB, HOUR, MINUTE, movies, stage, type Stage } from './stage.ts';

afterEach(cleanUp);

describe('the only thing an app is asked to do', () => {
  test('is a search for one movie, one episode or one season', async () => {
    const orders: [Kind, Order, object][] = [
      ['radarr', { scope: 'movie', id: 7 }, { name: 'MoviesSearch', movieIds: [7] }],
      ['sonarr', { scope: 'episode', id: 8 }, { name: 'EpisodeSearch', episodeIds: [8] }],
      ['sonarr', { scope: 'season', series: 9, season: 2 }, { name: 'SeasonSearch', seriesId: 9, seasonNumber: 2 }],
    ];
    for (const [kind, order, body] of orders) {
      const arr = startFakeArr(kind);
      expect(await startSearch(arr, order, () => {})).toBe(1000);
      expect(arr.seen).toEqual([{ method: 'POST', path: '/api/v3/command', query: '', key: arr.key, body: JSON.stringify(body) }]);
      expect(arr.commands[0]?.sender).toBe(`Retrievarr/${VERSION}`);
      arr.stop();
    }
  });

  test('is never sent to the wrong app, for a wrong number or without permission', async () => {
    const [radarr, sonarr] = [startFakeArr('radarr'), startFakeArr('sonarr')];
    let permits = 0;
    const permit = () => void permits++;
    const bad = [0, -1, 1.5, Number.NaN, 2 ** 31, '1', [1, 2], null, undefined, { valueOf: () => 1 }];
    for (const id of bad as number[]) {
      for (const order of [{ scope: 'movie', id }, { scope: 'episode', id }] as const) {
        await expect(startSearch(order.scope === 'movie' ? radarr : sonarr, order, permit)).rejects.toThrow();
      }
      for (const order of [{ scope: 'season', series: id, season: 1 }, { scope: 'season', series: 1, season: id }] as const) {
        await expect(startSearch(sonarr, order, permit)).rejects.toThrow();
      }
    }
    await expect(startSearch(sonarr, { scope: 'movie', id: 1 }, permit)).rejects.toMatchObject({ code: 'wrong_app' });
    await expect(startSearch(radarr, { scope: 'season', series: 1, season: 1 }, permit)).rejects.toMatchObject({ code: 'wrong_app' });
    expect(permits).toBe(0);
    const no = () => {
      throw new Error('not now');
    };
    await expect(startSearch(radarr, { scope: 'movie', id: 1 }, no)).rejects.toThrow('not now');
    expect([...radarr.seen, ...sonarr.seen]).toEqual([]);
    radarr.stop();
    sonarr.stop();
  });

  test('needs an app that still wants to talk: nothing is noted or sent once a request was ended', async () => {
    const arr = startFakeArr('radarr');
    let permits = 0;
    const end = AbortSignal.abort();
    await expect(startSearch({ ...arr, ended: end }, { scope: 'movie', id: 1 }, () => void permits++)).rejects.toMatchObject({ code: 'timeout' });
    expect([permits, arr.seen.length]).toEqual([0, 0]);
    arr.stop();
  });
});

describe('the dry run', () => {
  test('never sends anything, however long it lasts', async () => {
    const { arr, orders, pass, searcher, id } = await stage('radarr', movies(10).data, { active: false });
    await pass(2 * DAY, 10 * MINUTE);
    expect(orders()).toEqual([]);
    expect(searcher.view(id)).toMatchObject({ active: false, state: 'off', pause: null, used: { hour: 0, day: 0 } });
    expect(searcher.plan(id).due).toHaveLength(10);
    // It does not even ask how the app is doing.
    expect(arr.seen.some(({ path }) => /health|rootfolder|command/.test(path))).toBe(false);
  });

  test('already remembers what was being loaded', async () => {
    const { data, ids } = movies(2);
    const arr = startFakeArr('radarr', { data });
    arr.queue = [{ movieId: ids[0], downloadId: 'a', status: 'paused' }];
    const { pass, searcher, id } = await stage('radarr', data, { active: false, arr });
    await pass(MINUTE);
    const plan = () => {
      const { due, skipped, loading, waiting } = searcher.plan(id);
      return [due, skipped, loading, waiting].map((searches) => searches.length);
    };
    expect(plan()).toEqual([1, 0, 1, 0]);
    arr.queue = [];
    await pass(6 * HOUR);
    expect(plan()).toEqual([1, 0, 0, 1]);
  });
});

describe('the overview', () => {
  const ask = async ({ connections, scanner, searcher, store }: Stage, days: number[] = []) => {
    const answer = await createHandlers({ connections, scanner, searcher, store, log: () => {} }).overview({ days });
    return answer.connections[0];
  };

  test('plans less for today after a search that was turned down, although the calendar does not show it', async () => {
    const made = await stage('radarr', movies(80).data);
    made.arr.answersOrder = () => Response.json({ message: 'no' }, { status: 400 });
    await made.searcher.step(made.id);
    expect((await ask(made, [Date.now() - HOUR, Date.now() + DAY]))?.calendar?.days).toEqual([{ searches: 0, grabbed: 0, planned: 49 }]);
  });

  test('names the moment when something is due again, also if that is a new release', async () => {
    expect((await ask(await stage('radarr', movies(1, { released: 4 }).data)))?.plan).toMatchObject({ due: 0, waiting: 0, nextDue: null, dueAgain: Date.parse(daysAgo(-10)) });
    expect((await ask(await stage('radarr', movies(1).data)))?.plan).toMatchObject({ due: 1, dueAgain: null });
  });
});

describe('a search', () => {
  test('is followed until it is over, and its result is kept', async () => {
    const { data, ids } = movies(1);
    const { arr, clock, searcher, searched, store, id, log } = await stage('radarr', data);
    arr.takes = 2 * MINUTE;
    arr.brings = () => 1;
    await searcher.step(id);
    expect(searched()).toEqual([ids]);
    expect(searcher.view(id)).toMatchObject({ state: 'searching', now: { title: 'Film 0 (2020)', scope: 'movie' }, used: { hour: 1, day: 1 } });
    await searcher.step(id);
    expect(store.searches(id)).toMatchObject([{ outcome: 'running', command: 1000 }]);
    clock.now += 2 * MINUTE;
    await searcher.step(id);
    expect(store.searches(id)).toMatchObject([{ outcome: 'done', grabbed: 1, reason: 'missing' }]);
    expect(searcher.view(id).last).toBe(clock.now - 2 * MINUTE);
    expect(store.broughtSince(id, clock.now - 2 * MINUTE)).toEqual([{ at: clock.now - 2 * MINUTE, grabbed: 1 }]);
    expect(store.broughtSince(id, clock.now)).toEqual([]);
    // The log stays, also if someone deletes the connection together with its history.
    expect(log.filter((line) => line.startsWith('search_'))).toEqual([
      `search_started ${JSON.stringify({ connection: id, search: 1, scope: 'movie', title: 'Film 0 (2020)', season: null, episode: null, reason: 'missing' })}`,
      `search_ended ${JSON.stringify({ connection: id, search: 1, outcome: 'done', grabbed: 1 })}`,
    ]);
  });

  test('has started as many downloads as the app says, unless that is nonsense', async () => {
    for (const [said, counted] of [[0, 0], [999, 999], [1000, null], [999_999, null]] as const) {
      const { arr, clock, id, searcher, store } = await stage('radarr', movies(1).data);
      arr.brings = () => said;
      await searcher.step(id);
      clock.now += HOUR;
      await searcher.step(id);
      expect(store.searches(id)).toMatchObject([{ outcome: 'done', grabbed: counted }]);
    }
  });

  test('that no indexer has seen is named as such, and makes nobody wait longer the next time', async () => {
    const { data, ids } = movies(2);
    const { arr, searcher, store, id, pass } = await stage('radarr', data);
    const count = (item = 0) => store.attempts(id).get(ids[item] ?? 0)?.count;
    arr.indexers = 0;
    await searcher.step(id);
    expect(count()).toBe(1);
    await searcher.step(id);
    expect(store.searches(id)).toMatchObject([{ outcome: 'no_indexer', grabbed: 0 }]);
    expect(count()).toBe(0);
    arr.indexers = 1;
    await pass(15 * MINUTE);
    expect(store.searches(id)[0]).toMatchObject({ outcome: 'done', grabbed: 0 });
    expect(count(1)).toBe(1);
  });

  test('that fails, vanishes or never ends does not block the ones after it', async () => {
    const { arr, clock, searcher, store, id } = await stage('radarr', movies(5).data);
    const outcomes = async (change: () => void, wait = 0) => {
      await searcher.step(id);
      change();
      clock.now += wait;
      await searcher.step(id);
      const [last] = store.searches(id);
      clock.now += HOUR;
      return last?.outcome;
    };
    const last = () => arr.commands.at(-1) ?? { status: '' };
    arr.takes = 10 * DAY;
    expect(await outcomes(() => void (last().status = 'failed'))).toBe('failed');
    expect(await outcomes(() => void (last().status = 'orphaned'))).toBe('failed');
    expect(await outcomes(() => void arr.commands.splice(0))).toBe('unknown');
    expect(await outcomes(() => {}, 5 * HOUR)).toBe('running');
    clock.now += HOUR;
    await searcher.step(id);
    expect(store.searches(id)[0]?.outcome).toBe('unknown');
  });

  test('that brings a new file every time, but never a good one, comes at longer and longer intervals', async () => {
    const { data, ids } = movies(1);
    const { arr, clock, pass } = await stage('radarr', data);
    const began = clock.now;
    arr.brings = () => {
      Object.assign(data.movies[0] ?? {}, { hasFile: true });
      return (data.movieFiles = [{ movieId: ids[0], ...file({ score: -30_000 }) }]).length;
    };
    await pass(240 * DAY, 6 * HOUR);
    const days = arr.commands.map(({ queued }) => Math.round((queued - began) / DAY));
    // From "missing" to "wrong file", the counting starts again once.
    const wanted = [0, 7, 14, 28, 58, 148, 238];
    expect(days).toHaveLength(wanted.length);
    for (const [index, day] of wanted.entries()) expect((days[index] ?? 0) - day).toBeWithin(0, 5);
  });

  test('of a file with two episodes asks for the first one only, and both have to wait', async () => {
    const data = emptyData();
    const series = addSeries(data, 'Serie');
    const shared = file({ score: 9000 });
    for (const episode of [1, 2]) Object.assign(addEpisode(data, series, 1, episode), { episodeFile: shared, episodeFileId: shared.id });
    const { id, log, orders, searcher, store } = await stage('sonarr', data);
    await searcher.step(id);
    expect(orders()).toEqual([{ name: 'EpisodeSearch', episodeIds: [data.episodes[0]?.id] }]);
    expect(store.searches(id)).toMatchObject([{ scope: 'episode', season: 1, episodes: [1, 2] }]);
    expect(searcher.plan(id)).toMatchObject({ due: [], waiting: [{ episodes: [1, 2] }] });
    expect(log.join()).toContain('"title":"Serie","season":1,"episode":"1+2"');
  });

  test('of a season covers all of its open episodes', async () => {
    const data = emptyData();
    const series = addSeries(data, 'Serie');
    for (let episode = 1; episode <= 6; episode++) addEpisode(data, series, 3, episode, { file: null });
    addEpisode(data, series, 3, 7);
    const { id, orders, searcher, store } = await stage('sonarr', data);
    await searcher.step(id);
    expect(orders()).toEqual([{ name: 'SeasonSearch', seriesId: series, seasonNumber: 3 }]);
    expect(store.attempts(id).size).toBe(6);
    expect(searcher.plan(id).due).toEqual([]);
  });

  test('takes turns with those for other reasons, in the agreed shares and also over a restart', async () => {
    const files = { violates: { score: -30_000 }, missing: null, quality: { score: 9000, belowCutoff: true }, score: { score: 9000 } };
    const data = emptyData();
    for (const [reason, made] of Object.entries(files)) {
      for (let i = 0; i < 12; i++) addMovie(data, `${reason} ${i}`, { file: made, lastSearch: null });
    }
    let made = await stage('radarr', data, { settings: { perHour: 20 } });
    for (let i = 0; i < 20; i++) {
      await made.pass(3 * MINUTE);
      if (i % 3 === 2) made = await made.restart();
    }
    const reasons = made.store.searches(made.id).map(({ reason }) => reason).toReversed();
    expect(reasons).toHaveLength(20);
    for (const ten of [reasons.slice(0, 10), reasons.slice(10)]) {
      const shares = Object.keys(files).map((reason) => ten.filter((one) => one === reason).length);
      expect(shares).toEqual([4, 3, 2, 1]);
    }
  });

  test('does not end with the first one: everything gets its turn, and nothing gets it twice', async () => {
    const { data, ids } = movies(120);
    const loading = new Set(ids.slice(0, 20));
    const arr = startFakeArr('radarr', { data });
    const status = (i: number) => (i % 2 ? 'paused' : 'downloading');
    arr.queue = [...loading].map((movieId, i) => ({ movieId, downloadId: `d${i}`, status: status(i), sizeleft: 0 }));
    const { pass, searched } = await stage('radarr', data, { arr });
    await pass(3 * DAY, 5 * MINUTE);
    expect(searched().flat().toSorted()).toEqual(ids.filter((id) => !loading.has(id)).toSorted());
  });
});

describe('right before a search, the item is read again', () => {
  const cases: Record<string, (movie: Record<string, unknown>, data: Data) => void> = {
    'is no longer monitored': (movie) => void (movie.monitored = false),
    'is no longer available': (movie) => void (movie.isAvailable = false),
    'was deleted': (movie, data) => void data.movies.splice(data.movies.indexOf(movie), 1),
    'has a good file by now': (movie, data) => {
      movie.hasFile = true;
      data.movieFiles.push({ movieId: movie.id, ...file() });
    },
    'was searched by someone else': (movie) => void (movie.lastSearchTime = new Date().toISOString()),
  };
  for (const [what, change] of Object.entries(cases)) {
    test(`and one that ${what} is left out`, async () => {
      const { data, ids } = movies(2);
      const { id, searched, searcher } = await stage('radarr', data);
      const [first] = searcher.plan(id).due;
      const movie = data.movies.find((one) => one.id === first?.ids[0]);
      if (!movie) throw new Error('nothing is planned');
      change(movie, data);
      await searcher.step(id);
      expect(searched()).toEqual([ids.filter((other) => other !== first?.ids[0])]);
    });
  }

  test('and in Sonarr, series and episode both have to be monitored', async () => {
    const data = emptyData();
    const [off, on] = [addSeries(data, 'A'), addSeries(data, 'B')];
    const episodes = [off, on].flatMap((series) => [1, 2].map((episode) => addEpisode(data, series, 1, episode, { file: null })));
    const { id, pass, searched, searcher } = await stage('sonarr', data);
    (data.series.find((one) => one.id === off) as Record<string, unknown>).monitored = false;
    (episodes[2] as Record<string, unknown>).monitored = false;
    await searcher.step(id);
    await pass(2 * HOUR);
    expect(searched()).toEqual([[(episodes[3] as { id: number }).id]]);
  });

  test('and it is judged by its file, whatever the movie itself says about the score', async () => {
    const data = emptyData();
    const id = addMovie(data, 'Film', { file: { score: 9000 } });
    const { searcher, searched, store, ...rest } = await stage('radarr', data);
    // Some versions of Radarr always name 0 there, and others nothing at all.
    Object.assign(data.movies[0] ?? {}, { movieFile: { ...data.movieFiles[0], customFormatScore: 0 } });
    await searcher.step(rest.id);
    expect(searched()).toEqual([[id]]);
    expect(store.searches(rest.id)).toMatchObject([{ reason: 'score' }]);
  });
});

test('a whole check that ends while an item is just being read again is not overwritten by that', async () => {
  const { arr, id, scanner, searcher } = await stage('radarr', movies(2).data);
  const [asked, late] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
  arr.onRequest = ({ path }) => {
    if (!/\/movie\/\d+$/.test(path)) return;
    asked.resolve();
    return late.promise;
  };
  const step = searcher.step(id);
  await asked.promise;
  addMovie(arr.data, 'Neu', { file: null });
  await scanner.scan(id);
  late.resolve();
  await step;
  expect(scanner.library(id)?.entries.map(({ title }) => title)).toContain('Neu (2020)');
});

describe('what stands in the queue of the app', () => {
  test('is left alone, and for a week after that', async () => {
    const { data, ids } = movies(3);
    const { arr, id, pass, searched, searcher } = await stage('radarr', data);
    const loading = searcher.plan(id).due[0]?.ids[0] as number;
    arr.queue = [{ id: 1, movieId: loading, downloadId: 'a', title: 'x', status: 'paused', sizeleft: 1 }];
    await pass(DAY, 10 * MINUTE);
    const others = ids.filter((other) => other !== loading);
    expect(searched().flat().toSorted()).toEqual(others.toSorted());
    expect(searcher.plan(id).loading.map((search) => search.ids)).toEqual([[loading]]);
    // It has vanished. That is also how it looks while the download client is away.
    arr.queue = [];
    await pass(6.9 * DAY, 10 * MINUTE);
    expect(searched().flat()).not.toContain(loading);
    await pass(DAY / 2, 10 * MINUTE);
    expect(searched().flat()).toContain(loading);
  });

  test('is known again after a restart, even if the app has forgotten it', async () => {
    const { data } = movies(1);
    const first = await stage('radarr', data);
    first.arr.queue = [{ movieId: data.movies[0]?.id, downloadId: 'a', status: 'downloading' }];
    await first.pass(6 * HOUR);
    first.arr.queue = [];
    const { pass, searched } = await first.restart();
    await pass(6 * DAY, 10 * MINUTE);
    expect(searched()).toEqual([]);
    await pass(2 * DAY, 10 * MINUTE);
    expect(searched()).toHaveLength(1);
  });

  test('can be any episode, if Sonarr does not know more than the series', async () => {
    const data = emptyData();
    const [unknown, other] = [addSeries(data, 'A'), addSeries(data, 'B')];
    for (const series of [unknown, other]) for (const episode of [1, 2]) addEpisode(data, series, 1, episode, { file: null });
    const { arr, pass, searched } = await stage('sonarr', data);
    arr.queue = [{ seriesId: unknown, downloadId: 'a', status: 'completed' }, { downloadId: 'b', status: 'completed' }];
    await pass(DAY, 10 * MINUTE);
    const wanted = data.episodes.filter(({ seriesId }) => seriesId === other).map(({ id }) => id as number);
    expect(searched().flat().toSorted()).toEqual(wanted.toSorted());
  });

  test('keeps a season from being searched as a whole', async () => {
    const data = emptyData();
    const series = addSeries(data, 'Serie');
    const ids = Array.from({ length: 6 }, (_, i) => addEpisode(data, series, 1, i + 1, { file: null }).id as number);
    const { arr, orders, pass } = await stage('sonarr', data);
    arr.queue = [{ seriesId: series, episodeId: ids[0], downloadId: 'a', status: 'downloading' }];
    await pass(2 * HOUR);
    expect(orders().map(({ name, episodeIds }) => [name, ...(episodeIds ?? [])]).toSorted()).toEqual(
      ids.slice(1).map((one) => ['EpisodeSearch', one]).toSorted(),
    );
  });
});

describe('an app that cannot take a search', () => {
  const finding = (source: string, type: string, anchor = '') => ({ source, type, message: 'übersetzt', wikiUrl: `https://wiki.example.org/#${anchor}` });
  const downloads = (count: number, more: object = {}) =>
    Array.from({ length: count }, (_, i) => ({ id: i, downloadId: `d${i}`, title: `t${i}`, status: 'downloading', sizeleft: 0, ...more }));
  const folder = (changes: object) => [{ id: 1, path: '/media/private', accessible: true, freeSpace: 900 * GB, ...changes }];
  const command = (arr: FakeArr, name: string, status: string) => {
    arr.takes = 100 * DAY;
    arr.commands.push({ id: 5, name, items: [], series: null, season: null, sender: null, queued: arr.now(), began: arr.uptime(), status, message: null });
  };

  const cases: [string, (arr: FakeArr) => void, object | null][] = [
    ['a full queue', (arr) => (arr.queue = downloads(20)), { code: 'queue_full', found: 20, limit: 20 }],
    ['a queue full of what still waits for its turn', (arr) => (arr.queue = downloads(20, { status: 'queued' })), { code: 'queue_full' }],
    ['19 downloads', (arr) => (arr.queue = downloads(19)), null],
    ['a season of 30 episodes in one download', (arr) => (arr.queue = downloads(30, { downloadId: 'same' })), null],
    ['a hundred paused downloads of others', (arr) => (arr.queue = downloads(100, { status: 'paused' })), null],
    ['a hundred downloads that nobody imports', (arr) => (arr.queue = downloads(100, { status: 'completed' })), null],
    ['no download client', (arr) => (arr.health = [finding('DownloadClientCheck', 'warning')]), { code: 'no_client' }],
    ['one client of several that does not answer', (arr) => (arr.health = [finding('DownloadClientCheck', 'error')]), null],
    ['all clients blocked', (arr) => (arr.health = [finding('DownloadClientStatusCheck', 'error')]), { code: 'no_client' }],
    ['one client of several blocked', (arr) => (arr.health = [finding('DownloadClientStatusCheck', 'warning')]), null],
    ['no indexer to search', (arr) => (arr.health = [finding('IndexerSearchCheck', 'warning', 'no-indexers-available-with-automatic-search-enabled')]), { code: 'no_indexer' }],
    ['no indexer that answers', (arr) => (arr.health = [finding('IndexerSearchCheck', 'warning', 'indexers-are-unavailable-due-to-failures')]), { code: 'no_indexer' }],
    ['all indexers down', (arr) => (arr.health = [finding('IndexerStatusCheck', 'error')]), { code: 'no_indexer' }],
    ['all indexers down for long', (arr) => (arr.health = [finding('IndexerLongTermStatusCheck', 'error')]), { code: 'no_indexer' }],
    ['one indexer down', (arr) => (arr.health = [finding('IndexerStatusCheck', 'warning')]), null],
    ['no search by hand', (arr) => (arr.health = [finding('IndexerSearchCheck', 'warning', 'no-indexers-available-with-interactive-search-enabled')]), null],
    ['other findings', (arr) => (arr.health = [finding('RemovedSeriesCheck', 'error'), finding('UpdateCheck', 'warning')]), null],
    ['a search by someone else', (arr) => command(arr, 'MoviesSearch', 'started'), { code: 'busy' }],
    ['a search by someone else that waits for its turn', (arr) => command(arr, 'MissingMoviesSearch', 'queued'), { code: 'busy' }],
    ['a search that is over', (arr) => command(arr, 'MoviesSearch', 'completed'), null],
    ['another task', (arr) => command(arr, 'RssSync', 'started'), null],
    ['a folder that is gone', (arr) => (arr.folders = folder({ accessible: false })), { code: 'no_folder' }],
    ['a full disk', (arr) => (arr.folders = folder({ freeSpace: 50 * GB - 1 })), { code: 'no_space', found: 49, limit: 50 }],
    ['just enough space', (arr) => (arr.folders = folder({ freeSpace: 50 * GB })), null],
    [
      'a queue that will fill the disk',
      (arr) => ((arr.folders = folder({ freeSpace: 100 * GB })), (arr.queue = downloads(2, { sizeleft: 30 * GB }))),
      { code: 'no_space', found: 40, limit: 50 },
    ],
    [
      'a queue that will fill the disk, with the new name of the field',
      (arr) => ((arr.folders = folder({ freeSpace: 100 * GB })), (arr.queue = downloads(4, { sizeleft: undefined, sizeLeft: 30 * GB }))),
      { code: 'no_space', found: 0, limit: 50 },
    ],
    ['a folder of which nothing is known', (arr) => (arr.folders = folder({ path: '/somewhere/else', freeSpace: 0 })), null],
    ['space of which nothing is known', (arr) => (arr.folders = folder({ freeSpace: undefined })), { code: 'no_space', found: null, limit: 50 }],
  ];
  for (const [what, change, pause] of cases) {
    test(`${what}: ${pause ? 'waits and says why' : 'goes on'}`, async () => {
      const { arr, id, orders, pass, searcher } = await stage('radarr', movies(1).data);
      change(arr);
      await searcher.step(id);
      expect(orders()).toHaveLength(pause ? 0 : 1);
      if (!pause) return;
      expect(searcher.view(id)).toMatchObject({ state: 'paused', pause });
      await pass(3 * HOUR);
      expect(orders()).toHaveLength(0);
      Object.assign(arr, { queue: [], health: [], folders: folder({}) }).commands.splice(0);
      await pass(11 * MINUTE);
      expect(orders()).toHaveLength(1);
    });
  }

  test('for one folder is still searched for the others, and says which one is left out', async () => {
    const { data, ids } = movies(6);
    const places = ['D:\\Filme', 'E:\\Filme\\', 'F:\\Filme'];
    for (const [index, movie] of data.movies.entries()) movie.path = `${places[index % 3]}\\Film ${index}`;
    const { arr, pass, searched, searcher, id } = await stage('radarr', data);
    arr.folders = [
      ...folder({ path: 'd:\\filme\\', freeSpace: 0 }),
      ...folder({ id: 2, path: 'E:\\Filme' }),
      ...folder({ id: 3, path: 'F:\\Filme', accessible: false }),
    ];
    await pass(MINUTE);
    expect(searcher.view(id)).toMatchObject({ state: 'searching', pause: null, skipped: { code: expect.stringMatching(/^no_(space|folder)$/) } });
    await pass(DAY, 5 * MINUTE);
    expect(searched().flat().toSorted()).toEqual(ids.filter((_, index) => index % 3 === 1).toSorted());
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: expect.stringMatching(/^no_(space|folder)$/) } });
    arr.folders = places.flatMap((path, index) => folder({ id: index, path }));
    await pass(DAY, 5 * MINUTE);
    expect(searched()).toHaveLength(6);
    expect(searcher.view(id)).toMatchObject({ state: 'idle', pause: null, skipped: null });
  });

  test('is asked about its folders only if the rest is fine, and never with the limit 0', async () => {
    const asked = (arr: FakeArr) => arr.seen.some(({ path }) => path.endsWith('rootfolder'));
    const busy = await stage('radarr', movies(1).data);
    busy.arr.queue = downloads(20);
    await busy.pass(HOUR);
    expect(asked(busy.arr)).toBe(false);
    const off = await stage('radarr', movies(1).data, { settings: { minFree: 0 } });
    off.arr.folders = folder({ freeSpace: 0 });
    await off.searcher.step(off.id);
    expect([asked(off.arr), off.orders().length]).toEqual([false, 1]);
  });

  test('has to look at its disks once an hour at most, and again after a download was started', async () => {
    const { arr, pass, orders } = await stage('radarr', movies(60).data, { settings: { perHour: 20 } });
    const asked = () => arr.seen.filter(({ path }) => path.endsWith('rootfolder')).length;
    await pass(2 * HOUR);
    expect([orders().length, asked()]).toEqual([40, 2]);
    arr.brings = () => 1;
    await pass(30 * MINUTE);
    expect([orders().length, asked()]).toEqual([50, 12]);
  });

  test('takes no more once the downloads started from here fill the queue, also if they are paused', async () => {
    const { arr, id, orders, pass, searcher } = await stage('radarr', movies(9).data, { settings: { maxQueue: 3 } });
    arr.brings = ({ items }) => arr.queue.push({ movieId: items[0], downloadId: `d${items[0]}`, status: 'paused' }) && 1;
    await pass(2 * DAY, 5 * MINUTE);
    expect(orders()).toHaveLength(3);
    expect(searcher.view(id)).toMatchObject({ pause: { code: 'queue_full', found: 3, limit: 3 } });
  });

  test('is looked at again at once when a setting was changed', async () => {
    const { arr, id, orders, searcher, settled, store } = await stage('radarr', movies(1).data);
    arr.queue = downloads(25);
    await searcher.step(id);
    expect(searcher.view(id)).toMatchObject({ pause: { code: 'queue_full' } });
    store.saveSettings({ ...DEFAULT_SETTINGS, maxQueue: 26 });
    searcher.wake();
    expect(searcher.view(id).pause).toBe(null);
    await settled();
    expect(orders()).toHaveLength(1);
  });

  test('is looked at again soon if a setting was changed while it was just answering', async () => {
    const { arr, id, orders, pass, searcher, store } = await stage('radarr', movies(1).data);
    arr.folders = arr.folders.map((folder) => ({ ...folder, freeSpace: 10 * GB }));
    arr.onRequest = ({ path }) => {
      if (!path.endsWith('/rootfolder') || store.settings().minFree === 5) return;
      // The step that is waiting for this still goes by the old limit.
      store.saveSettings({ ...DEFAULT_SETTINGS, minFree: 5 });
      searcher.wake();
    };
    await searcher.step(id);
    expect(orders()).toHaveLength(0);
    await pass(MINUTE);
    expect(orders()).toHaveLength(1);
  });

  test('says why if it does not answer, and is tried again later', async () => {
    const { arr, id, log, orders, pass, searcher } = await stage('radarr', movies(1).data);
    arr.behaviour = 'broken';
    await searcher.step(id);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'no_answer', error: 'unexpected_answer' } });
    const before = arr.seen.length;
    await pass(2 * HOUR);
    // One look every ten minutes, and one line in the log.
    expect(arr.seen.length - before).toBeLessThan(50);
    expect(log.filter((line) => line.startsWith('search_paused'))).toHaveLength(1);
    arr.behaviour = 'normal';
    await pass(11 * MINUTE);
    expect(orders()).toHaveLength(1);
  });

  test('is not looked at before something is due, and then at once', async () => {
    // One was searched almost a week ago, the other one is almost old enough.
    for (const [days, options] of [[7, { lastSearch: 7 - 3 / 1440 }], [14, { released: 14 - 3 / 1440 }]] as const) {
      // The dates of the movies count from the start of this file, and by now, some time has passed.
      const { clock, id, orders, pass, searcher } = await stage('radarr', movies(1, options).data, { clock: { now: Date.parse(daysAgo(0)), jumped: 0 } });
      await searcher.step(id);
      const { state, next } = searcher.view(id);
      expect([days, state]).toEqual([days, 'idle']);
      // The usual rest would be ten minutes.
      expect((next ?? 0) - clock.now).toBeWithin(2 * MINUTE, 3 * MINUTE + 1);
      await pass(2 * MINUTE);
      expect(orders()).toHaveLength(0);
      await pass(2 * MINUTE);
      expect(orders()).toHaveLength(1);
    }
  });

  test('is not forgotten if it gets its turn while the plan is being made', async () => {
    const turn = Date.parse(daysAgo(0));
    let [begin, looks] = [turn - DAY, 0];
    // Every time someone looks at this clock, a millisecond has passed.
    const clock = { jumped: 0, get now() { return begin + looks++; } };
    const { id, searcher } = await stage('radarr', movies(1, { released: 14 }).data, { clock });
    for (let before = 0; before <= 30; before++) {
      [begin, looks] = [turn - before, 0];
      const at = searcher.dueAgain(id);
      expect([before, at !== null && at <= Math.max(turn, begin + looks)]).toEqual([before, true]);
    }
  });

  test('does not end the program if the data is locked right after there was nothing to do', async () => {
    let plans = Infinity;
    const { id, log, pass, searcher } = await stage('radarr', movies(1, { lastSearch: 1 }).data, {
      meddle: (store) => {
        const credit = store.credit.bind(store);
        store.credit = (one) => {
          if (plans-- <= 0) throw new Error('database is locked');
          return credit(one);
        };
        return store;
      },
    });
    // The first plan says that nothing is due. The next one looks for the date.
    plans = 1;
    await searcher.step(id);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'own_error' } });
    expect(log.filter((line) => line.startsWith('search_crashed'))).toEqual([expect.stringContaining('database is locked')]);
    plans = Infinity;
    await pass(11 * MINUTE);
    expect(searcher.view(id).state).toBe('idle');
  });

  test('is looked at again as soon as its library was read again', async () => {
    const { data } = movies(0);
    const { arr, clock, id, orders, scanner, searcher } = await stage('radarr', data);
    await searcher.step(id);
    expect(searcher.view(id)).toMatchObject({ state: 'idle' });
    addMovie(data, 'Neu', { file: null, lastSearch: null });
    clock.now += MINUTE;
    await scanner.scan(id);
    await searcher.step(id);
    expect(orders()).toHaveLength(1);
    expect(arr.commands).toHaveLength(1);
  });

  test('is looked at again soon if its library was read while it was just answering', async () => {
    const { arr, clock, id, orders, scanner, searcher } = await stage('radarr', movies(1).data);
    arr.queue = downloads(25);
    arr.onRequest = async ({ path }) => {
      // Only a step asks for this. It has looked at the old library already and does not know the new one.
      if (!path.endsWith('/health')) return;
      arr.onRequest = () => {};
      clock.now += MINUTE;
      await scanner.scan(id);
    };
    await searcher.step(id);
    expect(orders()).toHaveLength(0);
    arr.queue = [];
    clock.now += MINUTE;
    await searcher.step(id);
    expect(orders()).toHaveLength(1);
  });

  test('or was not read for a day is not searched', async () => {
    const { arr, clock, id, orders, scanner, searcher } = await stage('radarr', movies(1).data);
    clock.now += 25 * HOUR;
    arr.behaviour = 'broken';
    await scanner.scan(id);
    arr.behaviour = 'normal';
    await searcher.step(id);
    expect(orders()).toEqual([]);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'not_checked', error: 'unexpected_answer' } });
  });

  test('because it is just starting is tried again by itself', async () => {
    const { data } = movies(1);
    const arr = startFakeArr('radarr', { data });
    arr.behaviour = 'broken';
    const { id, orders, pass, scanner } = await stage('radarr', data, { arr });
    expect(scanner.view(id)).toMatchObject({ state: 'failed', checkedAt: null });
    arr.behaviour = 'normal';
    await pass(9 * MINUTE);
    expect(scanner.view(id).state).toBe('failed');
    await pass(2 * MINUTE);
    expect(scanner.view(id).state).toBe('done');
    expect(orders()).toHaveLength(1);
  });
});

describe('files that vanish', () => {
  /** With a good file each, and one more movie without any. */
  const collection = async (count: number, options = {}) => {
    const data = emptyData();
    for (let i = 0; i < count; i++) addMovie(data, `Film ${i}`);
    addMovie(data, 'Fehlt schon immer', { file: null });
    const made = await stage('radarr', data, options);
    const files = data.movieFiles.slice();
    await made.pass(MINUTE);
    /** The disk is gone, and Radarr has noticed that. */
    const vanish = (lost: number) => {
      const gone = new Set(data.movieFiles.splice(0, lost).map(({ movieId }) => movieId));
      for (const movie of data.movies) if (gone.has(movie.id)) movie.hasFile = false;
    };
    /** All of them, or only some. The others are gone then. */
    const comeBack = (isThere = (_: number) => true) => {
      const there = files.filter((_, index) => isThere(index));
      data.movieFiles.splice(0, Number.POSITIVE_INFINITY, ...there);
      for (const movie of data.movies) movie.hasFile = there.some(({ movieId }) => movieId === movie.id);
    };
    return { ...made, data, vanish, comeBack };
  };

  test('all at once end the searches until they are back', async () => {
    const { comeBack, id, log, orders, pass, searcher, vanish } = await collection(30);
    expect(orders()).toHaveLength(1);
    vanish(21);
    await pass(2 * DAY, 10 * MINUTE);
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'files_lost', found: 21 }, lost: 21 });
    expect(log.some((line) => line.startsWith('files_lost') && line.includes('21'))).toBe(true);
    comeBack();
    await pass(7 * HOUR, 10 * MINUTE);
    expect(searcher.view(id)).toMatchObject({ state: 'idle', pause: null, lost: 0 });
  });

  test('end them also after a restart, until someone says that this is right', async () => {
    const first = await collection(30);
    first.end();
    first.vanish(21);
    const { id, orders, pass, searcher } = await first.restart();
    await pass(DAY, 10 * MINUTE);
    expect(orders()).toHaveLength(1);
    expect(searcher.acceptLoss(id, 21)).toBe('accepted');
    await pass(DAY, 10 * MINUTE);
    expect(orders()).toHaveLength(22);
    expect(searcher.view(id).lost).toBe(0);
  });

  test('while the next search is just being prepared let nothing out either', async () => {
    for (const where of ['queue/details', 'health', 'rootfolder', '/movie/']) {
      const { arr, clock, id, orders, pass, scanner, searcher, vanish } = await collection(30);
      for (const file of arr.data.movieFiles) file.customFormatScore = -5000;
      await scanner.scan(id);
      await pass(HOUR + 5 * MINUTE);
      const before = orders().length;
      expect(before).toBeGreaterThan(1);
      let isDone = false;
      // Someone clicks on "check now", and the check is faster than the step that is under way.
      arr.onRequest = async ({ path }) => {
        if (isDone || !path.includes(where)) return;
        isDone = true;
        vanish(25);
        await scanner.scan(id);
      };
      clock.now += HOUR;
      await searcher.step(id);
      expect([where, isDone, orders().length - before]).toEqual([where, true, 0]);
      arr.onRequest = () => {};
      await searcher.step(id);
      expect(searcher.view(id)).toMatchObject({ lost: 25, pause: { code: 'files_lost' } });
    }
  });

  test('may be the news of a check that has only just ended, so the next search waits for a look at it', async () => {
    const { clock, id, log, orders, scanner, searcher, store } = await stage('radarr', movies(1).data);
    const [view, attempts] = [scanner.view.bind(scanner), store.attempts.bind(store)];
    // It ends when this step has already looked at the one before.
    store.attempts = (connection) => {
      scanner.view = (one) => ({ ...view(one), checkedAt: clock.now + 1 });
      return attempts(connection);
    };
    await searcher.step(id);
    expect(orders()).toEqual([]);
    expect(log.some((line) => line.startsWith('search_held'))).toBe(true);
    Object.assign(store, { attempts });
    Object.assign(scanner, { view });
    clock.now += 11 * MINUTE;
    await searcher.step(id);
    expect(orders()).toHaveLength(1);
  });

  test('are noticed right before a search, even if the last check still knew them', async () => {
    const data = emptyData();
    for (let i = 0; i < 60; i++) addMovie(data, `Film ${i}`, { file: { score: -5000 } });
    const { arr, clock, id, orders, pass, searcher } = await stage('radarr', data);
    const start = clock.now;
    await pass(5 * MINUTE);
    expect(orders()).toHaveLength(1);
    const disk = new Set(data.movieFiles.splice(0, 40).map(({ movieId }) => movieId));
    for (const movie of data.movies) if (disk.has(movie.id)) movie.hasFile = false;
    // As long as the app cannot be read as a whole, nobody knows how many there are.
    arr.onRequest = ({ path }) => void (arr.behaviour = path.endsWith('/movie') ? 'broken' : 'normal');
    await pass(HOUR);
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id)).toMatchObject({ lost: 0, pause: { code: 'not_checked', error: 'unexpected_answer' } });
    arr.onRequest = () => {};
    arr.behaviour = 'normal';
    // The next check would only come in six hours.
    await pass(start + 5 * HOUR - clock.now);
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id)).toMatchObject({ lost: 40, pause: { code: 'files_lost' } });
  });

  test('one by one are searched, once a whole check has shown that it is only them', async () => {
    const data = emptyData();
    for (let i = 0; i < 40; i++) addMovie(data, `Film ${i}`, { file: { score: i < 5 ? -5000 : 12_000 } });
    const { id, orders, pass, searcher } = await stage('radarr', data);
    await pass(MINUTE);
    const gone = data.movieFiles.splice(0, 5).map(({ movieId }) => movieId);
    for (const movie of data.movies) if (gone.includes(movie.id)) movie.hasFile = false;
    await pass(3 * HOUR);
    expect(searcher.view(id).lost).toBe(0);
    expect(orders().map(({ movieIds }) => movieIds[0]).toSorted()).toEqual(gone.toSorted());
  });

  test('are noticed for a season as well, together with what is finished in it', async () => {
    const data = emptyData();
    for (let i = 0; i < 4; i++) {
      const series = addSeries(data, `Serie ${i}`);
      for (let episode = 1; episode <= 12; episode++) addEpisode(data, series, 1, episode, { file: episode <= 5 ? { score: -5000 } : {} });
    }
    const { id, orders, pass, searcher } = await stage('sonarr', data);
    await pass(MINUTE);
    expect(orders()).toHaveLength(1);
    for (const episode of data.episodes) {
      episode.hasFile = false;
      delete episode.episodeFile;
    }
    await pass(5 * HOUR);
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id)).toMatchObject({ lost: 48 });
  });

  test('are not forgotten if they vanish just while a check reads them', async () => {
    const { data, id, orders, pass, scanner, searcher, vanish } = await collection(30);
    // Radarr still says that they are there, and then has none of them.
    const files = data.movieFiles.splice(0, 25);
    await scanner.scan(id);
    await pass(MINUTE);
    data.movieFiles.unshift(...files);
    vanish(25);
    await pass(7 * HOUR, 10 * MINUTE);
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id)).toMatchObject({ lost: 25 });
  });

  test('are accepted only as many as someone has seen', async () => {
    const { clock, id, orders, pass, scanner, searcher, vanish } = await collection(60);
    vanish(25);
    clock.now += HOUR;
    await scanner.scan(id);
    await searcher.step(id);
    expect(searcher.view(id).lost).toBe(25);
    // The question is on the screen, and now the rest of the disk goes as well.
    vanish(30);
    clock.now += MINUTE;
    await scanner.scan(id);
    expect(searcher.acceptLoss(id, 25)).toBe('more_lost');
    expect(searcher.view(id).lost).toBe(55);
    await pass(DAY, 10 * MINUTE);
    expect(orders()).toHaveLength(1);
    expect(searcher.acceptLoss(id, 55)).toBe('accepted');
    expect(searcher.acceptLoss('c-unknown', 55)).toBe('not_checked');
  });

  test('are counted over a whole day, because an app notices a missing disk one title after the other', async () => {
    const first = await collection(60);
    const { clock } = first;
    // One check falls right into the middle of it, and nothing is asked about that.
    first.vanish(18);
    clock.now += HOUR;
    await first.scanner.scan(first.id);
    await first.pass(5 * MINUTE);
    expect([first.searcher.view(first.id).lost, first.orders().length]).toEqual([0, 2]);
    first.end();
    // A restart in between does not start the count again.
    const { id, orders, pass, scanner, searcher } = await first.restart();
    first.vanish(18);
    clock.now += HOUR;
    await scanner.scan(id);
    await pass(3 * DAY, 10 * MINUTE);
    expect([searcher.view(id).lost, orders().length]).toEqual([36, 2]);
    first.comeBack();
    await pass(7 * HOUR, 10 * MINUTE);
    expect(searcher.view(id)).toMatchObject({ lost: 0, pause: null });
  });

  test('day by day are nothing special', async () => {
    const { id, log, orders, pass, searcher, vanish } = await collection(45);
    for (let day = 0; day < 3; day++) {
      vanish(15);
      await pass(DAY + 7 * HOUR, 10 * MINUTE);
      expect(searcher.view(id).lost).toBe(0);
    }
    expect(orders()).toHaveLength(46);
    expect(log.filter((line) => line.startsWith('files_lost'))).toEqual([]);
  });

  test('during the check that someone is asked about do not count as accepted', async () => {
    const { data, id, orders, pass, scanner, searcher, vanish } = await collection(80);
    vanish(25);
    // Radarr still says that these are there, and then has none of them.
    const files = data.movieFiles.splice(0, 40);
    await scanner.scan(id);
    await pass(MINUTE);
    expect(searcher.view(id).lost).toBe(25);
    expect(searcher.acceptLoss(id, 25)).toBe('accepted');
    data.movieFiles.unshift(...files);
    vanish(40);
    await scanner.scan(id);
    await pass(DAY, 10 * MINUTE);
    expect([searcher.view(id).lost, orders().length]).toEqual([40, 1]);
  });

  test('still count if they are back for a moment, just while a check reads them', async () => {
    const { clock, comeBack, data, id, pass, scanner, searcher, vanish } = await collection(60);
    vanish(15);
    await scanner.scan(id);
    await pass(MINUTE);
    comeBack();
    // Radarr says that all of them are there, and then has none of these any more.
    const files = data.movieFiles.splice(0, 30);
    clock.now += HOUR;
    await scanner.scan(id);
    await pass(MINUTE);
    data.movieFiles.unshift(...files);
    vanish(30);
    clock.now += HOUR;
    await scanner.scan(id);
    await pass(MINUTE);
    expect(searcher.view(id).lost).toBe(30);
  });

  test('are not forgotten by a click that comes too late', async () => {
    const { clock, comeBack, id, pass, scanner, searcher, vanish } = await collection(60);
    vanish(25);
    await scanner.scan(id);
    await pass(MINUTE);
    expect(searcher.view(id).lost).toBe(25);
    // The question is still open somewhere, but all of them are back, and then the disk goes again.
    comeBack();
    vanish(15);
    clock.now += HOUR;
    await scanner.scan(id);
    expect(searcher.acceptLoss(id, 25)).toBe('accepted');
    vanish(15);
    clock.now += HOUR;
    await scanner.scan(id);
    await pass(MINUTE);
    expect(searcher.view(id).lost).toBe(30);
  });

  test('count as well if they have only arrived or come back while a loss was open', async () => {
    const arrived = await collection(30);
    const check = async ({ clock, id, pass, scanner }: Awaited<ReturnType<typeof collection>>) => {
      clock.now += HOUR;
      await scanner.scan(id);
      await pass(MINUTE);
    };
    arrived.vanish(21);
    await check(arrived);
    for (let i = 0; i < 40; i++) addMovie(arrived.data, `Neu ${i}`);
    await check(arrived);
    expect(arrived.searcher.view(arrived.id).lost).toBe(21);
    arrived.vanish(49);
    await check(arrived);
    // Nobody has been shown the new ones yet.
    expect(arrived.searcher.acceptLoss(arrived.id, 21)).toBe('more_lost');
    expect(arrived.searcher.view(arrived.id).lost).toBe(70);

    // A disk that comes and goes, each time with other files on it.
    const back = await collection(60);
    back.comeBack((index) => index >= 20);
    await check(back);
    expect(back.searcher.view(back.id).lost).toBe(0);
    back.comeBack((index) => index < 20 || index >= 41);
    await check(back);
    expect(back.searcher.view(back.id).lost).toBe(21);
    back.comeBack((index) => index >= 20 && index < 41);
    await check(back);
    expect(back.searcher.view(back.id).lost).toBe(39);
  });

  test('do not fill the disk while a loss is open, even if the app names other ones with every check', async () => {
    const { clock, data, id, pass, scanner, searcher, store, vanish } = await collection(30);
    vanish(25);
    const movies = () => data.movies.map((movie) => Number(movie.id));
    // As many as fit, from all the checks before.
    store.setLost(id, new Map(), [...movies(), ...Array.from({ length: 200_000 }, (_, i) => 1_000_000 + i)]);
    addMovie(data, 'Gerade erst da');
    clock.now += HOUR;
    await scanner.scan(id);
    await pass(MINUTE);
    expect(searcher.view(id).lost).toBe(26);
    const known = store.files(id);
    expect(known.size).toBe(200_000);
    // What the app names now is all in there. Only what it has not named for a long time makes room.
    expect(movies().filter((movie) => !known.has(movie))).toEqual([]);
  });

  test('since the last check do not count as accepted, even if a search has already come across them', async () => {
    const data = emptyData();
    const seasons = [addSeries(data, 'Serie 1'), addSeries(data, 'Serie 2')];
    const [first = [], other = []] = seasons.map((series, index) =>
      Array.from({ length: index ? 30 : 25 }, (_, i) => addEpisode(data, series, 1, i + 1, index && i === 0 ? { file: null, lastSearch: null } : {})),
    );
    const { arr, clock, id, orders, pass, scanner, searcher } = await stage('sonarr', data);
    const vanish = (episodes: Data['episodes']) => {
      for (const episode of episodes) Object.assign(episode, { hasFile: false, episodeFileId: 0, episodeFile: undefined });
    };
    arr.takes = 5 * MINUTE;
    await searcher.step(id);
    expect(orders()).toHaveLength(1);
    vanish(first);
    clock.now += MINUTE;
    await scanner.scan(id);
    await searcher.step(id);
    expect(searcher.view(id).lost).toBe(25);
    // The search ends without a download. For that, its season is read once more.
    vanish(other);
    await pass(10 * MINUTE);
    expect(searcher.view(id).now).toBeNull();
    expect(searcher.acceptLoss(id, 25)).toBe('accepted');
    clock.now += MINUTE;
    await scanner.scan(id);
    await pass(DAY, 10 * MINUTE);
    expect([searcher.view(id).lost, orders().length]).toEqual([29, 1]);
  });

  test('one by one are simply missing', async () => {
    const { id, orders, pass, searcher, vanish } = await collection(30);
    vanish(20);
    await pass(DAY, 10 * MINUTE);
    expect(searcher.view(id).lost).toBe(0);
    expect(orders()).toHaveLength(21);
  });

  test('are noticed in the dry run as well', async () => {
    const { id, pass, searcher, vanish } = await collection(30, { active: false });
    vanish(25);
    await pass(7 * HOUR, 10 * MINUTE);
    expect(searcher.view(id)).toMatchObject({ state: 'off', lost: 25 });
  });
});

describe('the emergency stop', () => {
  test('lets nothing through any more, not even what was already on its way to the app', async () => {
    const { arr, id, orders, pass, searcher } = await stage('radarr', movies(5).data);
    const [arrived, answer] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
    arr.onRequest = async ({ path }) => {
      if (!/\/movie\/\d+$/.test(path)) return;
      arrived.resolve();
      await answer.promise;
    };
    const step = searcher.step(id);
    // Everything was asked and the item is just being read again. After that, the search would go out.
    await arrived.promise;
    expect(searcher.emergencyStop()).toBe(true);
    answer.resolve();
    await step;
    await pass(3 * DAY, 10 * MINUTE);
    expect(orders()).toEqual([]);
    expect(searcher.view(id)).toMatchObject({ active: true, state: 'off', pause: null });
    expect(searcher.emergencyStop()).toBe(false);
  });

  test('counts even if it cannot be written to the disk, and is written as soon as that works', async () => {
    const first = await stage('radarr', movies(5).data);
    const { log, pass, searcher, store } = first;
    const { setStopped } = store;
    store.setStopped = () => {
      throw new Error('disk full');
    };
    expect(searcher.emergencyStop()).toBe(true);
    expect([searcher.isStopped(), searcher.isStopStored()]).toEqual([true, false]);
    await pass(DAY, 10 * MINUTE);
    expect(first.orders()).toEqual([]);
    expect(log.filter((line) => line.startsWith('stop_not_stored'))).toHaveLength(1);
    store.setStopped = setStopped;
    await pass(MINUTE);
    expect(searcher.isStopStored()).toBe(true);
    const second = await first.restart();
    expect(second.searcher.isStopped()).toBe(true);
  });

  test('stays if its end cannot be written to the disk, also if the stop itself could not', async () => {
    for (const isFull of [false, true]) {
      const { orders, pass, searcher, store } = await stage('radarr', movies(5).data);
      const fails = () => {
        throw new Error('disk full');
      };
      if (isFull) store.setStopped = fails;
      searcher.emergencyStop();
      store.setStopped = fails;
      expect(() => searcher.resume()).toThrow('disk full');
      await pass(DAY, 10 * MINUTE);
      expect([searcher.isStopped(), orders().length]).toEqual([true, 0]);
    }
  });

  test('is asked about once more in the moment of sending', async () => {
    const { id, orders, searcher, store } = await stage('radarr', movies(5).data);
    const begin = store.begin.bind(store);
    store.begin = (...given) => {
      // Pressed in another program with the same data.
      store.setStopped(true);
      return begin(...given);
    };
    await searcher.step(id);
    expect(orders()).toEqual([]);
    expect(store.searches(id)).toEqual([]);
    // This one says so as well, and can be used to go on.
    expect([searcher.isStopped(), searcher.view(id).state, searcher.isStopStored()]).toEqual([true, 'off', true]);
    expect(searcher.resume()).toBe(true);
    expect(searcher.isStopped()).toBe(false);
  });

  test('has nothing between it and the request, not even a line in the log', async () => {
    const { id, log, searcher } = await stage('radarr', movies(1).data);
    const { fetch } = globalThis;
    const written: boolean[] = [];
    // To write into a window can take as long as someone marks text in it.
    globalThis.fetch = ((address: string, options: RequestInit) => {
      if (options.method === 'POST') written.push(log.some((line) => line.startsWith('search_started')));
      return fetch(address, options);
    }) as typeof fetch;
    try {
      await searcher.step(id);
    } finally {
      globalThis.fetch = fetch;
    }
    expect(written).toEqual([false]);
    expect(log.filter((line) => line.startsWith('search_started'))).toHaveLength(1);
  });

  test('survives a restart and ends only when someone says so', async () => {
    const first = await stage('radarr', movies(5).data);
    first.searcher.emergencyStop();
    const { id, orders, pass, searcher, settled } = await first.restart();
    expect(searcher.isStopped()).toBe(true);
    await pass(DAY, 10 * MINUTE);
    expect(orders()).toEqual([]);
    expect(searcher.resume()).toBe(true);
    // It goes on by itself and does not wait for its next turn.
    await settled();
    expect(orders()).toHaveLength(1);
    expect(searcher.view(id).active).toBe(true);
    expect(searcher.resume()).toBe(false);
  });

  test('still lets the page see how the last search ended', async () => {
    const { arr, clock, id, searcher, store } = await stage('radarr', movies(1).data);
    arr.takes = MINUTE;
    await searcher.step(id);
    searcher.emergencyStop();
    clock.now += 2 * MINUTE;
    await searcher.step(id);
    expect(store.searches(id)).toMatchObject([{ outcome: 'done' }]);
  });
});

describe('the limits', () => {
  test('survive a restart', async () => {
    const first = await stage('radarr', movies(5).data);
    await first.searcher.step(first.id);
    const { orders, pass } = await first.restart();
    await pass(11 * MINUTE);
    expect(orders()).toHaveLength(1);
    await pass(2 * MINUTE);
    expect(orders()).toHaveLength(2);
  });

  test('hold for two programs with the same data together', async () => {
    const first = await stage('radarr', movies(5).data);
    const second = await stage('radarr', first.arr.data, { dir: first.dir, arr: first.arr, clock: first.clock });
    await Promise.all([first.searcher.step(first.id), second.searcher.step(second.id)]);
    expect(first.orders()).toHaveLength(1);
    second.end();
  });

  test('are asked about once more in the very step in which a search is noted, like everything else', async () => {
    const { clock, id, searcher, store } = await stage('radarr', movies(2).data);
    const [first, second] = searcher.plan(id).due as [Search, Search];
    // Another program with the same data can always be a moment faster.
    const begin = (search: Search, later: number) => {
      const at = clock.now + later;
      const attempts = search.ids.map((item) => ({ item, at, met: null, count: 1, cause: '' }));
      return store.begin(id, at, { search, attempts, credit: NO_CREDIT });
    };
    const row = begin(first, 0) ?? 0;
    expect(row).toBeGreaterThan(0);
    // That one still runs.
    expect(begin(second, HOUR)).toBeNull();
    store.end(row, 'done');
    // Too soon, and the same thing again.
    expect([begin(second, 11 * MINUTE), begin(first, HOUR), begin(first, 6 * DAY)]).toEqual([null, null, null]);
    store.setActive(id, false);
    expect(begin(second, HOUR)).toBeNull();
    store.setActive(id, true);
    store.setStopped(true);
    expect(begin(second, HOUR)).toBeNull();
    store.setStopped(false);
    // Many files have vanished, and nobody has said that this is right.
    store.saveFiles(id, []);
    store.setLost(id, new Map([[901, clock.now]]), []);
    expect(begin(second, HOUR)).toBeNull();
    store.saveFiles(id, []);
    expect(begin(second, HOUR)).toBeGreaterThan(row);
  });

  test('allow the next search at a time that does not move, although no two clocks agree exactly', async () => {
    const { clock, id, pass, searcher } = await stage('radarr', movies(3).data);
    await pass(2 * MINUTE);
    const { state, next } = searcher.view(id);
    expect([state, next]).toEqual(['waiting', expect.any(Number)]);
    for (const apart of [3, -12, 900]) {
      clock.now += 1000;
      clock.jumped = apart;
      expect(searcher.view(id).next).toBe(next);
    }
    // Someone has set the clock. Then the date is another one, but the search still takes as long.
    Object.assign(clock, { now: clock.now + 2 * HOUR, jumped: 2 * HOUR });
    expect(searcher.view(id).next).toBe((next ?? 0) + 2 * HOUR);
  });

  test('count separately for each app', async () => {
    const { clock, connections, id, orders, pass, scanner, searcher, store } = await stage('radarr', movies(2).data);
    const other = startFakeArr('radarr', { data: movies(1).data });
    Object.assign(other, { now: () => clock.now, uptime: () => clock.now });
    const { id: second } = await connections.create({ name: 'Zweites', kind: 'radarr', url: other.url, key: other.key });
    store.setActive(second, true);
    await scanner.scan(second);
    for (const one of [id, second]) await searcher.step(one);
    expect([orders().length, other.commands.length]).toEqual([1, 1]);
    for (const one of [id, second]) expect(searcher.view(one).used).toEqual({ hour: 1, day: 1 });
    // What the page shows of the past is also about one app only.
    const first = clock.now;
    await pass(15 * MINUTE);
    expect([id, second].map((one) => store.broughtSince(one, 0).length)).toEqual([2, 1]);
    expect(searcher.view(id).last).toBeGreaterThan(first);
    expect(searcher.view(second).last).toBe(first);
    other.stop();
  });

  test('cannot be started anew by deleting a connection and adding it again', async () => {
    const { arr, connections, id, orders, pass, scanner, searcher, store } = await stage('radarr', movies(200).data, { settings: { perDay: 5 } });
    await pass(55 * MINUTE);
    expect(orders()).toHaveLength(5);
    const again = async (kind: Kind, old: string) => {
      connections.remove(old);
      searcher.forget(old);
      scanner.forget(old);
      const added = await connections.create({ name: 'Test', kind, url: arr.url, key: arr.key });
      store.setActive(added.id, true);
      return added.id;
    };
    const second = await again('radarr', id);
    expect(searcher.view(second)).toMatchObject({ used: { hour: 5, day: 5 }, last: null });
    for (let i = 0; i < 20 * 60; i += 10) {
      await pass(10 * MINUTE);
      await scanner.scanDue();
      await searcher.step(second);
    }
    expect(orders()).toHaveLength(5);
    // The other app has a budget of its own.
    expect(searcher.view(await again('sonarr', second)).used).toEqual({ hour: 0, day: 0 });
  });
});

describe('the waiting times', () => {
  test('can be started anew, and then a week is enough again', async () => {
    const { id, orders, pass, store } = await stage('radarr', movies(1).data);
    await pass(8 * DAY, HOUR);
    expect(orders()).toHaveLength(2);
    // After the second time, it would be two weeks.
    await pass(8 * DAY, HOUR);
    expect(orders()).toHaveLength(2);
    store.resetAttempts(id);
    await pass(HOUR);
    expect(orders()).toHaveLength(3);
  });

  test('started anew do not mean that something is searched at once, even if the app has not noted its search', async () => {
    const { arr, id, orders, pass, store } = await stage('radarr', movies(1).data);
    arr.indexers = 0;
    await pass(HOUR);
    expect(orders()).toHaveLength(1);
    store.resetAttempts(id);
    await pass(6 * DAY, HOUR);
    expect(orders()).toHaveLength(1);
    await pass(2 * DAY, HOUR);
    expect(orders()).toHaveLength(2);
  });
});

describe('a connection', () => {
  test('that is deleted takes everything with it, also a search that is about to start', async () => {
    const { arr, connections, dir, id, orders, scanner, searcher, store } = await stage('radarr', movies(3).data);
    await searcher.step(id);
    expect(store.searches(id)).toHaveLength(1);
    const { promise, resolve } = Promise.withResolvers<void>();
    arr.gate = promise;
    const step = searcher.step(id);
    connections.remove(id);
    searcher.forget(id);
    scanner.forget(id);
    resolve();
    await step;
    expect(orders()).toHaveLength(1);
    expect([store.searches(id), store.attempts(id).size, store.isActive(id), store.files(id).size]).toEqual([[], 0, false, 0]);
    expect(await Bun.file(`${dir}/worker.db`).text()).not.toContain('Film');
  });

  test('that is deleted leaves nothing of a long history in the file, not even between its tables', async () => {
    const first = await stage('radarr', movies(1).data);
    first.end();
    const db = new Database(join(first.dir, 'worker.db'));
    const note = db.query(
      `INSERT INTO searches (connection, at, scope, item, title, episodes, reason, outcome)
       VALUES (?, ?, 'movie', 1, ?, '[]', 'missing', 'done')`,
    );
    // Written one by one and of different lengths, as over many months. Only waiting for the disk is left out.
    db.run('PRAGMA synchronous = OFF');
    for (let i = 0; i < 1000; i++) note.run(first.id, first.clock.now - 90 * DAY + i, `Film ${'x'.repeat((i * 37) % 90)}`);
    db.close();
    const { connections, dir, id } = await first.restart();
    connections.remove(id);
    expect(await Bun.file(join(dir, 'worker.db')).text()).not.toContain('Film');
  });

  test('is deleted even if there is no space to write the file anew', async () => {
    const { connections, dir, id, searcher, store } = await stage('radarr', movies(1).data);
    await searcher.step(id);
    const content = () => Bun.file(`${dir}/worker.db`).text();
    expect(await content()).toContain('Film');
    const { run } = Database.prototype;
    Database.prototype.run = function (this: Database, ...given: Parameters<typeof run>) {
      if (given[0] === 'VACUUM') throw new Error('database or disk is full');
      return run.apply(this, given);
    } as typeof run;
    try {
      connections.remove(id);
    } finally {
      Database.prototype.run = run;
    }
    expect([connections.list(), store.searches(id)]).toEqual([[], []]);
    // Even so, what it leaves behind is overwritten and not only marked as free.
    expect(await content()).not.toContain('Film');
  });

  test('that moves to another address goes back to the dry run, but its limits still count', async () => {
    const { arr, connections, id, orders, scanner, searcher, store } = await stage('radarr', movies(3).data);
    arr.takes = DAY;
    arr.queue = [{ movieId: 99, downloadId: 'a' }];
    await searcher.step(id);
    const other = startFakeArr('radarr', { data: arr.data });
    await connections.update({ id, name: 'Test', url: other.url, key: other.key });
    searcher.forget(id);
    scanner.forget(id);
    // What was known about the old app says nothing about the new one.
    expect([store.attempts(id).size, store.queued(id).size, store.files(id).size]).toEqual([0, 0, 0]);
    await scanner.scan(id);
    expect(searcher.view(id)).toMatchObject({ active: false, state: 'off', used: { hour: 1, day: 1 } });
    expect(store.searches(id)).toMatchObject([{ outcome: 'unknown' }]);
    await searcher.step(id);
    expect([orders().length, other.commands.length]).toEqual([1, 0]);
    other.stop();
  });

  test('that only gets another name or key goes on as before', async () => {
    const { arr, connections, id, store } = await stage('radarr', movies(3).data);
    await connections.update({ id, name: 'Neuer Name', url: arr.url });
    await connections.update({ id, name: 'Neuer Name', url: arr.url, key: arr.key });
    expect(store.isActive(id)).toBe(true);
  });

  test('to an app that is connected already is refused, also under another address', async () => {
    const { arr, connections, id } = await stage('radarr', movies(1).data);
    const again = (kind: Kind, url: string, key: string) => connections.create({ name: 'Zweimal', kind, url, key });
    const other = arr.url.replace('127.0.0.1', 'localhost');
    await expect(again('radarr', arr.url, arr.key)).rejects.toMatchObject({ code: 'already_connected' });
    await expect(again('radarr', other, arr.key)).rejects.toMatchObject({ code: 'same_key' });
    await again('sonarr', other, arr.key);
    const { id: second } = await again('radarr', other, 'a'.repeat(31) + '1');
    await expect(connections.update({ id: second, name: 'Zweimal', url: other, key: arr.key })).rejects.toMatchObject({ code: 'same_key' });
    // The own key can always be typed in again.
    await connections.update({ id, name: 'Test', url: arr.url, key: arr.key });
  });
});
