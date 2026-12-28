/** Huntarr findings 1, 2, 3, 4, 7, 13 and 15: what can be reached without a login. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { App, Browser, raw, signedIn } from './app.ts';

/** Agreed in the security concept. Anyone who opens another address has to change this list too. */
const OPEN = [
  'GET /health',
  'GET /login',
  'GET /login.js',
  'GET /shared.js',
  'GET /theme.js',
  'GET /style.css',
  'GET /logo.svg',
  'POST /api/login',
];

let app: App;
let browser: Browser;
let stranger: Browser;

beforeAll(async () => {
  ({ app, browser } = await signedIn());
  stranger = new Browser(app);
});
afterAll(() => app.stop());

const name = (route: { method: string; path: string }) => `${route.method} ${route.path}`;

describe('without a login', () => {
  test('only the agreed addresses are marked as open', () => {
    expect(app.routes.filter((r) => r.access === 'open').map(name).sort()).toEqual([...OPEN].sort());
    expect(app.routes.filter((r) => r.access === 'setup').map(name)).toEqual(['POST /api/setup']);
  });

  test('every other address answers 401 and gives nothing away', async () => {
    const closed = app.routes.filter((route) => !OPEN.includes(name(route)));
    expect(closed.length).toBeGreaterThan(15);
    for (const route of closed) {
      const reply = await stranger.send(route.method, route.path, route.method === 'POST' ? { body: {} } : {});
      expect(`${name(route)} ${reply.status}`).toBe(`${name(route)} 401`);
      if (route.path !== '/') expect(reply.json).toEqual({ error: 'login_required' });
    }
  });

  test('and before there is an account, no command works either', async () => {
    const empty = new App();
    const visitor = new Browser(empty);
    const commands = empty.routes.filter((route) => route.access === 'api');
    expect(commands.length).toBeGreaterThan(15);
    for (const route of commands) {
      expect([route.path, (await visitor.post(route.path)).status]).toEqual([route.path, 401]);
    }
    expect((await visitor.send('GET', '/app.js')).status).toBe(401);
    empty.stop();
  });

  test('the cookie alone only opens the files of the page, which are the same for everyone', async () => {
    const holder = Object.assign(new Browser(app), { cookie: browser.cookie });
    const files = { '/': 'app.html', '/app.js': 'app.js', '/words.js': 'words.js', '/charts.js': 'charts.js' };
    expect(app.routes.filter((route) => route.access === 'page').map((route) => route.path)).toEqual(Object.keys(files));
    for (const [path, file] of Object.entries(files)) {
      const { status, text } = await holder.send('GET', path);
      expect([path, status]).toEqual([path, 200]);
      expect(text).toBe(await Bun.file(new URL(`../src/web/public/${file}`, import.meta.url)).text());
    }
  });

  test('the start page shows the login instead of the program', async () => {
    const reply = await stranger.send('GET', '/');
    expect(reply.status).toBe(401);
    expect(reply.text).toBe((await stranger.send('GET', '/login')).text);
    expect(reply.text).not.toContain('/app.js');
  });

  test('half a login is no login', async () => {
    const closed = app.routes.filter((route) => route.access === 'api');
    const attempts: Record<string, string | null>[] = [
      { Cookie: browser.cookie, 'X-Retrievarr-Token': null },
      { Cookie: browser.cookie, 'X-Retrievarr-Token': 'A'.repeat(43) },
      { Cookie: null, 'X-Retrievarr-Token': browser.token },
      { Cookie: `retrievarr=${'A'.repeat(43)}`, 'X-Retrievarr-Token': browser.token },
      { Cookie: `retrievarr=${browser.token}`, 'X-Retrievarr-Token': browser.token },
      { Authorization: `Bearer ${browser.token}` },
      { Authorization: 'Basic YWRtaW46YWRtaW4=' },
    ];
    for (const route of closed) {
      for (const headers of attempts) {
        const { status } = await stranger.send(route.method, route.path, { body: {}, headers });
        expect(`${name(route)} ${status}`).toBe(`${name(route)} 401`);
      }
    }
  });

  test('forged headers do not open anything', async () => {
    const forged = {
      'X-Forwarded-For': '127.0.0.1',
      'X-Real-IP': '127.0.0.1',
      'X-Forwarded-Host': 'localhost',
      'X-Original-URL': '/login',
      'X-Rewrite-URL': '/health',
      'X-Forwarded-User': 'morgen',
      'Remote-User': 'morgen',
      'X-HTTP-Method-Override': 'GET',
      Forwarded: 'for=127.0.0.1',
    };
    for (const route of app.routes.filter((r) => r.access === 'api')) {
      const { status } = await stranger.send(route.method, route.path, { body: {}, headers: forged });
      expect(status).toBe(401);
    }
  });

  test('other methods do not slip through', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']) {
      for (const path of ['/', '/login', '/api/login', '/api/overview', '/api/settings.set', '/health']) {
        expect((await stranger.send(method, path)).status).toBe(401);
      }
    }
  });
});

