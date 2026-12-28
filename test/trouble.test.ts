/** Searching while something goes wrong: crashes, lost answers, wrong clocks and full disks. */
import { afterEach, describe, expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { startFakeArr, type Seen } from '../dev/fake-arr.ts';
import { DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { startSearch } from '../src/worker/arr.ts';
import { identify } from '../src/worker/library.ts';
import type { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { tempDir } from './app.ts';
import { cleanUp, DAY, HOUR, MINUTE, movies, stage } from './stage.ts';

afterEach(cleanUp);

/** From this call on, nothing works any more, as if the program had ended right there. */
const dyingAfter = (calls: { left: number }) => (store: WorkerStore) =>
  new Proxy(store, {
    get(target, name) {
      const value = Reflect.get(target, name, target);
      if (typeof value !== 'function') return value;
      return (...given: unknown[]) => {
        if (calls.left-- <= 0) throw new Error('the program has ended');
        return Reflect.apply(value, target, given);
      };
    },
  });

test('wherever the program ends, no search is ever sent twice', async () => {
  const outcomes = new Set<string>();
  let deaths = 0;
  for (let alive = 1; ; alive++) {
    const calls = { left: Number.POSITIVE_INFINITY };
    const first = await stage('radarr', movies(1).data, { meddle: dyingAfter(calls) });
    calls.left = alive;
    // Starts the search and sees how it ends.
    for (let i = 0; i < 2; i++) await first.searcher.step(first.id).catch(() => {});
    const { left } = calls;
    calls.left = Number.POSITIVE_INFINITY;
    if (left > 0) break;
    deaths++;
    const { id, orders, pass, store } = await first.restart({ meddle: (same) => same });
    await pass(30 * MINUTE);
    expect(orders()).toHaveLength(1);
    await pass(6 * DAY, 6 * HOUR);
    expect(orders()).toHaveLength(1);
    const [search, ...more] = store.searches(id);
    expect(more).toEqual([]);
    outcomes.add(search?.outcome ?? '');
    cleanUp();
  }
  // So many places at which it can end. Whoever adds one gets it tested as well.
  expect(deaths).toBeGreaterThan(20);
  expect([...outcomes].sort()).toEqual(['done', 'unknown']);
});

test('the emergency stop holds, whatever the program is just waiting for', async () => {
  const usual = await stage('radarr', movies(1).data);
  const before = usual.arr.seen.length;
  await usual.searcher.step(usual.id);
  const requests = usual.arr.seen.slice(before).map(({ method, path }) => `${method} ${path}`);
  expect(requests.length).toBeGreaterThan(5);
  expect(requests.at(-1)).toBe('POST /api/v3/command');
  for (const [index, request] of requests.entries()) {
    const { arr, id, orders, pass, searcher, store } = await stage('radarr', movies(1).data);
    const hangs = Promise.withResolvers<void>();
    const arrived = Promise.withResolvers<void>();
    let count = 0;
    arr.onRequest = () => {
      if (count++ !== index) return;
      arrived.resolve();
      return hangs.promise;
    };
    const step = searcher.step(id);
    await arrived.promise;
    searcher.emergencyStop();
    await step;
    hangs.resolve();
    const sent = request.startsWith('POST') ? 1 : 0;
    await pass(DAY, 10 * MINUTE);
    expect([request, orders().length]).toEqual([request, sent]);
    // What the app was just being asked for may have started. Nobody claims to know.
    expect(store.searches(id).map(({ outcome }) => outcome)).toEqual(sent ? ['unknown'] : []);
    searcher.resume();
    await pass(5 * DAY, 30 * MINUTE);
    expect(orders()).toHaveLength(1);
  }
});

describe('whatever an app answers to a search', () => {
  const json = (body: unknown, status = 201) => () => Response.json(body, { status });
  const text = (body: string, status: number, headers = {}) => () => new Response(body, { status, headers });
  const cut = () => new Response(new ReadableStream({ start: (controller) => controller.error(new Error('cut')) }), { status: 201 });
  /** Taken for certain, turned down for certain, or nobody knows. */
  const answers: [string, () => Response, 'done' | 'refused' | 'unknown'][] = [
    ['200 instead of 201', json({ id: 1000 }, 200), 'done'],
    ['nothing at all', text('', 201), 'unknown'],
    ['a page', text('<html>login</html>', 200), 'unknown'],
    ['half of it', cut, 'unknown'],
    ['a number as a text', json({ id: '1000' }), 'unknown'],
    ['a negative number', json({ id: -1 }), 'unknown'],
    ['a huge number', json({ id: 1e300 }), 'unknown'],
    ['a list', json([{ id: 1000 }]), 'unknown'],
    ['somewhere else', text('', 302, { Location: '/login' }), 'refused'],
    ...[400, 401, 403, 404, 409, 415, 503].map((status) => [`${status}`, json({ message: 'no' }, status), 'refused'] as [string, () => Response, 'refused']),
    // The app may have taken it before it broke down, and a server in between only knows that it got no answer.
    ...[500, 502, 504].map((status) => [`${status}`, json({ message: 'no' }, status), 'unknown'] as [string, () => Response, 'unknown']),
  ];
  for (const [what, answer, outcome] of answers) {
    test(`${what}: ${outcome}`, async () => {
      const { arr, id, orders, pass, searcher, store } = await stage('radarr', movies(1).data);
      arr.answersOrder = () => {
        if (outcome === 'refused') arr.commands.pop();
        return answer();
      };
      await searcher.step(id);
      await searcher.step(id);
      expect(store.searches(id)).toMatchObject([{ outcome }]);
      // It counts for the limits in any case. Only what was turned down does not have to wait for a week.
      expect(searcher.view(id).used).toEqual({ hour: 1, day: 1 });
      expect(store.attempts(id).size).toBe(outcome === 'refused' ? 0 : 1);
      // The calendar only shows what the app has at least begun.
      expect(store.broughtSince(id, 0)).toHaveLength(outcome === 'refused' ? 0 : 1);
      if (outcome !== 'done') expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: outcome === 'refused' ? 'refused' : 'no_answer' } });
      arr.answersOrder = null;
      await pass(6 * DAY, 30 * MINUTE);
      expect(orders()).toHaveLength(outcome === 'refused' ? 2 : 1);
    });
  }

  test('the order goes out only once, also if a connection that was in use before ends without any answer', async () => {
    // Some programs quietly send a request again in that case.
    const arrived: string[] = [];
    const status = JSON.stringify({ appName: 'Radarr', version: '9.9.9' });
    const server = Bun.listen({
      hostname: '127.0.0.1',
      port: 0,
      socket: {
        data: (socket, chunk) => {
          const [method = ''] = chunk.toString().split(' ', 1);
          arrived.push(method);
          if (method === 'GET') socket.write(`HTTP/1.1 200 OK\r\nContent-Length: ${status.length}\r\n\r\n${status}`);
          else socket.end();
        },
      },
    });
    const target = { kind: 'radarr', url: `http://127.0.0.1:${server.port}`, key: 'k'.repeat(32) } as const;
    await identify(target);
    await expect(startSearch(target, { scope: 'movie', id: 1 }, () => {})).rejects.toMatchObject({ code: 'unreachable' });
    await Bun.sleep(200);
    server.stop(true);
    expect(arrived.filter((method) => method === 'POST')).toHaveLength(1);
  });

  test('one that was turned down waits as long as before', async () => {
    const { data, ids } = movies(1);
    const { arr, clock, id, orders, scanner, searcher, store } = await stage('radarr', data);
    const attempt = () => store.attempts(id).get(ids[0] ?? 0);
    await searcher.step(id);
    await searcher.step(id);
    clock.now += 8 * DAY;
    await scanner.scan(id);
    const before = attempt();
    expect(before).toMatchObject({ count: 1 });
    arr.refuses = 503;
    await searcher.step(id);
    expect(orders()).toHaveLength(2);
    expect(attempt()).toEqual(before);
  });

  test('if its answer got lost, the next one waits until the app is done', async () => {
    const { arr, id, orders, pass, searcher, store } = await stage('radarr', movies(2).data);
    arr.losesAnswer = true;
    arr.takes = 40 * MINUTE;
    await pass(30 * MINUTE);
    expect(orders()).toHaveLength(1);
    expect(store.searches(id)).toMatchObject([{ outcome: 'unknown', command: null }]);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'busy' } });
    await pass(30 * MINUTE);
    expect(orders()).toHaveLength(2);
    expect(orders()[0]).not.toEqual(orders()[1]);
  });
});

