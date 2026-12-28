/** The way of a user through the whole program, from the browser to a stand-in for Radarr. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { addMovie, demoData, emptyData } from '../dev/sample.ts';
import { DEFAULT_SETTINGS, VERSION } from '../src/shared/protocol.ts';
import { App, Browser, NAME, PASSWORD, signedIn } from './app.ts';

let app: App;
let browser: Browser;
let radarr: FakeArr;
let sonarr: FakeArr;
let ids: { radarr: string; sonarr: string };

beforeAll(async () => {
  [radarr, sonarr] = [startFakeArr('radarr', { data: demoData() }), startFakeArr('sonarr', { data: demoData() })];
  ({ app, browser } = await signedIn());
  const connect = async ({ kind, url, key }: FakeArr) =>
    (await browser.post('/api/connections.create', { name: `Mein ${kind}`, kind, url, key })).json.id;
  ids = { radarr: await connect(radarr), sonarr: await connect(sonarr) };
  await browser.settled();
});
afterAll(() => {
  app.stop();
  radarr.stop();
  sonarr.stop();
});

const command = async (name: string, input: unknown = {}) => {
  const reply = await browser.post(`/api/${name}`, input);
  expect(`${name} ${reply.status} ${reply.json?.error ?? ''}`).toBe(`${name} 200 `);
  return reply.json;
};

test('the overview adds up', async () => {
  const { connections } = await command('overview');
  expect(connections).toHaveLength(2);
  for (const { totals, plan, scan, appVersion } of connections) {
    const open = totals.reasons.violates + totals.reasons.missing + totals.reasons.quality + totals.reasons.score;
    expect(totals.settled + totals.locked + totals.upcoming + open).toBe(totals.monitored);
    for (const count of Object.values(totals.reasons)) expect(count).toBeGreaterThan(0);
    expect(plan.due).toBeGreaterThan(0);
    expect(plan.waiting).toBeGreaterThan(0);
    expect(plan.due + plan.waiting).toBeLessThanOrEqual(open - totals.fresh);
    expect(plan.days).toBe(Math.ceil(plan.due / 50));
    expect(plan.nextDue).toBeGreaterThan(Date.now());
    expect(plan.nextDue).toBeLessThan(Date.now() + 7 * 86_400_000);
    expect(scan).toMatchObject({ state: 'done', error: null });
    expect(appVersion).toBe('9.9.9');
  }
  // One movie in a profile without upgrades, one in a quality that the profile does not allow.
  expect(connections.map((c: any) => c.totals.locked)).toEqual([2, 0]);
});

test('the overview counts the hints, and has a calendar for whoever says where the days begin', async () => {
  const { hints } = await command('hints');
  const plain = (await command('overview')).connections;
  expect(hints.length).toBeGreaterThan(0);
  expect(plain.map((c: any) => c.hints)).toEqual(plain.map((c: any) => hints.filter((hint: any) => hint.connection === c.connection.id).length));
  expect(plain.map((c: any) => c.calendar)).toEqual([null, null]);
  const midnight = new Date().setHours(0, 0, 0, 0);
  const days = [-2, -1, 0, 1, 2, 3].map((day) => midnight + day * 86_400_000);
  for (const { calendar, plan } of (await command('overview', { days })).connections) {
    expect(calendar.days).toHaveLength(5);
    expect(calendar.days.map((day: any) => day.planned)).toEqual([0, 0, expect.any(Number), Math.min(50, plan.due - calendar.days[2].planned), expect.any(Number)]);
    expect(calendar.days.reduce((sum: number, day: any) => sum + day.planned, 0) + calendar.later).toBe(plan.due + plan.waiting);
  }
  for (const wrong of [Array(42).fill(midnight), [Number.NaN], ['1'], [1.5], {}, null]) {
    expect((await browser.post('/api/overview', { days: wrong })).status).toBe(400);
  }
});

test('findings can be filtered, searched and paged through without gaps', async () => {
  const connection = ids.sonarr;
  const { totals } = (await command('overview')).connections.find((c: any) => c.connection.id === connection);
  const pages = [];
  for (let page = 1; ; page++) {
    const { rows, total } = await command('findings', { connection, reason: 'missing', page });
    expect(total).toBe(totals.reasons.missing);
    if (rows.length === 0) break;
    pages.push(...rows);
  }
  expect(pages).toHaveLength(totals.reasons.missing);
  expect(new Set(pages.map((row) => `${row.title} ${row.season} ${row.episode}`)).size).toBe(pages.length);
  expect(pages.every((row) => row.reason === 'missing' && row.score === null)).toBe(true);

  const found = await command('findings', { connection, search: 'ARCHIVIST', page: 1 });
  expect(found.total).toBeGreaterThan(0);
  expect(found.rows.every((row: any) => row.title === 'The Archivist')).toBe(true);
  expect((await command('findings', { connection, search: '%', page: 1 })).total).toBe(0);
});

test('the plan follows the settings', async () => {
  const connection = ids.radarr;
  const before = await command('plan', { connection, page: 1 });
  expect(before.rows[0]).toMatchObject({ position: 1, day: 1, scope: 'movie' });
  expect(before.rows).toHaveLength(50);
  const settings = { ...DEFAULT_SETTINGS, perDay: 10, weights: { violates: 1, missing: 0, quality: 0, score: 0 } };
  await command('settings.set', settings);
  expect((await command('settings.get')).settings).toEqual(settings);
  const after = await command('plan', { connection, page: 1 });
  expect(after.total).toBeLessThan(before.total);
  expect(after.rows.every((row: any) => row.reason === 'violates')).toBe(true);
  expect(after.rows[10].day).toBe(2);
  expect((await browser.post('/api/settings.set', { ...settings, perHour: 500 })).json).toEqual({
    error: 'invalid_input',
    field: 'perHour',
  });
  expect((await command('settings.get')).settings).toEqual(settings);
  await command('settings.set', DEFAULT_SETTINGS);
  // Saving without a change is no event.
  await command('settings.set', DEFAULT_SETTINGS);
  const { events } = await command('events');
  expect(events.filter((e: any) => e.event === 'settings_changed')).toHaveLength(2);
});

test('all pages of a list have the same mark, until the list itself is another one', async () => {
  const marks = () =>
    Promise.all(
      Object.values(ids).flatMap((connection) =>
        ['findings', 'plan'].map(async (list) => {
          const [first, second] = [await command(list, { connection, page: 1 }), await command(list, { connection, page: 2 })];
          expect(second.mark).toBe(first.mark);
          return first.mark;
        }),
      ),
    );
  const before = await marks();
  expect(await marks()).toEqual(before);
  // Only the plan depends on the settings.
  await command('settings.set', { ...DEFAULT_SETTINGS, perDay: 10 });
  expect((await marks()).map((mark, index) => mark === before[index])).toEqual([true, false, true, false]);
  await command('settings.set', DEFAULT_SETTINGS);
  expect(await marks()).toEqual(before);
  // Checking again and finding the same is no reason to start a list from the beginning.
  const check = async () => {
    await command('scan.start');
    await browser.settled();
    return marks();
  };
  expect(await check()).toEqual(before);
  const { movies } = radarr.data;
  const [planned] = (await command('plan', { connection: ids.radarr, page: 1 })).rows;
  radarr.data.movies = movies.filter(({ title }) => !planned.title.startsWith(title));
  expect((await check()).map((mark, index) => mark === before[index])).toEqual([false, false, true, true]);
  radarr.data.movies = movies;
  expect(await check()).toEqual(before);
});

test('a hostile title arrives as plain text and does not break anything', async () => {
  const { rows } = await command('findings', { connection: ids.radarr, search: '<img', page: 1 });
  expect(rows).toHaveLength(1);
  expect(rows[0].title).toContain('<script>');
});

test('hints name what blocks upgrades', async () => {
  const { hints } = await command('hints');
  const codes = hints.filter((hint: any) => hint.connection === ids.radarr).map((hint: any) => hint.code);
  expect(codes).toEqual(['upgrades_off', 'quality_not_allowed', 'propers_first', 'language_mismatch', 'no_recycle_bin']);
});

describe('connections', () => {
  test('are not created twice, and unknown ones are reported', async () => {
    const again = { name: 'x', kind: 'radarr', url: `${radarr.url}/`, key: radarr.key };
    expect((await browser.post('/api/connections.create', again)).json).toEqual({ error: 'already_connected' });
    for (const [name, input] of [
      ['findings', { connection: 'c-unknown', page: 1 }],
      ['plan', { connection: 'c-unknown', page: 1 }],
      ['history', { connection: 'c-unknown', page: 1 }],
      ['search.on', { password: PASSWORD, input: { connection: 'c-unknown', withoutRecycleBin: true } }],
      ['search.off', { connection: 'c-unknown' }],
      ['waits.reset', { connection: 'c-unknown' }],
      ['files.accept', { password: PASSWORD, input: { connection: 'c-unknown', lost: 1 } }],
      ['connections.delete', { id: 'c-unknown' }],
      ['connections.update', { id: 'c-unknown', name: 'x', url: radarr.url }],
    ] as const) {
      expect((await browser.post(`/api/${name}`, input)).json).toEqual({ error: 'not_found' });
    }
  });

  test('disappear completely when deleted, even in the middle of a check', async () => {
    const data = emptyData();
    addMovie(data, 'Vergänglich', { file: null });
    const third = startFakeArr('radarr', { data });
    const { id } = await command('connections.create', { name: 'Dritte', kind: 'radarr', url: third.url, key: third.key });
    await browser.settled();
    third.behaviour = 'silent';
    await command('scan.start');
    expect(await command('connections.delete', { id })).toEqual({ name: 'Dritte' });
    const { connections } = await command('overview');
    expect(connections.map((c: any) => c.connection.name)).toEqual(['Mein radarr', 'Mein sonarr']);
    expect((await browser.post('/api/findings', { connection: id, page: 1 })).json).toEqual({ error: 'not_found' });
    third.stop();
  });

  test('keep the last good result when an app is offline', async () => {
    radarr.behaviour = 'broken';
    await command('scan.start');
    const connection = (await browser.settled()).find((c) => c.connection.id === ids.radarr);
    expect(connection?.scan).toMatchObject({ state: 'failed', error: 'unexpected_answer' });
    expect(connection?.scan.checkedAt).not.toBeNull();
    expect(connection?.totals?.monitored).toBeGreaterThan(200);
    radarr.behaviour = 'normal';
  });
});

test('the event list shows who did what, without secrets', async () => {
  await new Browser(app).login('falsch falsch falsch', 'meinpasswort-im-falschen-feld');
  const { events } = await command('events');
  const names = events.map((event: any) => event.event);
  for (const name of ['setup_done', 'login_ok', 'login_failed', 'connection_created', 'connection_deleted', 'settings_changed']) {
    expect(names).toContain(name);
  }
  expect(events.find((event: any) => event.event === 'connection_deleted')).toMatchObject({ detail: 'Dritte', address: '127.0.0.1' });
  // People sometimes type the password into the name field. It must not end up here.
  expect(JSON.stringify(events)).not.toContain('falschen-feld');
});

test('without the worker, the page still answers and says so', async () => {
  const { app: alone, browser: visitor } = await signedIn();
  alone.stopWorker();
  const reply = await visitor.post('/api/overview');
  expect(reply.status).toBe(503);
  expect(reply.json).toEqual({ error: 'worker_gone' });
  expect((await visitor.post('/api/session')).json).toEqual({ name: NAME, version: VERSION });
  alone.stop();
});
