/** What a hostile website in the same browser could try, and Huntarr finding 6 (uploads). */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { isKnownHost } from '../src/web/net.ts';
import { SECURITY_HEADERS } from '../src/web/server.ts';
import { App, Browser, raw, signedIn } from './app.ts';

let app: App;
let browser: Browser;
beforeAll(async () => void ({ app, browser } = await signedIn()));
afterAll(() => app.stop());

describe('a foreign website', () => {
  test('cannot change anything, even with a stolen login', async () => {
    const attempts: Record<string, string | null>[] = [
      { Origin: 'https://evil.example' },
      { Origin: 'null' },
      { Origin: null },
      { Origin: `https://${app.host}` },
      { Origin: `http://${app.host}.evil.example` },
      { Origin: 'http://127.0.0.1:7878' },
      { 'Sec-Fetch-Site': 'cross-site' },
      { 'Sec-Fetch-Site': 'same-site' },
    ];
    for (const route of app.routes.filter((r) => r.method === 'POST' && r.access !== 'setup')) {
      for (const headers of attempts) {
        const { status, json } = await browser.post(route.path, {}, headers);
        expect(`${route.path} ${status} ${json.error}`).toBe(`${route.path} 403 wrong_origin`);
      }
    }
    expect((await browser.post('/api/session', {}, { 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200);
  });

  test('is never allowed to read an answer', async () => {
    for (const method of ['GET', 'POST', 'OPTIONS']) {
      for (const path of ['/', '/login', '/api/session', '/api/login', '/health']) {
        const { headers } = await browser.send(method, path, {
          headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
        });
        expect([...headers.keys()].filter((key) => key.startsWith('access-control'))).toEqual([]);
      }
    }
  });

  test('cannot point its own domain at this server', async () => {
    for (const Host of ['evil.example', `evil.example:${app.port}`, '127.0.0.1.evil.example', 'localhost.evil.example']) {
      for (const path of ['/', '/login', '/login.js']) {
        expect((await browser.send('GET', path, { headers: { Host } })).status).toBe(421);
      }
      const reply = await browser.post('/api/login', { name: 'a', password: 'b' }, { Host, Origin: `http://${Host}` });
      expect(reply.status).toBe(421);
    }
  });

  test('whoever just typed the name of the server learns what to do, but not which address is set', async () => {
    const proxied = new App({ publicUrl: 'https://retrievarr.example.org' });
    for (const [target, Host] of [[app, 'nas:7387'], [proxied, '127.0.0.1:7387']] as const) {
      const { status, headers, text } = await new Browser(target).send('GET', '/', { headers: { Host } });
      expect(status).toBe(421);
      expect(headers.get('content-type')).toBe('text/plain; charset=utf-8');
      for (const help of ['RETRIEVARR_PUBLIC_URL', 'IP-Adresse', 'IP address', 'Host']) expect(text).toContain(help);
      expect(text).not.toMatch(/nas:|127\.0\.0\.1|example/);
    }
    proxied.stop();
  });

  test('accepted names are IP addresses and localhost, or only the configured address', () => {
    const own = new URL('https://retrievarr.example.org');
    for (const host of ['10.1.2.3:7387', '10.1.2.3', 'localhost:7387', 'LOCALHOST', '[::1]:7387', '[fd00::5]']) {
      expect(isKnownHost(host, null)).toBe(true);
      expect(isKnownHost(host, own)).toBe(false);
    }
    for (const host of ['nas', 'nas.local:7387', '', null, 'example.org', '[evil]', '10.1.2.3:7387:1']) {
      expect(isKnownHost(host, null)).toBe(false);
    }
    expect(isKnownHost('Retrievarr.example.org', own)).toBe(true);
    expect(isKnownHost('retrievarr.example.org:8443', own)).toBe(false);
  });

  test('without a login the health check answers one word', async () => {
    const reply = await raw(app.port, 'GET /health HTTP/1.1\r\nHost: anything\r\nConnection: close\r\n\r\n');
    expect(reply.status).toBe(200);
    expect(reply.text.split('\r\n\r\n')[1]).toBe('ok');
  });
});

describe('uploads and forms', () => {
  test('are refused by every address', async () => {
    const form = new FormData();
    form.set('file', new File(['PK\u0003\u0004../../etc/cron.d/x'], 'backup.zip'));
    const boundary = await new Response(form).text();
    const types = {
      'multipart/form-data; boundary=x': boundary,
      'application/x-www-form-urlencoded': 'name=a&password=b',
      'application/zip': 'PK',
      'application/octet-stream': 'x',
      'text/plain': '{}',
      'application/json-evil': '{}',
      '': '{}',
    };
    for (const route of app.routes.filter((r) => r.method === 'POST' && r.access !== 'setup')) {
      for (const [type, body] of Object.entries(types)) {
        const reply = await browser.send('POST', route.path, { body, headers: { 'Content-Type': type || null } });
        expect(`${route.path} ${type} ${reply.status}`).toBe(`${route.path} ${type} 415`);
      }
    }
  });

  test('every POST has a list of allowed fields and refuses others', async () => {
    for (const route of app.routes.filter((r) => r.method === 'POST' && r.access !== 'setup')) {
      expect(route.input).toBeDefined();
      const reply = await browser.post(route.path, { unexpected: 1 });
      expect(`${route.path} ${reply.status} ${reply.json.error}`).toBe(`${route.path} 400 invalid_input`);
      for (const body of ['[]', 'null', '"x"', '5', '{', '{"__proto__":{"admin":true}}']) {
        expect((await browser.send('POST', route.path, { body })).status).toBe(400);
      }
    }
  });

  test('large requests are cut off', async () => {
    const body = JSON.stringify({ name: 'a'.repeat(20_000), password: 'b' });
    expect((await browser.send('POST', '/api/login', { body })).status).toBe(413);
    const chunk = `${(8000).toString(16)}\r\n${'a'.repeat(8000)}\r\n`;
    const reply = await raw(
      app.port,
      `POST /api/login HTTP/1.1\r\nHost: ${app.host}\r\nOrigin: ${app.origin}\r\nContent-Type: application/json\r\n` +
        `Transfer-Encoding: chunked\r\nConnection: close\r\n\r\n${chunk.repeat(5)}0\r\n\r\n`,
    );
    expect(reply.status).toBe(413);
  });
});

describe('the page itself', () => {
  test('every answer carries the protective headers', async () => {
    const replies = [
      await browser.send('GET', '/'),
      await new Browser(app).send('GET', '/'),
      await browser.send('GET', '/login'),
      await browser.send('GET', '/style.css'),
      await browser.send('GET', '/nothing'),
      await browser.post('/api/session'),
      await browser.post('/api/session', { unexpected: 1 }),
      await browser.post('/api/session', {}, { Origin: 'https://evil.example' }),
      await browser.send('GET', '/', { headers: { Host: 'evil.example' } }),
    ];
    for (const reply of replies) {
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(reply.headers.get(name)).toBe(value);
      expect(reply.headers.get('server')).toBeNull();
      expect(reply.headers.get('x-powered-by')).toBeNull();
    }
  });

  test('allows no inline scripts, no foreign sources and no framing', () => {
    const policy = SECURITY_HEADERS['Content-Security-Policy'] ?? '';
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("require-trusted-types-for 'script'");
    expect(policy).not.toMatch(/unsafe|https?:|data:|blob:|\*/);
  });

  test('contains no inline code and no foreign addresses', () => {
    for (const page of ['login.html', 'setup.html', 'app.html']) {
      const html = readFileSync(new URL(`../src/web/public/${page}`, import.meta.url), 'utf8');
      expect(html).toContain('<script type="module" src="/');
      expect(html).not.toMatch(/<script(?![^>]*\ssrc="\/)/i);
      expect(html).not.toMatch(/<style|\sstyle=|\son[a-z]+=|javascript:/i);
      expect(html).not.toMatch(/(?:src|href)="(?!\/[a-z]|#)/i);
    }
  });
});