describe('a clock', () => {
  /** When the app got its orders, on a clock that nobody can set. */
  const timed = async (count: number, settings = {}) => {
    const made = await stage('radarr', movies(count).data, { settings });
    const times: number[] = [];
    const { clock } = made;
    made.arr.onRequest = ({ method }: Seen) => void (method === 'POST' && times.push(clock.now - clock.jumped));
    /** The most orders within any hour or any day. */
    const most = (span: number) => Math.max(...times.map((from) => times.filter((at) => at >= from && at < from + span).length));
    return { ...made, times, most };
  };

  test('that jumps to and fro gives no more searches than the limits allow', async () => {
    const { jump, most, pass, times } = await timed(200, { perHour: 6, perDay: 40 });
    for (const hours of [2, -2, 30, -30, 24 * 400, -24 * 400, -24 * 3, 24 * 3, 0.5, -0.5]) {
      await pass(3 * HOUR);
      jump(hours * HOUR);
    }
    await pass(12 * HOUR);
    expect(times.length).toBeGreaterThan(40);
    expect(most(HOUR)).toBeLessThanOrEqual(6);
    expect(most(DAY)).toBeLessThanOrEqual(40);
  });

  test('that is set back does not end the searches for long, not even with a restart', async () => {
    for (const back of [2 * HOUR, 3 * DAY, 300 * DAY]) {
      const { clock, jump, pass, restart, times } = await timed(30);
      await pass(2 * HOUR, 5 * MINUTE);
      const before = times.length;
      jump(-back);
      const later = await restart();
      await later.pass(25 * HOUR, 5 * MINUTE);
      expect(times.length).toBeGreaterThan(before);
      // Those that were searched before wait for their week, and not until their date has come again.
      await later.pass(11 * DAY, HOUR);
      expect(times.length).toBeGreaterThanOrEqual(30 + before);
      for (const search of later.searcher.plan(later.id).waiting) expect(search.due).toBeLessThanOrEqual(clock.now + 14 * DAY);
      cleanUp();
    }
  });

  test('that is wrong after every start still counts what was searched before', async () => {
    // As with a small computer without a battery: each time it believes that it is the same evening.
    const { jump, pass, restart, times } = await timed(200, { perHour: 20, perDay: 30 });
    await pass(3 * HOUR);
    expect(times).toHaveLength(30);
    let made = await restart();
    for (let start = 0; start < 5; start++) {
      jump(-3 * HOUR);
      made = await made.restart();
      await made.pass(3 * HOUR);
    }
    expect(times).toHaveLength(30);
  });

  test('that is far behind after a start still counts what was searched before', async () => {
    const { jump, pass, restart, times } = await timed(200, { perHour: 20, perDay: 30 });
    await pass(3 * HOUR);
    expect(times).toHaveLength(30);
    // From when on this was noticed, they count like any others. So it goes on a day later.
    jump(-300 * DAY);
    const later = await restart();
    await later.pass(23 * HOUR, 10 * MINUTE);
    expect(times).toHaveLength(30);
    await later.pass(2 * HOUR, 10 * MINUTE);
    expect(times.length).toBeGreaterThan(30);
  });

  test('that is years ahead for an hour does not make the program forget what it has done', async () => {
    // One was searched, one was seen in the queue. The app remembers neither of them, or only with a wrong date.
    const { data, ids: [searched = 0, , loaded = 0] } = movies(3);
    const { arr, clock, id, jump, orders, pass, store } = await stage('radarr', data, { settings: { perHour: 1 } });
    arr.queue = [{ movieId: loaded, downloadId: 'x', status: 'downloading', sizeleft: 5 }];
    await pass(30 * MINUTE);
    expect(orders()).toEqual([{ name: 'MoviesSearch', movieIds: [searched] }]);
    expect(store.queued(id).has(loaded)).toBeTrue();
    arr.queue = [];
    jump(500 * DAY);
    await pass(MINUTE);
    // Whatever goes out now trims what is remembered.
    clock.now += HOUR;
    await pass(MINUTE);
    expect(orders().length).toBeGreaterThan(1);
    jump(-500 * DAY);
    expect(store.queued(id).has(loaded)).toBeTrue();
    expect(store.attempts(id).has(searched)).toBeTrue();
  });

  test('that was wrong for years and is set right again does not keep anything back', async () => {
    const { data } = movies(3);
    const first = await stage('radarr', data);
    first.jump(4000 * DAY);
    await first.pass(DAY, 10 * MINUTE);
    expect(first.orders()).toHaveLength(3);
    first.jump(-4000 * DAY);
    const { orders, pass } = await first.restart();
    await pass(8 * DAY, 30 * MINUTE);
    expect(orders()).toHaveLength(6);
  });

  test('that was wrong once and is set back again later changes nothing about waiting times and limits', async () => {
    const { arr, jump, pass, restart, times } = await timed(100, { perHour: 20, perDay: 10 });
    await pass(HOUR);
    expect(times).toHaveLength(10);
    // Wrong for a while, right again, and then a little behind.
    for (const by of [-30 * DAY, 30 * DAY, -3 * HOUR]) {
      jump(by);
      await pass(10 * MINUTE);
    }
    const later = await restart();
    await later.pass(3 * HOUR);
    expect(times).toHaveLength(10);
    await later.pass(5 * DAY, 10 * MINUTE);
    const items = arr.commands.flatMap((command) => command.items);
    expect(new Set(items).size).toBe(items.length);
  });

  test('that is set back twice does not keep anything back', async () => {
    const { jump, orders, pass } = await stage('radarr', movies(1).data);
    await pass(HOUR);
    jump(-100 * DAY);
    await pass(5 * MINUTE);
    jump(-100 * DAY);
    await pass(9 * DAY, 20 * MINUTE);
    expect(orders()).toHaveLength(2);
  });

  test('that stands still for a night counts as a night', async () => {
    const { clock, pass, scanner, id } = await stage('radarr', movies(1).data);
    const read = scanner.view(id).checkedAt ?? 0;
    // The computer slept. When it wakes up, the library is read soon and not after six more hours.
    clock.now += 9 * HOUR;
    await pass(MINUTE);
    expect(scanner.view(id).checkedAt).toBeGreaterThan(read + 9 * HOUR);
  });
});

