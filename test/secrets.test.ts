/** Huntarr findings 1, 10 and 11: API keys go in, but never come out again. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { randomBytes } from 'node:crypto';
import { existsSync, fstatSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { newKey, startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { demoData } from '../dev/sample.ts';
import { system } from '../src/shared/guard.ts';
import { DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { Connections } from '../src/worker/connections.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { App, Browser, contentOf, disguises, signedIn, tempDir } from './app.ts';

describe('API keys', () => {
  let app: App;
  let browser: Browser;
  let radarr: FakeArr;
  let sonarr: FakeArr;

  beforeAll(async () => {
    [radarr, sonarr] = [startFakeArr('radarr', { data: demoData() }), startFakeArr('sonarr', { data: demoData() })];
    ({ app, browser } = await signedIn());
  });
  afterAll(() => {
    app.stop();
    for (const arr of [radarr, sonarr]) arr.stop();
  });

  test('do not appear in any answer, header, log line or file, whatever is called', async () => {
    const created: string[] = [];
    for (const arr of [radarr, sonarr]) {
      const input = { name: arr.kind, kind: arr.kind, url: arr.url, key: arr.key };
      const reply = await browser.post('/api/connections.create', input);
      expect(reply.status).toBe(200);
      created.push(reply.json.id);
      // Mistakes must not echo the key either.
      await browser.post('/api/connections.create', input);
      await browser.post('/api/connections.create', { ...input, url: 'ftp://nowhere' });
      await browser.post('/api/connections.create', { ...input, name: arr.key, url: `${arr.url}/${arr.key}` });
      await browser.post('/api/connections.create', { ...input, extra: arr.key });
      await browser.post('/api/connections.create', { ...input, kind: arr.key });
      await new Browser(app).post('/api/connections.create', input);
    }
    await browser.settled();

    // Every command, with every connection, in good and in broken state.
    const inputs = (id: string): Record<string, unknown> => ({
      findings: { connection: id, page: 1 },
      plan: { connection: id, page: 1 },
      history: { connection: id, page: 1 },
      'search.on': { connection: id, withoutRecycleBin: true },
      'search.off': { connection: id },
      'connections.create': { name: 'x', kind: 'radarr', url: 'http://127.0.0.1:1', key: randomBytes(16).toString('hex') },
      'connections.update': { id, name: 'renamed', url: 'http://127.0.0.1:1' },
      'connections.delete': { id: 'c-unknown' },
      'settings.set': DEFAULT_SETTINGS,
    });
    for (const behaviour of ['normal', 'broken', 'redirects', 'garbage'] as const) {
      for (const arr of [radarr, sonarr]) arr.behaviour = behaviour;
      await browser.post('/api/scan.start');
      await browser.settled();
      for (const route of app.routes.filter((r) => r.access !== 'setup' && !/logout|password|login/.test(r.path))) {
        const command = route.path.replace('/api/', '');
        for (const id of created) {
          await browser.send(route.method, route.path, route.method === 'GET' ? {} : { body: inputs(id)[command] ?? {} });
        }
      }
    }

    const everything = { sent: app.sent.join('\n'), log: app.lines.join('\n'), files: contentOf(app.dir) };
    expect(app.sent.length).toBeGreaterThan(120);
    expect(everything.sent).toContain('The Silent Harbor');
    for (const { key } of [radarr, sonarr]) {
      for (const disguise of disguises(key)) {
        for (const [place, content] of Object.entries(everything)) {
          expect(`${place}: ${content.includes(disguise)}`).toBe(`${place}: false`);
        }
      }
    }
  });

  test('are refused in every other field, because names and addresses are stored as they are', async () => {
    const arr = startFakeArr('radarr');
    const { url, key } = arr;
    const { id } = (await browser.post('/api/connections.create', { name: 'own', kind: 'radarr', url, key })).json;
    const another = randomBytes(16).toString('hex');
    const unusual = 'k'.repeat(16);
    // Longer than the field for the name, which cuts it off.
    const long = randomBytes(48).toString('base64url');
    for (const [command, input] of [
      ['create', { name: `x${key}`, kind: 'radarr', url: `${url}/other`, key }],
      ['create', { name: another.toUpperCase(), kind: 'radarr', url: `${url}/other`, key }],
      ['create', { name: 'x', kind: 'radarr', url: key, key }],
      ['create', { name: 'x', kind: 'radarr', url: another, key }],
      ['create', { name: 'x', kind: 'radarr', url: `http://${another}:7878`, key }],
      ['create', { name: 'x', kind: 'radarr', url: `${url}/${another}/`, key }],
      ['create', { name: `x ${unusual}`, kind: 'radarr', url, key: unusual }],
      ['create', { name: 'x', kind: 'radarr', url: `http://${unusual.toUpperCase()}.de`, key: unusual }],
      ['create', { name: long.slice(0, 40), kind: 'radarr', url, key: long }],
      ['create', { name: `x ${long.slice(9, 21)}`, kind: 'radarr', url, key: long }],
      ['create', { name: 'x', kind: 'radarr', url: `${url}/${long.slice(-12)}`, key: long }],
      // What the clean-up of an address would take away does not hide a key.
      ...[` ${another}`, `${another}\t`, `${another}.`, `http://${another}../`, `${another.slice(0, 9)}\n${another.slice(9)}`].map(
        (typed) => ['create', { name: 'x', kind: 'radarr', url: typed, key }] as const,
      ),
      // Cut off by the field for the name, because something else stands in front of it.
      ['create', { name: `Der Key ist ${another}`.slice(0, 40), kind: 'radarr', url: `${url}/other`, key }],
      // Without typing the key again, the stored one counts.
      ['update', { id, name: key, url }],
      ['update', { id, name: another, url }],
    ] as const) {
      expect((await browser.post(`/api/connections.${command}`, input)).json).toEqual({ error: 'key_misplaced' });
    }
    const files = contentOf(app.dir);
    for (const secret of [key, another, unusual, long.toLowerCase()]) expect(files.toLowerCase()).not.toContain(secret);
    // Some cloud servers have such a part in their name.
    const cloud = { name: 'x', kind: 'radarr', url: `https://${another}-1.elb.invalid`, key: newKey() };
    expect((await browser.post('/api/connections.create', cloud)).json).toEqual({ error: 'no_contact' });
    arr.stop();
  });

  test('that are stored and look unusual are recognised as a whole', async () => {
    const arr = startFakeArr('radarr', { key: randomBytes(45).toString('base64url') });
    const { url, key } = arr;
    const { id } = (await browser.post('/api/connections.create', { name: 'x', kind: 'radarr', url, key })).json;
    for (const input of [{ name: key.slice(0, 40), url }, { name: 'x', url: `${url}/${key.toUpperCase()}` }]) {
      expect((await browser.post('/api/connections.update', { id, ...input })).json).toEqual({ error: 'key_misplaced' });
    }
    await browser.post('/api/connections.delete', { id });
    arr.stop();
  });

  test('neither do paths and file names from the library', () => {
    const everything = app.sent.join('\n') + app.lines.join('\n');
    expect(everything).not.toContain('must/not/appear');
    expect(everything).not.toContain('Must.Not.Appear');
  });

  test('never reach the files of the web process, not even encrypted', async () => {
    const web = contentOf(join(app.dir, 'web'));
    expect(web).not.toContain('sealedKey');
    expect(web).not.toMatch(/v1\.[A-Za-z0-9_-]{16}\./);
    expect(contentOf(join(app.dir, 'worker'))).toMatch(/v1\.[A-Za-z0-9_-]{16}\./);
  });
});

test('a deleted connection and a replaced key are gone from the files at once', async () => {
  const { app, browser } = await signedIn();
  const radarr = startFakeArr('radarr');
  const { port } = new URL(radarr.url);
  const input = { name: 'r', url: radarr.url, key: radarr.key };
  const { id } = (await browser.post('/api/connections.create', { ...input, kind: 'radarr' })).json;
  await browser.settled();
  const files = () => contentOf(join(app.dir, 'worker'));
  const sealed = () => new Set(files().match(/v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}/g));
  const [first] = sealed();
  expect(files()).toContain(`127.0.0.1:${port}`);
  await browser.post('/api/connections.update', { ...input, id });
  expect(sealed().size).toBe(1);
  expect(sealed().has(first ?? '')).toBe(false);
  await browser.post('/api/connections.delete', { id });
  expect(sealed().size).toBe(0);
  expect(files()).not.toContain(`127.0.0.1:${port}`);
  app.stop();
  radarr.stop();
});

test('a key can be deleted while another program is reading the file', async () => {
  const dir = tempDir();
  const store = new WorkerStore(dir);
  store.add({ id: 'c-1', name: 'x', kind: 'radarr', url: 'http://a', sealedKey: 'v1.x' });
  // Goes on reading until the deletion has begun, however slow the computer is. That can be seen by the journal beside the file.
  const script = `
    const [file] = process.argv.slice(1);
    const db = new (require('bun:sqlite').Database)(file);
    db.run('BEGIN');
    db.query('SELECT * FROM connections').all();
    console.log('reading');
    while (!require('node:fs').existsSync(file + '-journal')) await Bun.sleep(5);
    await Bun.sleep(300);
    db.run('COMMIT');`;
  const reader = Bun.spawn([process.execPath, '-e', script, join(dir, 'worker.db')], { stdout: 'pipe', stderr: 'inherit' });
  try {
    await reader.stdout.getReader().read();
    store.remove('c-1', Date.now());
    expect(store.connections()).toEqual([]);
    // By itself, so it has seen the deletion.
    expect(await reader.exited).toBe(0);
  } finally {
    reader.kill();
    await reader.exited;
    store.close();
  }
});

describe('a stolen login', () => {
  let app: App;
  let browser: Browser;
  let real: FakeArr;
  let trap: FakeArr;
  let id: string;

  beforeAll(async () => {
    [real, trap] = [startFakeArr('radarr'), startFakeArr('radarr')];
    ({ app, browser } = await signedIn());
    id = (await browser.post('/api/connections.create', { name: 'r', kind: 'radarr', url: real.url, key: real.key })).json.id;
    await browser.settled();
  });
  afterAll(() => {
    app.stop();
    real.stop();
    trap.stop();
  });

  test('cannot redirect a stored key to another server', async () => {
    const moved = await browser.post('/api/connections.update', { id, name: 'r', url: trap.url });
    expect(moved.json).toEqual({ error: 'key_required' });
    const spelled = await browser.post('/api/connections.update', { id, name: 'r', url: `${real.url}/other` });
    expect(spelled.json).toEqual({ error: 'key_required' });
    await browser.post('/api/scan.start');
    await browser.settled();
    expect(trap.seen).toEqual([]);
  });

  test('cannot find out a stored key bit by bit', async () => {
    // One of the usual form, which is refused in any case, and an unusual one.
    for (const [key, others] of [[newKey(), '01'], [randomBytes(24).toString('base64url'), 'YZ']] as const) {
      const arr = startFakeArr('radarr', { key });
      const { url } = arr;
      const { id } = (await browser.post('/api/connections.create', { name: 'x', kind: 'radarr', url, key })).json;
      const answer = async (name: string, address: string) => (await browser.post('/api/connections.update', { id, name, url: address })).json;
      for (const length of [4, 8, 12, 16, 19, 20, 24, 28, 31]) {
        for (const start of [0, 1, key.length - length]) {
          const right = key.slice(start, start + length);
          const wrong = [...right].map((letter) => [...others].find((another) => another !== letter)).join('');
          const [known, guessed] = [right, wrong].map(async (part) => [part.length, await answer(part, url), await answer('x', `${url}/${part}`)]);
          expect(await known).toEqual(await guessed);
        }
      }
      expect(await answer(key, url)).toEqual({ error: 'key_misplaced' });
      await browser.post('/api/connections.delete', { id });
      arr.stop();
    }
  });

  test('can rename without the key, and the connection keeps working', async () => {
    expect((await browser.post('/api/connections.update', { id, name: 'neu', url: `${real.url}/` })).status).toBe(200);
    await browser.post('/api/scan.start');
    const [connection] = await browser.settled();
    expect(connection?.connection.name).toBe('neu');
    expect(connection?.scan).toMatchObject({ state: 'done', error: null });
  });

  test('an app that answers with a redirect does not get the key forwarded', async () => {
    real.behaviour = 'redirects';
    real.redirectTo = `${trap.url}/api/v3/system/status`;
    await browser.post('/api/scan.start');
    const [connection] = await browser.settled();
    expect(connection?.scan).toMatchObject({ state: 'failed', error: 'unexpected_answer' });
    expect(trap.seen).toEqual([]);
    real.behaviour = 'normal';
  });

  test('changing the address in the database does not help either', async () => {
    const { dir } = app;
    app.stop();
    const db = new Database(join(dir, 'worker', 'worker.db'));
    db.query('UPDATE connections SET url = ?').run(trap.url);
    db.close();
    const again = new App({ dir });
    const other = new Browser(again);
    await other.login();
    const [connection] = await other.settled();
    expect(connection?.scan).toMatchObject({ state: 'failed', error: 'key_unreadable' });
    expect(trap.seen).toEqual([]);

    // The way out for the real owner: enter address and key again.
    const repaired = await other.post('/api/connections.update', { id, name: 'neu', url: trap.url, key: trap.key });
    expect(repaired.status).toBe(200);
    expect((await other.settled())[0]?.scan.state).toBe('done');
    again.stop();
    app = new App({ dir });
  });
});

describe('the encryption', () => {
  const secret = randomBytes(32).toString('hex');

  test('opens only with the same secret, the same owner and unchanged content', () => {
    const vault = new Vault(secret);
    const sealed = vault.seal('geheim', 'c-1|radarr|http://a');
    expect(sealed).not.toContain('geheim');
    expect(vault.unseal(sealed, 'c-1|radarr|http://a')).toBe('geheim');
    expect(vault.unseal(sealed, 'c-1|radarr|http://b')).toBeNull();
    expect(vault.unseal(sealed, 'c-2|radarr|http://a')).toBeNull();
    expect(new Vault(randomBytes(32).toString('hex')).unseal(sealed, 'c-1|radarr|http://a')).toBeNull();
    const [version, iv, tag, content] = sealed.split('.') as [string, string, string, string];
    const other = vault.seal('anders', 'c-1|radarr|http://a').split('.') as [string, string, string, string];
    for (const forged of [
      [version, other[1], tag, content],
      [version, iv, other[2], content],
      [version, iv, tag, other[3]],
      [version, iv, tag.slice(0, 6), content],
      ['v2', iv, tag, content],
      [version, iv],
      [''],
    ]) {
      expect(vault.unseal(forged.join('.'), 'c-1|radarr|http://a')).toBeNull();
    }
  });

  test('gives a different result every time', () => {
    const vault = new Vault(secret);
    expect(new Set(Array.from({ length: 50 }, () => vault.seal('geheim', 'x'))).size).toBe(50);
  });

  test('refuses a weak secret, and a folder in place of the file', () => {
    expect(() => new Vault('kurz')).toThrow('at least 32');
    expect(() => Vault.open(tempDir())).toThrow('must name a file');
    // What a power failure right after the first start can leave behind.
    const file = join(tempDir(), 'new', 'master.key');
    const sealed = Vault.open(file).seal('geheim', 'x');
    expect(Vault.open(file).unseal(sealed, 'x')).toBe('geheim');
    writeFileSync(file, new Uint8Array(65));
    expect(() => Vault.open(file)).toThrow('no zero bytes');
    // The usual ways to make one by hand stay possible.
    writeFileSync(file, `${randomBytes(48).toString('base64')}\n${randomBytes(16).toString('base64')}\n`);
    expect(() => Vault.open(file)).not.toThrow();
  });

  test('judges and reads the file it has opened, even if someone exchanges it meanwhile', () => {
    const dir = tempDir();
    const [file, away] = [join(dir, 'master.key'), join(dir, 'away')];
    writeFileSync(file, secret);
    const real = { ...system };
    const sizes: number[] = [];
    Object.assign(system, {
      me: () => 1000,
      rights: (place) => {
        if (!existsSync(away)) {
          renameSync(file, away);
          writeFileSync(file, 'x'.repeat(40));
        }
        sizes.push((typeof place === 'number' ? fstatSync(place) : statSync(place)).size);
        return { mode: 0o600, uid: 1000 };
      },
    } satisfies Partial<typeof system>);
    try {
      const sealed = new Vault(secret).seal('geheim', 'x');
      expect(Vault.open(file).unseal(sealed, 'x')).toBe('geheim');
      expect(sizes).toEqual([secret.length]);
    } finally {
      Object.assign(system, real);
    }
  });

  test.skipIf(process.platform === 'win32')('does not wait at a pipe in place of the file', () => {
    const file = join(tempDir(), 'pipe');
    expect(Bun.spawnSync(['mkfifo', file]).exitCode).toBe(0);
    // In a process of its own, because nothing could end the waiting in this one.
    const program = `import { Vault } from './src/worker/vault.ts'; Vault.open(${JSON.stringify(file)});`;
    const { stderr } = Bun.spawnSync([process.execPath, '-e', program], { cwd: join(import.meta.dir, '..'), timeout: 10_000 });
    expect(stderr.toString()).toContain('must name a file');
  });

  test('without the key file, a copied database is worthless, and the program says so', async () => {
    const radarr = startFakeArr('radarr');
    const { app, browser } = await signedIn();
    await browser.post('/api/connections.create', { name: 'r', kind: 'radarr', url: radarr.url, key: radarr.key });
    const { dir } = app;
    app.stop();
    writeFileSync(join(dir, 'secret', 'master.key'), randomBytes(32).toString('hex'));
    const again = new App({ dir });
    const other = new Browser(again);
    await other.login();
    expect((await other.settled())[0]?.scan).toMatchObject({ state: 'failed', error: 'key_unreadable' });
    again.stop();
    radarr.stop();
  });
});

describe('a failed connection', () => {
  test('always gives the same answer, so it cannot be used to look around in the network', async () => {
    const { app, browser } = await signedIn();
    const wrongApp = startFakeArr('sonarr');
    const web = startFakeArr('radarr');
    web.behaviour = 'html';
    const broken = startFakeArr('radarr');
    broken.behaviour = 'broken';
    const redirecting = startFakeArr('radarr');
    redirecting.behaviour = 'redirects';
    const wrongKey = startFakeArr('radarr');
    const targets = [
      { url: 'http://127.0.0.1:1', key: 'k'.repeat(32) },
      { url: 'http://name-that-does-not-exist.invalid', key: 'k'.repeat(32) },
      { url: 'http://169.254.169.254', key: 'k'.repeat(32) },
      { url: wrongKey.url, key: 'k'.repeat(32) },
      { url: wrongApp.url, key: wrongApp.key },
      { url: web.url, key: web.key },
      { url: broken.url, key: broken.key },
      { url: redirecting.url, key: redirecting.key },
    ];
    const replies = await Promise.all(
      targets.map((target) => browser.post('/api/connections.create', { name: 'x', kind: 'radarr', ...target })),
    );
    expect(new Set(replies.map((reply) => `${reply.status} ${reply.text}`))).toEqual(new Set(['409 {"error":"no_contact"}']));
    expect((await browser.post('/api/connections.list')).json).toEqual({ connections: [] });
    // The owner can see that someone has tried, but not the address: a key might stand there by mistake.
    const { events } = (await browser.post('/api/events')).json;
    const failed = events.filter((e: { event: string }) => e.event === 'contact_failed');
    expect(failed).toHaveLength(targets.length);
    for (const { detail } of failed) expect(detail).toBeNull();
    app.stop();
    for (const arr of [wrongApp, web, broken, redirecting, wrongKey]) arr.stop();
  });

  test('can only happen ten times in ten minutes, even if other attempts work', async () => {
    const store = new WorkerStore(tempDir());
    const asked: string[] = [];
    const connections = new Connections(store, new Vault('x'.repeat(40)), async ({ url }) => {
      asked.push(url);
      if (!url.includes('own')) throw new Error('nothing there');
    });
    const attempt = (host: string) =>
      connections.create({ name: 'x', kind: 'radarr', url: `http://${host}`, key: 'k'.repeat(32) }).then(
        ({ id }) => connections.remove(id).name,
        (error) => error.code,
      );
    for (let port = 1; port <= 9; port++) {
      expect(await attempt(`10.0.0.1:${port}`)).toBe('no_contact');
      expect(await attempt('own')).toBe('x');
    }
    // The tenth and eleventh at the same time: attempts count before the answer is known.
    expect(await Promise.all([attempt('10.0.0.1:10'), attempt('10.0.0.1:11')])).toEqual(['no_contact', 'too_many_failures']);
    expect(await attempt('own')).toBe('too_many_failures');
    expect(asked.filter((url) => !url.includes('own'))).toHaveLength(10);
    store.close();
  });
});
