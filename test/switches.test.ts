/** Switching the searches on and off through the whole program, from the browser to the stand-in apps. */
import { afterEach, describe, expect, test } from 'bun:test';
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { addMovie, emptyData, type Data } from '../dev/sample.ts';
import { DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { PASSWORD, signedIn, type App, type AppOptions } from './app.ts';

const apps: (App | FakeArr)[] = [];
afterEach(() => apps.splice(0).forEach((app) => app.stop()));

function movies(count: number, recycleBin = '/trash'): Data {
  const data = emptyData();
  data.mediaManagement.recycleBin = recycleBin;
  for (let i = 0; i < count; i++) addMovie(data, `Film ${i}`, { file: null, lastSearch: null });
  return data;
}

/** The program with one connected Radarr. It would search at once if someone let it. */
async function connected(data = movies(3), options: AppOptions = {}) {
  const arr = startFakeArr('radarr', { data });
  const { app, browser } = await signedIn({ every: 20, ...options });
  apps.push(app, arr);
  const { id } = (await browser.post('/api/connections.create', { name: 'Filme', kind: 'radarr', url: arr.url, key: arr.key })).json;
  await browser.settled();
  const orders = () => arr.seen.filter(({ method }) => method === 'POST').length;
  const wait = async (done: () => boolean | Promise<boolean>) => {
    for (let i = 0; i < 300; i++) if (await done()) return;
      else await Bun.sleep(10);
    throw new Error('it did not happen');
  };
  const search = async () => (await browser.post('/api/overview')).json.connections[0].search;
  const on = (password = PASSWORD, withoutRecycleBin = false) => browser.confirmed('search.on', { connection: id, withoutRecycleBin }, password);
  return { app, arr, browser, id, on, orders, search, wait };
}

test('nothing is searched until someone switches it on, with the password', async () => {
  const { browser, id, on, orders, search, wait } = await connected();
  await Bun.sleep(300);
  expect(orders()).toBe(0);
  expect(await search()).toMatchObject({ active: false, state: 'off' });
  // Without the password, or with a wrong one, it stays like that.
  const input = { connection: id, withoutRecycleBin: false };
  for (const body of [input, { input }, { ...input, password: PASSWORD }, { password: PASSWORD, input: { ...input, more: 1 } }]) {
    expect((await browser.post('/api/search.on', body)).status).toBe(400);
  }
  expect(await on('falsch falsch falsch')).toMatchObject({ status: 403, json: { error: 'wrong_credentials' } });
  await Bun.sleep(100);
  expect([orders(), (await search()).active]).toEqual([0, false]);

  expect(await on()).toMatchObject({ status: 200, json: { name: 'Filme' } });
  await wait(async () => (await search()).last !== null && (await search()).now === null);
  // One, and then the limits say when the next one may follow.
  await Bun.sleep(200);
  expect(orders()).toBe(1);
  const shown = await search();
  expect(shown).toMatchObject({ active: true, state: 'waiting', used: { hour: 1, day: 1 } });
  // On Linux, the clock that nobody can change counts whole seconds. So the date may be up to one second late.
  expect(shown.next - Date.now()).toBeWithin(11 * 60_000, 12 * 60_000 + 1000);
  const { rows, total } = (await browser.post('/api/history', { connection: id, page: 1 })).json;
  expect([total, rows[0]]).toMatchObject([1, { scope: 'movie', reason: 'missing', outcome: 'done', grabbed: 0 }]);
  expect((await browser.post('/api/history', { connection: id, grabbed: true, page: 1 })).json).toMatchObject({ total: 0, rows: [] });
  expect(await browser.events()).toMatchObject({ search_on: 1, password_failed: 1 });

  expect((await browser.post('/api/search.off', { connection: id })).status).toBe(200);
  expect(await search()).toMatchObject({ active: false, state: 'off' });
});

test('whoever has no recycle bin has to say that this is fine', async () => {
  const { on, orders, wait } = await connected(movies(1, ''));
  expect(await on()).toMatchObject({ status: 409, json: { error: 'no_recycle_bin' } });
  await Bun.sleep(100);
  expect(orders()).toBe(0);
  expect((await on(PASSWORD, true)).status).toBe(200);
  await wait(() => orders() === 1);
});

test('what was never read cannot be switched on', async () => {
  const { app, arr, browser, on } = await connected();
  arr.behaviour = 'broken';
  app.stop();
  const again = await signedInAgain(app);
  apps.push(again.app);
  await again.browser.settled();
  expect((await again.browser.confirmed('search.on', { connection: (await again.browser.post('/api/connections.list')).json.connections[0].id, withoutRecycleBin: true })).json).toEqual({
    error: 'not_checked',
  });
  expect(browser.token).not.toBe(null);
  expect(on).toBeFunction();
});

/** The same data in a new program, as after a restart of the server. */
async function signedInAgain(app: App) {
  const { App: Program, Browser } = await import('./app.ts');
  const next = new Program({ dir: app.dir, every: 20 });
  const browser = new Browser(next);
  await browser.login();
  return { app: next, browser };
}

describe('the emergency stop', () => {
  test('works for all apps with one click, survives a restart and needs the password to end', async () => {
    const { app, arr, browser, id, on, orders, wait } = await connected();
    expect((await browser.post('/api/search.stop')).json).toEqual({ changed: true });
    expect((await browser.post('/api/search.stop')).json).toEqual({ changed: false });
    // Also what is switched on afterwards stands still.
    expect((await on()).status).toBe(200);
    await Bun.sleep(200);
    app.stop();

    const again = await signedInAgain(app);
    apps.push(again.app);
    await again.browser.settled();
    await Bun.sleep(200);
    expect((await again.browser.post('/api/overview')).json).toMatchObject({ stopped: true, stopStored: true, connections: [{ search: { active: true, state: 'off' } }] });
    expect((await again.browser.post('/api/search.resume', {})).status).toBe(400);
    expect((await again.browser.confirmed('search.resume', {}, 'falsch falsch falsch')).status).toBe(403);
    await Bun.sleep(100);
    expect(orders()).toBe(0);
    expect((await again.browser.confirmed('search.resume', {})).json).toEqual({ changed: true });
    await wait(() => orders() === 1);
    expect(await again.browser.events()).toMatchObject({ search_stopped: 1, search_resumed: 1, search_on: 1 });
    expect([arr.commands.length, id]).toEqual([1, expect.any(String)]);
  });

  test('also works for someone who has used up the attempts for the password', async () => {
    const { browser, id, on, orders, wait } = await connected();
    for (let i = 0; i < 5; i++) expect((await on('falsch falsch falsch')).status).toBe(403);
    const locked = await on();
    expect([locked.status, locked.json.error, Number(locked.headers.get('retry-after')) > 60]).toEqual([429, 'too_many_attempts', true]);
    // The same attempts for everything that asks for the password.
    expect((await browser.confirmed('search.resume', {})).status).toBe(429);
    expect((await browser.confirmed('files.accept', { connection: id, lost: 1 })).status).toBe(429);
    expect((await browser.changePassword(PASSWORD, 'ein neuer langer Satz 43')).status).toBe(429);
    expect((await browser.post('/api/search.stop')).json).toEqual({ changed: true });
    expect((await browser.post('/api/search.off', { connection: id })).status).toBe(200);
    // A new login has its own attempts.
    await browser.login();
    expect((await on()).status).toBe(200);
    expect((await browser.confirmed('search.resume', {})).status).toBe(200);
    await wait(() => orders() === 1);
  });
});

test('behind a new address, nothing is searched until someone switches it on again', async () => {
  const { arr, browser, id, on, orders, search, wait } = await connected();
  await on();
  await wait(() => orders() === 1);
  const other = startFakeArr('radarr', { data: arr.data });
  apps.push(other);
  const change = (changes: object) => browser.post('/api/connections.update', { id, name: 'Filme', url: arr.url, ...changes });
  expect((await change({ name: 'Kino' })).json).toEqual({ id, switchedOff: false });
  expect((await change({ url: other.url, key: other.key })).json).toEqual({ id, switchedOff: true });
  await browser.settled();
  await Bun.sleep(100);
  expect([other.commands.length, (await search()).active]).toEqual([0, false]);
  expect(await browser.events()).toMatchObject({ search_on: 1, search_off: 1, connection_changed: 2 });
});

test('waiting times can be started anew, and vanished files can be accepted', async () => {
  const data = movies(0);
  for (let i = 0; i < 25; i++) addMovie(data, `Film ${i}`);
  const { browser, id, on, orders, search, wait } = await connected(data);
  await on();
  // The disk is gone, and Radarr calls everything on it missing.
  data.movieFiles = [];
  for (const movie of data.movies) movie.hasFile = false;
  await browser.post('/api/scan.start');
  await wait(async () => (await search()).pause?.code === 'files_lost');
  expect([(await search()).lost, orders()]).toEqual([25, 0]);
  expect((await browser.post('/api/files.accept', { connection: id, lost: 25 })).status).toBe(400);
  // Someone who has seen a smaller number has not agreed to this.
  const refused = await browser.confirmed('files.accept', { connection: id, lost: 24 });
  expect([refused.status, refused.json, (await search()).lost]).toEqual([409, { error: 'more_lost' }, 25]);
  expect((await browser.confirmed('files.accept', { connection: id, lost: 25 })).json).toEqual({ name: 'Filme' });
  await wait(() => orders() === 1);
  expect((await search()).lost).toBe(0);
  expect((await browser.post('/api/waits.reset', { connection: id })).json).toEqual({ name: 'Filme' });
  expect(await browser.events()).toMatchObject({ files_accepted: 1, waits_reset: 1 });
});

test('the limits hold, however often someone presses what makes the searches look again', async () => {
  const { browser, id, on, orders, wait } = await connected(movies(30));
  await on();
  await wait(() => orders() === 1);
  for (let i = 0; i < 15; i++) {
    await Promise.all([
      browser.post('/api/scan.start'),
      browser.post('/api/waits.reset', { connection: id }),
      browser.post('/api/settings.set', { ...DEFAULT_SETTINGS, maxQueue: 20 + i }),
    ]);
  }
  await Bun.sleep(200);
  expect(orders()).toBe(1);
});
