/** How long a login lasts, how it ends, and what remains of it on the disk. */
import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { Auth, SESSION_IDLE, SESSION_LIFETIME } from '../src/web/auth.ts';
import { WebStore } from '../src/web/store.ts';
import { App, Browser, contentOf, disguises, NAME, PASSWORD, signedIn, tempDir } from './app.ts';

describe('sessions', () => {
  test('the cookie is closed to scripts and other websites', async () => {
    const { app } = await signedIn();
    const reply = await new Browser(app).login();
    expect(reply.headers.get('set-cookie')).toMatch(
      /^retrievarr=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=604800$/,
    );
    expect(Object.keys(reply.json)).toEqual(['token']);
    app.stop();
  });

  test('with HTTPS the cookie is limited to HTTPS and this host', async () => {
    const { app, browser } = await signedIn({ publicUrl: 'https://retrievarr.example.org' });
    const cookie = (await browser.login()).headers.get('set-cookie');
    expect(cookie).toMatch(/^__Host-retrievarr=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure$/);
    expect((await browser.post('/api/session')).status).toBe(200);
    app.stop();
  });

  test('neither half of the login is stored readably', async () => {
    const { app, browser } = await signedIn();
    const stored = contentOf(join(app.dir, 'web'));
    for (const secret of [browser.cookie?.split('=')[1] ?? '?', browser.token ?? '?']) {
      for (const disguise of disguises(secret)) expect(stored).not.toContain(disguise);
    }
    app.stop();
  });

  test('planted cookies from another program do not lock the user out', async () => {
    const { app, browser } = await signedIn();
    // Browsers keep about 180 cookies for one host.
    const planted = Array.from({ length: 180 }, (_, i) => `retrievarr=${String(i).padStart(43, 'B')}`).join('; ');
    expect((await browser.post('/api/session', {}, { Cookie: `${planted}; other=1; ${browser.cookie}` })).status).toBe(200);
    // Not even with a cookie that was collected earlier and is still valid.
    const collected = browser.cookie;
    await browser.login();
    expect((await browser.post('/api/session', {}, { Cookie: `${collected}; ${browser.cookie}` })).status).toBe(200);
    expect((await browser.post('/api/session', {}, { Cookie: collected })).status).toBe(401);
    app.stop();
  });

  test('logout and logout everywhere end sessions on the server', async () => {
    const { app, browser: first } = await signedIn();
    const [second, third] = [new Browser(app), new Browser(app)];
    await second.login();
    await third.login();
    expect((await first.post('/api/logout')).headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await first.post('/api/session')).status).toBe(401);
    expect((await second.post('/api/session')).status).toBe(200);
    expect((await second.post('/api/logout-all')).status).toBe(200);
    expect((await second.post('/api/session')).status).toBe(401);
    expect((await third.post('/api/session')).status).toBe(401);
    app.stop();
  });

  test('changing the password needs the old one and ends all other sessions, a stolen copy of this one included', async () => {
    const { app, browser } = await signedIn();
    const other = new Browser(app);
    await other.login();
    const copy = Object.assign(new Browser(app), { cookie: browser.cookie, token: browser.token });
    expect((await copy.post('/api/session')).status).toBe(200);
    const next = 'ein neuer langer Satz 43';
    expect((await browser.changePassword('falsch falsch', next)).status).toBe(403);
    expect((await browser.changePassword(PASSWORD, 'kurz')).status).toBe(400);
    expect((await browser.changePassword(PASSWORD, next)).status).toBe(200);
    expect((await browser.post('/api/session')).status).toBe(200);
    expect((await copy.post('/api/session')).status).toBe(401);
    expect((await other.post('/api/session')).status).toBe(401);
    expect((await other.login(PASSWORD)).status).toBe(403);
    expect((await other.login(next)).status).toBe(200);
    app.stop();
  });

  test('end after a day without use, and after a week in any case', async () => {
    const dir = tempDir();
    const store = new WebStore(dir);
    let now = Date.now();
    const auth = new Auth(store, () => now);
    await auth.setup({ code: auth.newSetupCode(), name: NAME, password: PASSWORD }, '10.0.0.1');
    const open = async () => {
      const result = await auth.login({ name: NAME, password: PASSWORD }, '10.0.0.1');
      if ('failed' in result) throw new Error(result.failed);
      return () => auth.sessionFor([result.cookie], result.token);
    };

    const unused = await open();
    now += SESSION_IDLE - 1000;
    expect(unused()).not.toBeNull();
    now += SESSION_IDLE + 1000;
    expect(unused()).toBeNull();

    const busy = await open();
    const end = now + SESSION_LIFETIME;
    while (now < end - SESSION_IDLE / 2) {
      now += SESSION_IDLE / 2;
      expect(busy()).not.toBeNull();
    }
    now = end + 1000;
    expect(busy()).toBeNull();
    store.close();
  });
});

