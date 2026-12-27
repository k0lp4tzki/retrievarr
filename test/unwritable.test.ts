/** Parts of the program that cannot do their work any more. The emergency stop has to get through all the same. */
import { Database } from 'bun:sqlite';
import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { Refused } from '../src/shared/protocol.ts';
import { WebStore } from '../src/web/store.ts';
import { WorkerClient, WorkerGone } from '../src/web/worker-client.ts';
import type { Handlers } from '../src/worker/handlers.ts';
import { serveCommands } from '../src/worker/server.ts';
import { system } from '../src/shared/guard.ts';
import { Browser, PASSWORD, signedIn, tempDir, type App } from './app.ts';
import { DAY, MINUTE, movies } from './stage.ts';

const ends: (() => void)[] = [];
/** The program takes over the clock when it starts, so this has to be there before. */
const realNow = Date.now;
let later = 0;
Date.now = () => realNow() + later;
afterEach(() => {
  later = 0;
  ends.splice(0).forEach((end) => end());
});
afterAll(() => void (Date.now = realNow));

/** From now on, nothing can be written into these tables, as with a full disk. Reading still works. */
function fill(file: string, tables: readonly string[]): () => void {
  const change = (sql: (table: string, action: string) => string) => {
    const db = new Database(file);
    db.run('PRAGMA busy_timeout = 3000');
    for (const table of tables) for (const action of ['INSERT', 'UPDATE', 'DELETE']) db.run(sql(table, action));
    db.close();
  };
  change((table, action) => `CREATE TRIGGER full_${table}_${action} BEFORE ${action} ON ${table} BEGIN SELECT RAISE(ABORT, 'disk is full'); END`);
  return () => change((table, action) => `DROP TRIGGER full_${table}_${action}`);
}
const WEB = ['account', 'setup', 'sessions', 'events'];
const WORKER = ['lanes', 'emergencyStop', 'settings', 'searches', 'attempts'];

