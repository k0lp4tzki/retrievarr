/** Nothing that was accepted once may make the program unusable later. */
import { heapStats } from 'bun:jsc';
import { describe, expect, test } from 'bun:test';
import { startFakeArr } from '../dev/fake-arr.ts';
import { addMovie, emptyData } from '../dev/sample.ts';
import { COMMANDS, DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { Invalid } from '../src/shared/schema.ts';
import { LONG } from '../src/worker/arr.ts';
import { Connections } from '../src/worker/connections.ts';
import { createHandlers, nameToSort } from '../src/worker/handlers.ts';
import { classify, loadLibrary, type Entry, type Library } from '../src/worker/library.ts';
import { buildPlan, dueAgain } from '../src/worker/plan.ts';
import { Searcher } from '../src/worker/searcher.ts';
import { execute } from '../src/worker/server.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { tempDir } from './app.ts';

const key = 'k'.repeat(32);
const otherKey = 'o'.repeat(32);
const open = () => {
  const store = new WorkerStore(tempDir());
  return { store, connections: new Connections(store, new Vault('x'.repeat(40)), async () => {}) };
};
/** The commands of the worker, with libraries that are given instead of read. */
const commands = ({ store, connections }: ReturnType<typeof open>, library: (id: string) => Library, log = (_event: string) => {}) => {
  const view = () => ({ state: 'done', error: null, checkedAt: 1 }) as const;
  const scanner = { library, view, scan: async () => {}, scanAll: () => {}, forget: () => {}, replace: () => false };
  return createHandlers({ store, connections, log, scanner, searcher: new Searcher({ store, connections, scanner, log }) });
};

test('every name and address that the input accepts also fits into the answers', async () => {
  const { store, connections } = open();
  const names = ['a', 'ü'.repeat(40), '😀'.repeat(40), '👩‍🚀'.repeat(13), 'e\u0301'.repeat(20), ' x ', '<b>'];
  const hosts = ['a.de', `${'\u3347'.repeat(8)}.de`, `${'ü'.repeat(30)}.de`, '[::1]', '10.0.0.1:65535', `x/${'y'.repeat(180)}`];
  let accepted = 0;
  for (const name of names) {
    for (const host of hosts) {
      const input = { name, kind: 'radarr', url: `http://${host}`, key };
      let id: string;
      try {
        ({ id } = await connections.create(COMMANDS['connections.create'].input(input, 'input')));
      } catch (error) {
        // An invisible joiner between two emojis is a control character, and some names grow too long.
        expect(String(error)).toMatch(/invalid value: input\.name|bad_address/);
        continue;
      }
      accepted++;
      const list = COMMANDS['connections.list'].output({ connections: connections.list() }, 'output');
      expect(list.connections).toHaveLength(1);
      expect(COMMANDS['connections.delete'].output(connections.remove(id), 'output')).toEqual({ name });
    }
  }
  expect(accepted).toBeGreaterThan(25);
  store.close();
});

test('an answer that does not fit is a mistake in here: the log names the field, never the value', async () => {
  const handlers = { 'connections.delete': () => ({ name: 'secret\nvalue' }) } as unknown as Parameters<typeof execute>[0];
  const failed = await execute(handlers, { command: 'connections.delete', input: { id: 'c-1' } }, true).catch((error) => error);
  expect(failed).not.toBeInstanceOf(Invalid);
  expect(String(failed)).toContain('connections.delete.name');
  expect(String(failed)).not.toContain('secret');
});

test('a library that cannot be evaluated hides neither the others nor itself', async () => {
  const parts = open();
  const { store, connections } = parts;
  const [bad, good] = [await connections.create({ name: 'A', kind: 'radarr', url: 'http://a', key }), await connections.create({ name: 'B', kind: 'radarr', url: 'http://b', key: otherKey })];
  const library: Library = {
    kind: 'radarr',
    version: '1',
    analysis: false,
    recycleBin: true,
    prefersPropers: false,
    profiles: new Map(),
    entries: [],
    loading: new Set(),
    unread: [],
  };
  const broken = { ...library, get entries(): never { throw new RangeError('too much'); } };
  const lines: string[] = [];
  const handlers = commands(parts, (id) => (id === bad.id ? broken : library), (event) => void lines.push(event));
  const { connections: shown } = COMMANDS.overview.output(await handlers.overview({}), 'output');
  expect(shown).toMatchObject([
    { connection: { id: bad.id }, scan: { state: 'failed', error: 'unexpected_answer' }, totals: null },
    { connection: { id: good.id }, scan: { state: 'done' }, totals: { monitored: 0 } },
  ]);
  expect((await handlers.hints({})).hints).toMatchObject([{ connection: good.id, code: 'analysis_off' }]);
  expect(lines).toEqual(['evaluation_crashed', 'evaluation_crashed']);
  await handlers['connections.delete']({ id: bad.id });
  expect(connections.list()).toHaveLength(1);
  store.close();
});

const used = () => (Bun.gc(true), heapStats().heapSize);

test('a date at the very end of all dates takes nothing away, neither from this app nor from the others', async () => {
  const parts = open();
  const data = emptyData();
  addMovie(data, 'Film', { file: { belowCutoff: true }, lastSearch: null });
  for (const movie of data.movies) Object.assign(movie, { releaseDate: '+275760-09-10T00:00:00.000Z', digitalRelease: '+275760-09-10T00:00:00.000Z' });
  const arr = startFakeArr('radarr', { data });
  await parts.connections.create({ name: 'x', kind: 'radarr', url: arr.url, key: arr.key });
  const read = await loadLibrary(arr);
  const answer = await execute(commands(parts, () => read), { command: 'overview', input: {} }, true);
  expect(answer).toMatchObject({ connections: [{ totals: { monitored: 1 }, plan: { due: 1, dueAgain: null } }] });
  arr.stop();
  parts.store.close();
});

test('what an app sends too much of does not stay in memory', async () => {
  const data = emptyData();
  // Each part would keep about 40 MB: titles that are cut off, and languages and tracks that nobody needs.
  for (let i = 0; i < 40; i++) addMovie(data, `${i} ${'x'.repeat(900_000)}`, { file: null });
  const tracks = Array.from({ length: 250 }, (_, i) => String.fromCharCode(98, 97 + (i % 26), 97 + Math.floor(i / 26))).join('/');
  const languages = Array.from({ length: 100 }, (_, i) => `Sprache ${i} ${'ü'.repeat(40)}`);
  for (let i = 0; i < 1600; i++) addMovie(data, 'Film', { file: { languages, audio: tracks } });
  const arr = startFakeArr('radarr', { data });
  const before = used();
  const library = await loadLibrary(arr);
  // The stand-in for Radarr runs in here as well and needs a moment to let go of what it has sent.
  for (let i = 0; i < 100 && used() - before > 10e6; i++) await Bun.sleep(20);
  expect(used() - before).toBeLessThan(10e6);
  expect(library.entries).toHaveLength(1640);
  arr.stop();
});

describe('a Sonarr that keeps the lists of four series open', () => {
  /** Sends the same episode again and again, but never the end of a list. */
  function unending(perSeries: number, episode: object) {
    const [profile] = emptyData().profiles;
    const encode = (text: string) => new TextEncoder().encode(text);
    const part = encode(`${JSON.stringify(episode)},`.repeat(100));
    const list = () => {
      let left = perSeries;
      return new ReadableStream({
        start: (controller) => controller.enqueue(encode('[')),
        pull(controller) {
          if (left <= 0) return new Promise(() => {});
          left -= 100;
          controller.enqueue(part.slice());
        },
      });
    };
    const answers: Record<string, () => Response> = {
      'system/status': () => Response.json({ appName: 'Sonarr', version: '9.9.9' }),
      qualityprofile: () => Response.json([profile]),
      'config/mediamanagement': () => Response.json({ enableMediaInfo: true }),
      series: () => Response.json([1, 2, 3, 4].map((id) => ({ id, title: 'S', monitored: true, qualityProfileId: profile?.id }))),
      episode: () => new Response(list()),
      'queue/details': () => Response.json([]),
    };
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      idleTimeout: 0,
      fetch: (request) => answers[new URL(request.url).pathname.replace('/api/v3/', '')]?.() ?? new Response(null, { status: 404 }),
    });
    const end = new AbortController();
    const target = { kind: 'sonarr', url: `http://127.0.0.1:${server.port}`, key, ended: AbortSignal.any([end.signal, AbortSignal.timeout(50_000)]) } as const;
    return { target, stop: () => (end.abort(), void server.stop(true)) };
  }
  const episode = { id: 1, seasonNumber: 1, episodeNumber: 1, monitored: true, hasFile: false };

  test('does not fill the memory with what nobody needs', async () => {
    // Kept as sent, they would take about 40 MB.
    const languages = Array.from({ length: 100 }, (_, i) => ({ name: `Sprache ${i} ${'x'.repeat(40)}` }));
    const episodeFile = { id: 1, customFormatScore: 0, qualityCutoffNotMet: false, quality: { quality: { id: 3, name: 'x' } }, languages };
    const sonarr = unending(1000, { ...episode, hasFile: true, episodeFile });
    const before = used();
    // Sent is not read yet: on a busy computer, nothing would be in the memory at that moment, and nothing would be tested.
    let read = 0;
    const { parse } = JSON;
    JSON.parse = (text: string) => {
      if (text.includes('Sprache')) read++;
      return parse(text);
    };
    let isRunning = true;
    const check = loadLibrary(sonarr.target)
      .catch((error) => error.code)
      .finally(() => void (isRunning = false));
    try {
      for (const end = performance.now() + 30_000; read < 4000 && performance.now() < end; ) await Bun.sleep(20);
      expect(read).toBe(4000);
    } finally {
      JSON.parse = parse;
    }
    for (let i = 0; i < 20 && used() - before > 10e6; i++) await Bun.sleep(20);
    expect(used() - before).toBeLessThan(10e6);
    // A check that has ended lets go of everything, whatever it had kept.
    expect(isRunning).toBe(true);
    sonarr.stop();
    expect(await check).toBe('timeout');
  });

  test('is stopped by one limit for all of them', async () => {
    const sonarr = unending(50_100, episode);
    await expect(loadLibrary(sonarr.target)).rejects.toMatchObject({ code: 'too_large' });
    sonarr.stop();
  });
});