test('a flood of one kind of event does not push out the others', () => {
  const store = new WebStore(tempDir());
  store.addEvent('login_ok', '10.0.0.66');
  for (let i = 0; i < 1100; i++) store.addEvent(i % 2 ? 'login_failed' : 'settings_changed', '10.0.0.7');
  const events = store.events(50);
  expect(events).toHaveLength(101);
  expect(events.at(-1)).toMatchObject({ event: 'login_ok', address: '10.0.0.66' });
  expect(store.events(10_000)).toHaveLength(1001);
  store.close();
  // Every event waits for the disk, and on GitHub that can take very long on Windows.
}, 180_000);

test('events also go to the log, which nobody can fill or empty through the page', async () => {
  const { app, browser } = await signedIn();
  await new Browser(app).login('falsch falsch falsch');
  await browser.post('/api/settings.set', { ...DEFAULT_SETTINGS, perHour: 3 });
  await browser.post('/api/logout-all');
  for (const event of ['setup_done', 'login_ok', 'login_failed', 'settings_changed', 'logout_all']) {
    expect(app.lines.filter((line) => line.includes(` web ${event} address="127.0.0.1"`)).length).toBeGreaterThan(0);
  }
  const before = app.lines.length;
  const start = `POST /api/login HTTP/1.1\r\nHost: ${app.host}\r\nOrigin: ${app.origin}\r\nContent-Type: application/json\r\n`;
  for (const request of [`Content-Length: 100\r\n\r\n{"name`, `Transfer-Encoding: chunked\r\n\r\n4e20\r\n${'x'.repeat(20_000)}\r\n0\r\n\r\n`]) {
    for (let i = 0; i < 5; i++) {
      const socket = await Bun.connect({ hostname: '127.0.0.1', port: app.port, socket: { data() {} } });
      socket.write(start + request);
      await Bun.sleep(20);
      socket.end();
    }
  }
  expect((await fetch(`http://${app.host}/health`)).status).toBe(200);
  expect(app.lines.slice(before)).toEqual([]);
  app.stop();
});

describe('forgotten password', () => {
  const resetIn = (dir: string) => {
    const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, 'src/reset-login.ts'], { env: { ...process.env, RETRIEVARR_DATA: dir } });
    const output = stdout.toString();
    return { exitCode, output, mistake: stderr.toString(), code: /setup code: {2}([0-9A-Z-]{19})/.exec(output)?.[1] };
  };

  test('can only be reset on the server itself, and that ends every session', async () => {
    const { app, browser } = await signedIn();
    const { exitCode, output, code } = resetIn(app.dir);
    expect(exitCode).toBe(0);
    expect(output).toContain(join(app.dir, 'web'));
    expect((await browser.post('/api/session')).status).toBe(401);
    expect((await browser.login()).status).toBe(403);
    expect((await browser.setup({ code, name: 'neu' })).status).toBe(200);
    expect((await browser.login(PASSWORD, 'neu')).status).toBe(200);
    const { events } = (await browser.post('/api/events')).json;
    expect(events.map((e: { event: string }) => e.event)).toContain('login_reset');
    app.stop();
  });

  test('a code that got lost can be replaced', async () => {
    const { app, browser } = await signedIn();
    const [lost, code] = [resetIn(app.dir).code, resetIn(app.dir).code];
    expect((await browser.setup({ code: lost })).status).toBe(403);
    expect((await browser.setup({ code })).status).toBe(200);
    app.stop();
  });

  test('a reset in the wrong folder says so instead of claiming success', () => {
    const [empty, triedOut] = [tempDir(), tempDir()];
    // Started once, but nobody has created an account.
    new App({ dir: triedOut }).stop();
    for (const dir of [empty, triedOut]) {
      const { exitCode, output, mistake } = resetIn(dir);
      expect(exitCode).toBe(1);
      expect(output).toBe('');
      expect(mistake).toContain('Nothing was reset');
      expect(mistake).toContain(join(dir, 'web'));
    }
    expect(readdirSync(empty)).toEqual([]);
  });
});