describe('data on disk', () => {
  const open = (dir: string) => new Database(join(dir, 'worker.db'));

  test('from version 0.1 goes on working, and nothing is searched because of that', async () => {
    const dir = tempDir();
    const { data } = movies(3);
    const arr = startFakeArr('radarr', { data });
    // As it was created by the first version, with settings that did not have a queue or a disk yet.
    const old = open(dir);
    old.run(`CREATE TABLE connections (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('radarr', 'sonarr')),
      url TEXT NOT NULL, sealedKey TEXT NOT NULL) STRICT`);
    old.run('CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL) STRICT');
    const sealedKey = new Vault('x'.repeat(40)).seal(arr.key, `c-1|radarr|${arr.url}`);
    old.query('INSERT INTO connections VALUES (?, ?, ?, ?, ?)').run('c-1', 'Alt', 'radarr', arr.url, sealedKey);
    const { maxQueue, minFree, ...before } = { ...DEFAULT_SETTINGS, perHour: 7 };
    old.query('INSERT INTO settings VALUES (1, ?)').run(JSON.stringify(before));
    old.close();

    const { id, orders, pass, searcher, store } = await stage('radarr', data, { dir, arr });
    expect(store.settings()).toEqual({ ...before, maxQueue, minFree });
    await pass(DAY, 10 * MINUTE);
    expect([id, orders().length, searcher.view(id).state, searcher.plan(id).due.length]).toEqual(['c-1', 0, 'off', 3]);
    store.setActive(id, true);
    await pass(HOUR);
    expect(orders()).toHaveLength(3);
  });

  test('that nobody understands any more searches nothing, until someone saves the settings again', async () => {
    const first = await stage('radarr', movies(3).data);
    first.end();
    const more = JSON.stringify({ ...DEFAULT_SETTINGS, future: 1 });
    const tooMany = JSON.stringify({ ...DEFAULT_SETTINGS, perHour: 500 });
    for (const json of ['', '{', '[]', '{}', 'null', '{"perHour":5}', tooMany, more]) {
      const db = open(first.dir);
      db.query('INSERT INTO settings VALUES (1, $json) ON CONFLICT DO UPDATE SET json = $json').run({ $json: json });
      db.close();
      const { end, id, orders, pass, searcher } = await first.restart();
      await pass(HOUR);
      expect([json, orders().length, searcher.view(id).state]).toEqual([json, 0, 'idle']);
      end();
    }
    const { orders, pass, searcher, store } = await first.restart();
    store.saveSettings(DEFAULT_SETTINGS);
    searcher.wake();
    await pass(HOUR);
    expect(orders()).toHaveLength(3);
  });
});