describe('while nothing can be stored', () => {
  /** Searching is switched on, and the last look at the session was a while ago. So it would be noted again. */
  async function searching(): Promise<{ app: App; arr: FakeArr; browser: Awaited<ReturnType<typeof signedIn>>['browser']; id: string }> {
    const arr = startFakeArr('radarr', { data: movies(3).data });
    const { app, browser } = await signedIn({ every: 20 });
    ends.push(() => app.stop(), () => arr.stop());
    const { id } = (await browser.post('/api/connections.create', { name: 'Filme', kind: 'radarr', url: arr.url, key: arr.key })).json;
    await browser.settled();
    expect((await browser.confirmed('search.on', { connection: id, withoutRecycleBin: false }, PASSWORD)).status).toBe(200);
    for (let i = 0; i < 300 && arr.commands.length === 0; i++) await Bun.sleep(10);
    await Bun.sleep(50);
    later = 2 * MINUTE;
    return { app, arr, browser, id };
  }

  test('the emergency stop gets through, and stays', async () => {
    const { app, browser } = await searching();
    const release = [fill(join(app.dir, 'web', 'web.db'), WEB), fill(join(app.dir, 'worker', 'worker.db'), WORKER)];
    const { status, json } = await browser.post('/api/search.stop');
    expect([status, json]).toEqual([200, { changed: true }]);
    expect((await browser.post('/api/overview')).json).toMatchObject({ stopped: true, stopStored: false });
    release.forEach((end) => end());
    await Bun.sleep(100);
    expect((await browser.post('/api/overview')).json).toMatchObject({ stopped: true, stopStored: true });
    // The event is missing in the list, but the log has it.
    expect(await browser.events()).not.toHaveProperty('search_stopped');
    const lines = app.lines.join('\n');
    expect(lines).toMatch(/web search_stopped address="127\.0\.0\.1"/);
    expect(lines).toMatch(/web event_not_stored event="search_stopped" error=".*disk is full/);
  });

  test('whatever else fails says why, instead of blaming the part that searches', async () => {
    const { app, browser, id } = await searching();
    const release = fill(join(app.dir, 'worker', 'worker.db'), WORKER);
    const { status, json } = await browser.post('/api/search.off', { connection: id });
    expect([status, json]).toEqual([409, { error: 'not_stored' }]);
    release();
    expect((await browser.post('/api/search.off', { connection: id })).status).toBe(200);
  });

  test('a session that is over does not count, even if it cannot be deleted', async () => {
    const { app, browser } = await signedIn();
    ends.push(() => app.stop());
    fill(join(app.dir, 'web', 'web.db'), WEB);
    later = 8 * DAY;
    expect((await browser.post('/api/session')).status).toBe(401);
  });

  test('neither signing out nor a new password looks as if it had worked, or works by half', async () => {
    const { app, browser } = await signedIn();
    const other = new Browser(app);
    await other.login();
    ends.push(() => app.stop());
    const next = 'ein neuer langer Satz 43';
    for (const tables of [WEB, ['sessions']]) {
      const release = fill(join(app.dir, 'web', 'web.db'), tables);
      for (const { status, json } of [await browser.post('/api/logout'), await browser.post('/api/logout-all'), await browser.changePassword(PASSWORD, next)]) {
        expect([status, json]).toEqual([409, { error: 'not_stored' }]);
      }
      release();
      // Everything is as before.
      for (const one of [browser, other]) expect((await one.post('/api/session')).status).toBe(200);
    }
    expect((await browser.changePassword(PASSWORD, next)).status).toBe(200);
    expect([(await browser.post('/api/session')).status, (await other.post('/api/session')).status]).toEqual([200, 401]);
  });

  test('whoever is using the page stays signed in, but not for longer than a week', async () => {
    const { app, browser } = await signedIn();
    ends.push(() => app.stop());
    fill(join(app.dir, 'web', 'web.db'), WEB);
    for (let hours = 20; hours < 7 * 24; hours += 20) {
      later = hours * 60 * MINUTE;
      expect((await browser.post('/api/session')).status).toBe(200);
    }
    later = 7 * DAY + MINUTE;
    expect((await browser.post('/api/session')).status).toBe(401);
  });

  test('another program that has locked the data holds up one request a minute, not each of them', async () => {
    const { app, browser } = await signedIn();
    const other = new Database(join(app.dir, 'web', 'web.db'));
    ends.push(() => other.close(), () => app.stop());
    other.run('BEGIN IMMEDIATE');
    later = 2 * MINUTE;
    await browser.post('/api/session');
    const start = performance.now();
    for (let i = 0; i < 5; i++) expect((await browser.post('/api/session')).status).toBe(200);
    expect(performance.now() - start).toBeLessThan(1000);
    other.run('ROLLBACK');
  });

  test('a forgotten password is not reset by half', () => {
    const dir = tempDir();
    const store = new WebStore(dir);
    ends.push(() => store.close());
    store.setSetupCodeHash('old');
    store.createAccount({ name: 'x', password: 'y' }, 'old');
    // Only the entry in the event list fails. Without it, logins from before the reset would still count.
    fill(join(dir, 'web.db'), ['events']);
    expect(() => store.resetAccount('new')).toThrow('disk is full');
    expect(store.account()).toEqual({ name: 'x', password: 'y' });
    expect(() => store.addEvent('logout', null)).not.toThrow();
  });
});

describe('the way to the part that searches', () => {
  const handlers = { 'search.stop': () => ({ changed: true }), 'search.resume': () => { throw new Refused('not_checked'); } } as unknown as Handlers;
  const until = async (done: () => boolean) => {
    for (let i = 0; i < 300 && !done(); i++) await Bun.sleep(10);
    expect(done()).toBe(true);
  };

  test('is opened again after someone has tidied up the folder for temporary files', async () => {
    for (const what of ['the file', 'the whole folder']) {
      const folder = join(tempDir(), 'run');
      const socket = join(folder, 'w.sock');
      const log: string[] = [];
      // The folder is made by the start, not by the worker.
      mkdirSync(folder);
      const server = serveCommands(socket, handlers, (event) => void log.push(event), 20);
      ends.push(() => server.stop());
      expect(await new WorkerClient(socket).run('search.stop', {})).toEqual({ changed: true });
      await Bun.sleep(100);
      // Nobody has touched it, so nothing has happened either.
      expect(log).toEqual([]);
      rmSync(what === 'the file' ? socket : folder, { recursive: true, force: true });
      await until(() => log.includes('socket_renewed'));
      expect(existsSync(socket)).toBe(true);
      // A new connection, as by a page that is opened only now.
      const answer = await fetch('http://worker/', { unix: socket, method: 'POST', body: JSON.stringify({ command: 'search.stop', input: {} }), keepalive: false });
      expect([what, await answer.json()]).toEqual([what, { changed: true }]);
      await Bun.sleep(100);
      expect(log).toEqual(['socket_renewed']);
    }
  });

  test('is never taken through a folder of someone else, who could read along there', async () => {
    const real = { ...system };
    const folder = join(tempDir(), 'run');
    const socket = join(folder, 'w.sock');
    const log: string[] = [];
    mkdirSync(folder);
    const server = serveCommands(socket, handlers, (event) => void log.push(event), 20);
    ends.push(() => server.stop(), () => void Object.assign(system, real));
    const client = new WorkerClient(socket);
    expect(await client.run('search.stop', {})).toEqual({ changed: true });
    // Someone has tidied up, and another user was faster than the worker to make the folder again.
    Object.assign(system, { me: () => 1000, rights: () => ({ mode: 0o40777, uid: 1001 }), owner: () => 1001 });
    await expect(client.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    // Or they have only made a link, to a folder that belongs to the right user.
    Object.assign(system, { rights: () => ({ mode: 0o40700, uid: 1000 }) });
    await expect(client.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    rmSync(socket, { force: true });
    await until(() => log.includes('socket_lost'));
    expect(existsSync(socket)).toBe(false);
    expect(log).not.toContain('socket_renewed');
    // It is the folder of the right user, but others may put something into it.
    Object.assign(system, { rights: () => ({ mode: 0o40770, uid: 1000 }), owner: () => 1000 });
    await expect(client.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    await Bun.sleep(100);
    expect(existsSync(socket)).toBe(false);
    Object.assign(system, { rights: () => ({ mode: 0o40750, uid: 1000 }) });
    await until(() => log.includes('socket_renewed'));
    expect(await client.run('search.stop', {})).toEqual({ changed: true });
  });

  test('is mentioned in the log when it is gone and when it is back, but not with every request', async () => {
    const socket = join(tempDir(), 'w.sock');
    const log: string[] = [];
    const client = new WorkerClient(socket, (event) => void log.push(event));
    for (let i = 0; i < 3; i++) await expect(client.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    expect(log).toEqual(['worker_gone']);
    const server = serveCommands(socket, handlers, () => {});
    ends.push(() => server.stop());
    // A refusal is an answer as well.
    await expect(client.run('search.resume', {})).rejects.toBeInstanceOf(Refused);
    await client.run('search.stop', {});
    expect(log).toEqual(['worker_gone', 'worker_back']);
  });
});