test('a movie list of one answer has room for the largest collections', () => {
  // A movie takes up to 8,000 bytes there, and some people have more than 25,000.
  expect(LONG.bytes).toBeGreaterThan(8000 * 40_000);
});

const profile = { id: 1, name: 'P', upgrades: true, allowed: new Set<number>(), cutoff: 'x', minScore: 0, targetScore: 100, rules: 'r' };
const library = (kind: Library['kind'], changes: (i: number) => Partial<Entry>, length = 200_000): Library => ({
  kind,
  version: '1',
  analysis: true,
  recycleBin: true,
  prefersPropers: false,
  profiles: new Map(),
  loading: new Set(),
  unread: [],
  entries: Array.from({ length }, (_, i) => {
    const entry = { id: i, title: `Titel ${(i * 7919) % length}`, series: 1, season: 1, episode: i, episodeTitle: null, bundled: true, packed: true, profile, available: true, released: null, lastSearch: 1e12 - i, folder: null, file: null, ...changes(i) };
    return { ...entry, reason: classify(entry) };
  }),
});

describe('the largest library that is accepted', () => {
  test('gets a plan in an acceptable time, even if everything is in one season', () => {
    for (const [data, searches] of [
      [library('radarr', () => ({})), 200_000],
      [library('sonarr', () => ({})), 1],
      [library('sonarr', (i) => ({ season: i >> 1 })), 100_000],
      [library('sonarr', (i) => ({ season: i })), 200_000],
    ] as const) {
      const started = performance.now();
      expect(buildPlan(data, DEFAULT_SETTINGS, Date.now()).due).toHaveLength(searches);
      // About a second here. Plenty of room, because a small computer runs other tests at the same time.
      expect(performance.now() - started).toBeLessThan(20_000);
    }
  });

  test('does not hold up the worker with new episodes that change the plan again and again', () => {
    const now = Date.now();
    const turn = (season: number) => now + 60_000 + season * 1000;
    // Three of each season were searched just now, and the fourth one stops being new, one season after the other.
    const data = library('sonarr', (i) => ({ season: i >> 2, lastSearch: i % 4 === 3 ? null : now, released: i % 4 === 3 ? turn(i >> 2) - DEFAULT_SETTINGS.freshDays * 86_400_000 : 0 }));
    const started = performance.now();
    // Too early is harmless: then the page looks once more.
    expect(dueAgain(data, DEFAULT_SETTINGS, now, {}, buildPlan(data, DEFAULT_SETTINGS, now))).toBe(turn(1));
    expect(performance.now() - started).toBeLessThan(40_000);
  });

  test('may have titles that take very long to compare as in a dictionary', async () => {
    // Accents in the wrong order. Every such comparison would sort them again.
    const title = (i: number) => '\u0301'.repeat(95 + (i % 5)) + '\u0316'.repeat(95 + (Math.floor(i / 5) % 5));
    const count = 3000;
    const slow = library('radarr', (i) => ({ title: title(i), lastSearch: null }), count);
    const parts = open();
    const { id } = await parts.connections.create({ name: 'x', kind: 'radarr', url: 'http://a', key });
    const handlers = commands(parts, () => slow);
    // The time that this process computes. Other programs can hold it up, but they do not count.
    const effort = async (work: () => unknown) => {
      const before = process.cpuUsage();
      await work();
      const { user, system } = process.cpuUsage(before);
      return user + system;
    };
    // Measured on the spot, because a fixed limit lets the mistake pass on a fast computer.
    const dictionary = await effort(() => Array.from({ length: count }, (_, i) => title(i)).sort((a, b) => a.localeCompare(b, 'en')));
    for (const command of [() => handlers.overview({}), () => handlers.findings({ connection: id, page: 1 })]) {
      expect(await effort(command)).toBeLessThan(dictionary / 4);
    }
    parts.store.close();
  });
});