test('what an app calls queued cannot fill the disk either', async () => {
  const { clock, id, store } = await stage('radarr', movies(0).data);
  const numbers = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
  store.sawQueued(id, numbers(1, 150_000), clock.now - MINUTE);
  store.sawQueued(id, numbers(1_000_000, 150_000), clock.now);
  const queued = store.queued(id);
  expect([queued.size, queued.has(1_000_000), queued.has(1_149_999)]).toEqual([200_000, true, true]);
});

test('what is kept on disk does not grow without end', async () => {
  const { data, ids: [searched = 0] } = movies(2);
  const first = await stage('radarr', data);
  first.end();
  const db = new Database(join(first.dir, 'worker.db'));
  const { now } = first.clock;
  const search = db.query(
    `INSERT INTO searches (connection, at, scope, item, title, episodes, reason, outcome)
     VALUES (?, ?, 'movie', 1, 'Alt', '[]', 'missing', 'done')`,
  );
  const attempt = db.query(
    `INSERT INTO attempts (connection, item, at, count, cause)
     WITH RECURSIVE number (n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM number WHERE n < 200004)
     SELECT ?, 1000000 + n, ? + n, 4, 'x' FROM number`,
  );
  db.transaction(() => {
    for (let i = 0; i < 10_005; i++) search.run(first.id, now - 500 * DAY + i);
    attempt.run(first.id, now - 500 * DAY);
  })();
  db.close();
  const { id, searcher, store } = await first.restart();
  await searcher.step(id);
  expect(store.searchCount(id).total).toBe(10_000);
  expect(store.searches(id, { limit: 1 })).toMatchObject([{ title: 'Film 0 (2020)' }]);
  // The newest ones stay, and among them the one that was just searched.
  const attempts = store.attempts(id);
  expect([attempts.size, attempts.has(searched), attempts.has(1_000_005), attempts.has(1_000_006)]).toEqual([200_000, true, false, true]);
});