test('malformed requests are refused without an error in the log', async () => {
  const before = app.lines.length;
  for (const host of ['', 'a b', '[', '[::1', 'x:99999', '%', '<x>', '127.0.0.1@evil', '//', '\\\\', '\u00ff']) {
    const { status } = await raw(app.port, `GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`);
    expect(`${host} ${status}`).toMatch(/ 4\d\d$/);
  }
  expect((await raw(app.port, 'GET /api/overview HTTP/1.0\r\n\r\n')).status).toBe(400);
  expect(app.lines.slice(before)).toEqual([]);
});

describe('addresses that look similar', () => {
  const VARIANTS = [
    '/login/../api/overview',
    '/health/../api/overview',
    '/login/%2e%2e/api/overview',
    '/login/..%2fapi/overview',
    '//api/overview',
    '/api//overview',
    '/./api/overview',
    '/api/overview/',
    '/api/overview/setup',
    '/api/overview/ping',
    '/api/overview/login',
    '/api/overview;/login',
    '/api/overview?/api/login',
    '/api/overview#/login',
    '/api/overview%00',
    '/api/overview%00/login',
    '/api/overview%20',
    '/api/overview.json',
    '/API/OVERVIEW',
    '/api\\overview',
    '/api%2Foverview',
    '/login/api/overview',
    '/style.css/../../api/overview',
    '/x/api/login',
    '/api/login/x',
    '/api/user/2fa/overview',
    'http://localhost/api/overview',
  ];

  test('lead to 401 without a login', async () => {
    for (const method of ['GET', 'POST']) {
      for (const path of VARIANTS) {
        const body = method === 'POST' ? '{}' : '';
        const { status, text } = await raw(
          app.port,
          `${method} ${path} HTTP/1.1\r\nHost: ${app.host}\r\nOrigin: ${app.origin}\r\n` +
            `Content-Type: application/json\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n${body}`,
        );
        expect(`${method} ${path} ${status}`).toMatch(/ 40[01]$/);
        expect(text).not.toContain('connections');
      }
    }
  });

  test('cannot fetch files from the server', async () => {
    const paths = [
      '/../package.json',
      '/..%2f..%2fpackage.json',
      '/style.css/../../../../package.json',
      '/%2e%2e/%2e%2e/web.db',
      '/public/style.css',
      '/app.html',
      '/setup.html',
      '/src/web/server.ts',
      '/.env',
      '/data/web/web.db',
    ];
    const cookie = `Cookie: ${browser.cookie}\r\nX-Retrievarr-Token: ${browser.token}\r\n`;
    for (const path of paths) {
      const { status } = await raw(app.port, `GET ${path} HTTP/1.1\r\nHost: ${app.host}\r\n${cookie}Connection: close\r\n\r\n`);
      expect(`${path} ${status}`).toBe(`${path} 404`);
    }
  });
});

describe('what Huntarr had and Retrievarr does not', () => {
  test('no Plex, no recovery, no uploads, no second way in: not even with a login', async () => {
    const gone = [
      '/api/auth/plex/link',
      '/api/auth/plex/unlink',
      '/api/user/2fa/setup',
      '/api/user/2fa/verify',
      '/auth/recovery-key/generate',
      '/auth/recovery-key/reset',
      '/api/setup',
      '/api/setup/clear',
      '/api/settings',
      '/api/settings/general',
      '/api/backup/upload',
      '/api/backup/restore',
      '/api/backup/delete',
      '/api/connections.test',
      '/api/connections.key',
    ];
    for (const path of gone) {
      for (const method of ['GET', 'POST']) {
        const body = method === 'POST' ? { body: { setup_mode: true } } : {};
        expect(`${path} ${(await stranger.send(method, path, body)).status}`).toBe(`${path} 401`);
        expect(`${path} ${(await browser.send(method, path, body)).status}`).toBe(`${path} 404`);
      }
    }
  });
});
