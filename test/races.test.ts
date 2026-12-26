/** Requests and password checks take a moment. What changes in between must count. */
import { describe, expect, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import { startFakeArr } from '../dev/fake-arr.ts';
import { Auth } from '../src/web/auth.ts';
import { WebStore } from '../src/web/store.ts';
import { Connections } from '../src/worker/connections.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { Browser, NAME, PASSWORD, raw, signedIn, tempDir } from './app.ts';

test('a request that is still arriving does not outlive "sign out everywhere"', async () => {
  const { app, browser } = await signedIn();
  const other = new Browser(app);
  await other.login();
  const before = (await browser.post('/api/settings.get')).json.settings;
  const body = JSON.stringify({ ...before, perDay: before.perDay + 1 });
  const reply = await raw(
    app.port,
    `POST /api/settings.set HTTP/1.1\r\nHost: ${app.host}\r\nOrigin: ${app.origin}\r\nContent-Type: application/json\r\n` +
      `Cookie: ${other.cookie}\r\nX-Retrievarr-Token: ${other.token}\r\nContent-Length: ${body.length}\r\n` +
      `Connection: close\r\n\r\n${body.slice(0, 5)}`,
    async () => {
      await Bun.sleep(100);
      expect((await browser.post('/api/logout-all')).status).toBe(200);
      return body.slice(5);
    },
  );
  expect(reply.status).toBe(401);
  await browser.login();
  expect((await browser.post('/api/settings.get')).json.settings).toEqual(before);
  app.stop();
});

describe('while a password is still being checked', () => {
  /** A check takes a moment. In between, someone else can change the account. */
  async function account() {
    const store = new WebStore(tempDir());
    const auth = new Auth(store);
    await auth.setup({ code: auth.newSetupCode(), name: NAME, password: PASSWORD }, '10.0.0.1');
    return { store, auth };
  }

  test('a login does not outlive the old password', async () => {
    const { store, auth } = await account();
    const late = auth.login({ name: NAME, password: PASSWORD }, '10.0.0.2');
    store.setPassword('something else', store.account()?.password ?? '', { cookieHash: 'a', tokenHash: 'b', createdAt: 0, seenAt: 0 });
    expect(await late).toEqual({ failed: 'wrong' });
    store.close();
  });

  test('a login or a password change does not outlive a reset on the server', async () => {
    const { store, auth } = await account();
    const session = { cookieHash: 'a', tokenHash: 'b', createdAt: 0, seenAt: 0 };
    const late = [
      auth.login({ name: NAME, password: PASSWORD }, '10.0.0.2'),
      auth.changePassword(session, { current: PASSWORD, next: 'ein anderer langer Satz' }, '10.0.0.3'),
    ];
    auth.newSetupCode(true);
    expect(await Promise.all(late)).toEqual([{ failed: 'wrong' }, { failed: 'wrong' }]);
    expect(auth.needsSetup()).toBe(true);
    store.close();
  });

  test('two password changes at once cannot both succeed', async () => {
    const { store, auth } = await account();
    const session = { cookieHash: 'a', tokenHash: 'b', createdAt: 0, seenAt: 0 };
    const change = (next: string) => auth.changePassword(session, { current: PASSWORD, next }, '10.0.0.2');
    const [first, second] = await Promise.all([change('der erste lange Satz'), change('der zweite lange Satz')]);
    expect(first).toHaveProperty('token');
    expect(second).toEqual({ failed: 'wrong' });
    store.close();
  });

  test('an outdated setup code creates no account', async () => {
    const store = new WebStore(tempDir());
    const auth = new Auth(store);
    const late = auth.setup({ code: auth.newSetupCode(), name: NAME, password: PASSWORD }, '10.0.0.1');
    auth.newSetupCode();
    expect(await late).toEqual({ failed: 'wrong' });
    expect(auth.needsSetup()).toBe(true);
    store.close();
  });
});

describe('while an app has not answered yet', () => {
  test('a deleted connection does not come back', async () => {
    const { app, browser } = await signedIn();
    const arr = startFakeArr('radarr');
    const connection = { name: 'r', url: arr.url, key: arr.key };
    const { id } = (await browser.post('/api/connections.create', { ...connection, kind: 'radarr' })).json;
    await browser.settled();
    let open = () => {};
    arr.gate = new Promise<void>((resolve) => (open = resolve));
    const asked = arr.seen.length;
    const late = browser.post('/api/connections.update', { ...connection, id, name: 'neu' });
    while (arr.seen.length === asked) await Bun.sleep(5);
    expect((await browser.post('/api/connections.delete', { id })).status).toBe(200);
    open();
    expect((await late).json).toEqual({ error: 'changed_meanwhile' });
    expect((await browser.post('/api/connections.list')).json).toEqual({ connections: [] });
    app.stop();
    arr.stop();
  });

  test('a slow change does not overwrite a newer one', async () => {
    const store = new WorkerStore(tempDir());
    const connections = new Connections(store, new Vault(randomBytes(32).toString('hex')), ({ url }) => Bun.sleep(url.includes('slow') ? 60 : 0));
    const key = 'k'.repeat(32);
    const { id } = await connections.create({ name: 'x', kind: 'radarr', url: 'http://first', key });
    const late = connections.update({ id, name: 'x', url: 'http://slow', key }).catch((error) => error.code);
    await connections.update({ id, name: 'x', url: 'http://second', key });
    expect(await late).toBe('changed_meanwhile');
    expect(connections.list()).toMatchObject([{ url: 'http://second' }]);
    store.close();
  });

  test('many at once cannot exceed the limit, and none is stored twice', async () => {
    const store = new WorkerStore(tempDir());
    const connections = new Connections(store, new Vault(randomBytes(32).toString('hex')), () => Bun.sleep(10));
    const add = (hosts: number[], keyOf = (host: number) => `key-of-host-${host}`.padEnd(32, 'k')) =>
      Promise.allSettled(
        hosts.map((host) => connections.create({ name: 'x', kind: 'radarr', url: `http://10.0.0.${host}`, key: keyOf(host) })),
      );
    await add([1, 1, 1]);
    expect(connections.list()).toHaveLength(1);
    // The same app under several addresses.
    await add([31, 32, 33], () => 'the-same-key-for-all'.padEnd(32, 'k'));
    expect(connections.list()).toHaveLength(2);
    await add([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    await add([11, 12, 13, 14, 15]);
    await add([16, 17, 18, 19, 20, 21, 22, 23]);
    expect(connections.list()).toHaveLength(20);
    store.close();
  });
});
