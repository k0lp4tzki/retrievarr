/** Huntarr findings 5, 7, 14 and 15: the first account and passwords. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { Auth } from '../src/web/auth.ts';
import { WebStore } from '../src/web/store.ts';
import { App, Browser, contentOf, disguises, NAME, PASSWORD, signedIn, tempDir } from './app.ts';

describe('setup', () => {
  test('needs the code from the log, works once and cannot be repeated', async () => {
    const app = new App();
    const browser = new Browser(app);
    const { setupCode } = app;
    expect(setupCode).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);

    expect((await browser.setup({ code: 'AAAA-AAAA-AAAA-AAAA' })).status).toBe(403);
    expect((await browser.setup({ code: '' })).status).toBe(400);
    expect((await browser.setup({ password: 'zu kurz 123' })).json).toEqual({ error: 'invalid_input', field: 'password' });
    expect((await browser.login()).status).toBe(403);

    // Small letters and missing dashes are fine, because people type the code by hand.
    expect((await browser.setup({ code: setupCode.toLowerCase().replaceAll('-', ' ') })).status).toBe(200);
    expect((await browser.setup({ name: 'intruder' })).status).toBe(401);
    expect((await browser.login(PASSWORD, 'intruder')).status).toBe(403);
    expect((await browser.login()).status).toBe(200);
    expect((await browser.setup({ name: 'intruder' })).status).toBe(404);
    app.stop();
  });

  test('two requests at the same moment create one account only', async () => {
    const app = new App();
    const browser = new Browser(app);
    const replies = await Promise.all(['first', 'second', 'third'].map((name) => browser.setup({ name })));
    expect(replies.filter((reply) => reply.status === 200)).toHaveLength(1);
    app.stop();
  });

  test('a client cannot claim that setup is still running', async () => {
    const { app, browser } = await signedIn();
    const stranger = new Browser(app);
    for (const claim of [{ setup_mode: true }, { needsSetup: true }, { access: 'open' }, { admin: true }]) {
      expect((await stranger.setup(claim)).status).toBe(401);
      expect((await stranger.post('/api/login', { name: NAME, password: 'x', ...claim })).status).toBe(400);
      expect((await stranger.post('/api/password', { current: '', next: PASSWORD, ...claim })).status).toBe(401);
      expect((await browser.post('/api/password', { current: '', next: PASSWORD, ...claim })).status).toBe(400);
    }
    expect((await new Browser(app).login()).status).toBe(200);
    app.stop();
  });

  test('a restart makes the old code invalid, and none is printed once the account exists', async () => {
    const dir = tempDir();
    const before = new App({ dir });
    const oldCode = before.setupCode;
    before.stop();
    const app = new App({ dir });
    const browser = new Browser(app);
    expect(app.setupCode).not.toBe(oldCode);
    expect((await browser.setup({ code: oldCode })).status).toBe(403);
    expect((await browser.setup()).status).toBe(200);
    app.stop();
    const again = new App({ dir });
    expect(again.setupCode).toBe('');
    expect((await new Browser(again).login()).status).toBe(200);
    again.stop();
  });
});

describe('passwords', () => {
  let app: App;
  beforeAll(async () => void ({ app } = await signedIn()));
  afterAll(() => app.stop());

  test('are stored as Argon2id with 64 MiB and three passes', () => {
    const stored = contentOf(join(app.dir, 'web'));
    expect(stored).toMatch(/\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    for (const disguise of disguises(PASSWORD)) expect(stored).not.toContain(disguise);
  });

  test('never appear in the log', () => {
    expect(app.lines.join('\n')).not.toContain(PASSWORD);
  });

  test('the answer does not reveal whether name or password was wrong', async () => {
    const timed = async (name: string, password: string) => {
      const started = performance.now();
      const reply = await new Browser(app).login(password, name);
      return { ms: performance.now() - started, status: reply.status, text: reply.text };
    };
    // The faster one of two counts: a busy computer can only make an answer slower, never faster.
    const fastest = async (name: string, password: string) => {
      const [first, second] = [await timed(name, password), await timed(name, password)];
      return first.ms < second.ms ? first : second;
    };
    const wrongPassword = await fastest(NAME, 'falsch falsch falsch');
    const wrongName = await fastest('niemand', PASSWORD);
    expect(wrongName.status).toBe(403);
    expect(wrongName.text).toBe(wrongPassword.text);
    // Without the decoy, an unknown name would be answered after about one millisecond.
    expect(wrongName.ms).toBeGreaterThan(wrongPassword.ms / 3);
  });
});

test('setup codes are really random', () => {
  const dir = tempDir();
  const store = new WebStore(dir);
  const auth = new Auth(store);
  const codes = new Set(Array.from({ length: 200 }, () => auth.newSetupCode()));
  expect(codes.size).toBe(200);
  expect(new Set([...codes].join('').replaceAll('-', '')).size).toBe(32);
  store.close();
});