test('the plan is another one as soon as one more episode joins a season, even with the same number of searches', async () => {
  // This happens without a check, when an episode stops being too new.
  const parts = open();
  const { id } = await parts.connections.create({ name: 'x', kind: 'sonarr', url: 'http://a', key });
  let episodes = 5;
  const handlers = commands(parts, () => library('sonarr', () => ({}), episodes));
  const ask = async () => {
    const { mark, total } = await handlers.plan({ connection: id, page: 1 });
    expect(total).toBe(1);
    return mark;
  };
  const before = await ask();
  expect(await ask()).toBe(before);
  episodes = 6;
  expect(await ask()).not.toBe(before);
  parts.store.close();
});

test('no title grows while it is made ready for sorting', () => {
  // Written out, the first one would have eighteen characters.
  for (const title of ['\ufdfa', '각', '\u1f82', '\u{1d160}', 'ﬃ', 'Ａ']) {
    expect(nameToSort(title.repeat(500)).length).toBeLessThanOrEqual(180);
  }
});

test('open items are in the order of a dictionary, and seasons stay together', async () => {
  const parts = open();
  const { id } = await parts.connections.create({ name: 'x', kind: 'sonarr', url: 'http://a', key });
  const long = 'L'.repeat(80);
  const titles = ['zebra', 'Ähre', 'ahorn', 'Shōgun', 'Shogun', `${long}b`, `${long}a`, 'Äpfel'];
  const entries = [2, 1].flatMap((episode) =>
    titles.map((title, series) => ({ id: episode * 100 + series, title, series, season: 1, episode, episodeTitle: null, bundled: true, packed: true, profile, available: true, released: null, lastSearch: null, folder: null, file: null, reason: 'missing' as const })),
  );
  const handlers = commands(parts, () => ({ kind: 'sonarr', version: '1', analysis: true, recycleBin: true, prefersPropers: false, profiles: new Map(), loading: new Set(), unread: [], entries }));
  const { rows } = await handlers.findings({ connection: id, page: 1 });
  const expected = ['ahorn', 'Ähre', 'Äpfel', `${long}a`, `${long}b`, 'Shogun', 'Shōgun', 'zebra'];
  expect(rows.map(({ title, episode }) => `${title} ${episode}`)).toEqual(expected.flatMap((title) => [`${title} 1`, `${title} 2`]));
  parts.store.close();
});