test('the program goes on if its data cannot be read for a moment', async () => {
  const { connections, log, orders, scanner, searcher, settled } = await stage('radarr', movies(1).data);
  const { setInterval } = globalThis;
  const turns: (() => unknown)[] = [];
  globalThis.setInterval = ((turn: () => unknown) => void turns.push(turn)) as unknown as typeof setInterval;
  try {
    scanner.start();
    searcher.start();
  } finally {
    globalThis.setInterval = setInterval;
  }
  const { list } = connections;
  connections.list = () => {
    throw new Error('database is locked');
  };
  // An error that nobody catches in a timer would end the whole program.
  await Promise.all(turns.map((turn) => turn()));
  connections.list = list;
  expect(turns).toHaveLength(2);
  expect(orders()).toEqual([]);
  expect(log.join()).toContain('scan_crashed {"error":"Error: database is locked"}');
  expect(log.join()).toContain('search_crashed {"error":"Error: database is locked"}');
  for (const turn of turns) turn();
  await settled();
  expect(orders()).toHaveLength(1);
});

describe('a disk that is full', () => {
  test('ends the searches before they are sent, and the app is not to blame', async () => {
    const { id, log, orders, pass, searcher, store } = await stage('radarr', movies(1).data);
    const { begin } = store;
    store.begin = () => {
      throw new Error('database or disk is full');
    };
    await pass(HOUR);
    expect(orders()).toEqual([]);
    expect(searcher.view(id)).toMatchObject({ state: 'paused', pause: { code: 'own_error', error: null } });
    expect(log.join()).toContain('disk is full');
    store.begin = begin;
    await pass(11 * MINUTE);
    expect(orders()).toHaveLength(1);
  });
});
