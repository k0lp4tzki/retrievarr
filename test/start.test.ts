/** Huntarr findings 9 and 20, and what stops the program before it starts. */
import { afterEach, describe, expect, test } from 'bun:test';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { startFakeArr } from '../dev/fake-arr.ts';
import { demoData } from '../dev/sample.ts';
import { readWebConfig, readWorkerConfig } from '../src/shared/config.ts';
import { keepRequestsPrivate, judgeRights, privateDir, refuseRoot, system } from '../src/shared/guard.ts';
import { createLog, keepOutOfLog } from '../src/shared/log.ts';
import { passOn, removeFolder, splitEnvironment } from '../src/start.ts';
import { originOf } from '../src/web/net.ts';
import { Connections } from '../src/worker/connections.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { App, Browser, contentOf, disguises, tempDir } from './app.ts';

const isWindows = process.platform === 'win32';
const project = join(import.meta.dir, '..');

/** Starts a script as a person would, with all its files in one folder. */
function start(script: string, dir: string, settings: Record<string, string>) {
  const program = Bun.spawn([process.execPath, script], {
    cwd: project,
    env: {
      ...process.env,
      // The program puts its socket into the folder for temporary files, so that one is cleaned up as well.
      TEMP: dir,
      TMPDIR: dir,
      RETRIEVARR_DATA: join(dir, 'data'),
      RETRIEVARR_SECRET_FILE: join(dir, 'secret', 'master.key'),
      ...settings,
    },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const started = {
    program,
    output: '',
    /** Waits until this text appears. Long, because a slow disk alone can hold up the demo for ten seconds. */
    async written(what: RegExp): Promise<void> {
      for (let i = 0; i < 800 && program.exitCode === null && !what.test(started.output); i++) await Bun.sleep(50);
      if (program.exitCode !== null) await started.end();
      expect(`${started.output}\n(exit code: ${program.exitCode})`).toMatch(what);
    },
    /** Waits for the last output. Its processes may keep it open for a moment longer. */
    end: () => program.exited.then(() => Promise.race([Promise.all(reading), Bun.sleep(500)])),
  };
  const reading = [program.stdout, program.stderr].map(async (stream) => {
    const decoder = new TextDecoder();
    for await (const chunk of stream) started.output += decoder.decode(chunk);
  });
  return started;
}
const freePort = (): string => String(20_000 + Math.floor(Math.random() * 20_000));

describe('the start', () => {
  test('is the only one that writes to the window, because marking text there holds up everyone who does', () => {
    const code = readFileSync(join(project, 'src/start.ts'), 'utf8');
    expect(code).toContain("stdio: ['ignore', 'pipe', 'pipe']");
    expect(code).not.toContain("'inherit'");
  });

  test('goes on to take the lines of the others while the window takes none, and leaves some out in the end', async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    let written = '';
    let tries = 0;
    const put = async (chunk: Uint8Array) => {
      await promise;
      // One that fails is no reason to give up.
      if (++tries === 2) throw new Error('EIO');
      written += new TextDecoder().decode(chunk);
    };
    let taken = 0;
    const waiting = Promise.withResolvers<void>();
    async function* lines() {
      for (; taken < 3000; taken++) yield new TextEncoder().encode(`${taken} ${'x'.repeat(1000)}\n`);
      resolve();
      await waiting.promise;
      yield new TextEncoder().encode('last\n');
    }
    const passed = passOn(lines(), put);
    // Everything was taken before the window took the first line. About a third of that is kept.
    await promise;
    expect([taken, written]).toEqual([3000, '']);
    for (let i = 0; i < 300 && !written.includes('\n900 '); i++) await Bun.sleep(5);
    await Bun.sleep(20);
    waiting.resolve();
    await passed;
    const numbers = [...written.matchAll(/^(\d+) x/gm)].map(([, number]) => Number(number));
    expect(numbers.slice(0, 3)).toEqual([0, 2, 3]);
    expect(numbers.length).toBeGreaterThan(900);
    expect(numbers.length).toBeLessThan(1100);
    expect(written).toEndWith('\n(Some lines are missing here, because this window has not taken any for a long time.)\nlast\n');
  });

  test('says that lines are missing even if there is no further one', async () => {
    const window = Promise.withResolvers<void>();
    let written = '';
    async function* lines() {
      for (let i = 0; i < 1500; i++) yield new TextEncoder().encode(`${i} ${'x'.repeat(1000)}\n`);
    }
    const passed = passOn(lines(), async (chunk) => {
      await window.promise;
      written += new TextDecoder().decode(chunk);
    });
    await Bun.sleep(20);
    window.resolve();
    await passed;
    expect(written).toEndWith('\n(Some lines are missing here, because this window has not taken any for a long time.)\n');
    expect(written.match(/Some lines are missing/g)).toHaveLength(1);
  });

  test('is refused for root', () => {
    expect(() => refuseRoot(0)).toThrow('Refusing to run as root');
    expect(() => refuseRoot(1000)).not.toThrow();
    for (const script of ['src/shared/boot.ts', 'src/start.ts', 'src/reset-login.ts']) {
      expect(readFileSync(join(project, script), 'utf8')).toContain('refuseRoot()');
    }
  });

  test('judges the rights of files', () => {
    expect(judgeRights({ mode: 0o100600, uid: 1000 }, 1000)).toBe('fine');
    expect(judgeRights({ mode: 0o040700, uid: 1000 }, 1000)).toBe('fine');
    for (const mode of [0o100644, 0o100640, 0o100604, 0o040755, 0o040701]) {
      expect(judgeRights({ mode, uid: 1000 }, 1000)).toBe('open');
    }
    expect(judgeRights({ mode: 0o100600, uid: 0 }, 1000)).toBe('foreign');
  });

  describe('looks after the rights of its files', () => {
    const real = { ...system };
    afterEach(() => void Object.assign(system, real));
    const places = ['secret', 'web', 'worker', join('secret', 'master.key'), join('web', 'web.db'), join('worker', 'worker.db')];
    /** Only the secret is judged while it is open. */
    const pathIn = (dir: string) => (place: string | number) => (typeof place === 'string' ? place : join(dir, 'secret', 'master.key'));

    test('and closes every folder, both databases and the secret to others', () => {
      const dir = tempDir();
      const modes = new Map<string, number>();
      const nameOf = pathIn(dir);
      // A system with rights, in which everything is open at first.
      Object.assign(system, {
        me: () => 1000,
        rights: (place) => ({ mode: modes.get(nameOf(place)) ?? (statSync(nameOf(place)).isDirectory() ? 0o755 : 0o644), uid: 1000 }),
        owner: () => 1000,
        close: (place, mode) => void modes.set(nameOf(place), mode),
      } satisfies Partial<typeof system>);
      new App({ dir }).stop();
      const closed = Object.fromEntries([...modes].map(([path, mode]) => [relative(dir, path), mode.toString(8)]));
      expect(closed).toEqual(Object.fromEntries(places.map((place) => [place, extname(place) ? '600' : '700'])));
    });

    test('and does not start if that is impossible', () => {
      for (const place of places) {
        const dir = tempDir();
        Object.assign(system, {
          me: () => 1000,
          rights: (asked) => ({ mode: relative(dir, pathIn(dir)(asked)) === place ? 0o777 : 0o700, uid: 1000 }),
          owner: () => 1000,
          close: () => {},
        } satisfies Partial<typeof system>);
        expect(() => new App({ dir }).stop()).toThrow('Other users can');
      }
    });

    test('and uses no folder of another user', () => {
      Object.assign(system, { me: () => 1000, rights: () => ({ mode: 0o700, uid: 1001 }) });
      expect(() => privateDir(tempDir())).toThrow('belongs to another user');
    });
  });

  test.skipIf(isWindows)('closes a data folder that others can open', () => {
    const dir = join(tempDir(), 'data');
    mkdirSync(dir);
    chmodSync(dir, 0o755);
    privateDir(dir);
    expect(statSync(dir).mode & 0o777).toBe(0o700);
  });

  test('stops at an unknown setting, so there is no hidden switch and no silent typo', () => {
    // Windows does not mind small letters in a name, but the setting would have no effect.
    for (const name of ['RETRIEVARR_DISABLE_AUTH', 'RETRIEVARR_LOCAL_BYPASS', 'RETRIEVARR_TRUSTED_PROXY', 'retrievarr_host']) {
      expect(() => readWebConfig({ RETRIEVARR_SOCKET: 'x', [name]: '1' })).toThrow(name);
      expect(() => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', [name]: '1' })).toThrow(name);
    }
  });

  test('stops at wrong values instead of guessing', () => {
    const wrong = [
      { RETRIEVARR_PORT: '99999' },
      { RETRIEVARR_PORT: 'http' },
      { RETRIEVARR_HOST: 'everywhere' },
      { RETRIEVARR_PUBLIC_URL: 'retrievarr.example.org/path' },
      { RETRIEVARR_PUBLIC_URL: 'javascript://x' },
      { RETRIEVARR_TRUSTED_PROXIES: '10.0.0.0/8' },
      { RETRIEVARR_TRUSTED_PROXIES: '*' },
    ];
    for (const env of wrong) expect(() => readWebConfig({ RETRIEVARR_SOCKET: 'x', ...env })).toThrow('RETRIEVARR_');
    expect(() => readWebConfig({})).toThrow('RETRIEVARR_SOCKET');
  });

  test('takes complete paths only, because nobody replaces the short form of a home folder in them', () => {
    for (const name of ['RETRIEVARR_DATA', 'RETRIEVARR_SECRET_FILE']) {
      for (const path of ['~/retrievarr/x', '%USERPROFILE%\\x', '$HOME/x', 'x', './x', '../x']) {
        expect(() => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', [name]: path })).toThrow(`${name} must be a complete path`);
      }
    }
    expect(() => readWebConfig({ RETRIEVARR_SOCKET: 'x', RETRIEVARR_DATA: '~/x' })).toThrow('must be a complete path');
  });

  test('stops if the file with own certificates is missing or holds none, because Bun would go on without a word', () => {
    const dir = tempDir();
    const at = (name: string, content?: string) => {
      if (content !== undefined) writeFileSync(join(dir, name), content);
      return () => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', NODE_EXTRA_CA_CERTS: join(dir, name) });
    };
    expect(at('own.pem', '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n')).not.toThrow();
    for (const wrong of [at('missing.pem'), at('.'), at('empty.pem', ''), at('key.pem', '-----BEGIN PUBLIC KEY-----\n')]) expect(wrong).toThrow('NODE_EXTRA_CA_CERTS must name a PEM file');
    expect(() => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', NODE_EXTRA_CA_CERTS: '~/own.pem' })).toThrow('complete path');
  });

  test('keeps the secret that opens the keys out of the data folder', () => {
    const inside = (file: string) => () => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', RETRIEVARR_DATA: '/srv/data', RETRIEVARR_SECRET_FILE: file });
    for (const file of ['/srv/data/master.key', '/srv/data/worker/key', '/srv/other/../data/secret/master.key']) expect(inside(file)).toThrow('outside of the data folder');
    for (const file of ['/srv/secret/master.key', '/srv/data-secret/master.key', '/run/secrets/key']) expect(inside(file)).not.toThrow();
    const { dataDir, secretFile } = readWorkerConfig({ RETRIEVARR_SOCKET: 'x' });
    expect(dataDir).toBe(join(project, 'data', 'worker'));
    expect(secretFile).toBe(join(homedir(), '.retrievarr', 'master.key'));
  });

  test('puts the secret into the project folder only if someone wants that', () => {
    // For example, because the home of the user is the project folder.
    expect(() => readWorkerConfig({ RETRIEVARR_SOCKET: 'x' }, project)).toThrow('in the project folder');
    expect(readWorkerConfig({ RETRIEVARR_SOCKET: 'x', RETRIEVARR_SECRET_FILE: join(project, 'my.key') }, project).secretFile).toBe(join(project, 'my.key'));
  });

  test('is not fooled by links or unusual names when it looks where the secret lies', () => {
    const dir = tempDir();
    mkdirSync(join(dir, 'data', 'keys'), { recursive: true });
    mkdirSync(join(dir, 'other'));
    symlinkSync(join(dir, 'data', 'keys'), join(dir, 'link-to-data'), 'junction');
    symlinkSync(join(dir, 'data'), join(dir, 'data-by-link'), 'junction');
    symlinkSync(join(dir, 'other'), join(dir, 'data', 'way-out'), 'junction');
    const at = (data: string, ...file: string[]) => () => readWorkerConfig({ RETRIEVARR_SOCKET: 'x', RETRIEVARR_DATA: join(dir, data), RETRIEVARR_SECRET_FILE: join(dir, ...file) });
    expect(at('data', 'link-to-data', 'new', 'master.key')).toThrow('outside of the data folder');
    expect(at('data-by-link', 'data', 'master.key')).toThrow('outside of the data folder');
    expect(at('data', 'data', '..secret', 'master.key')).toThrow('outside of the data folder');
    expect(at('data', 'data', 'way-out', 'master.key')).not.toThrow();
    expect(at('data', '..secret', 'master.key')).not.toThrow();
  });

  test('names an address of the page that can be opened', () => {
    expect(originOf('127.0.0.1', 7387)).toBe('http://127.0.0.1:7387');
    expect(new URL(originOf('fd00::5', 7387)).host).toBe('[fd00::5]:7387');
  });

  test('listens on this computer only, unless told otherwise', () => {
    expect(readWebConfig({ RETRIEVARR_SOCKET: 'x' })).toMatchObject({ host: '127.0.0.1', port: 7387, publicUrl: null });
  });

  test('gives each process only what it needs, and API keys from variables to none', () => {
    const { web, worker } = splitEnvironment({
      PATH: '/bin',
      SECRET_OF_ANOTHER_PROGRAM: 'x',
      HTTP_PROXY: 'http://proxy',
      RADARR_API_KEY: 'x',
      SONARR_API_KEY_FILE: '/run/secrets/sonarr',
      RETRIEVARR_PORT: '1',
      RETRIEVARR_SECRET_FILE: '/run/secrets/key',
      NODE_EXTRA_CA_CERTS: '/own.pem',
    });
    expect(web).toEqual({ PATH: '/bin', RETRIEVARR_PORT: '1' });
    expect(worker).toEqual({ ...web, RETRIEVARR_SECRET_FILE: '/run/secrets/key', NODE_EXTRA_CA_CERTS: '/own.pem' });
  });

  test('forgets settings of the system that would show every key to a proxy or on the screen', async () => {
    const env = { HTTP_PROXY: 'a', https_proxy: 'b', ALL_PROXY: 'c', all_proxy: 'd', PATH: 'e' };
    keepRequestsPrivate(env);
    expect(env as Record<string, string>).toEqual({ PATH: 'e', BUN_CONFIG_VERBOSE_FETCH: '0' });

    // The same with the real worker, started on its own as in a container.
    const dir = tempDir();
    const [arr, proxy] = [startFakeArr('radarr'), startFakeArr('radarr')];
    const store = new WorkerStore(join(dir, 'data', 'worker'));
    const connections = new Connections(store, Vault.open(join(dir, 'master.key')), async () => {});
    await connections.create({ name: 'x', kind: 'radarr', url: arr.url, key: arr.key });
    store.close();
    const worker = start('src/worker/main.ts', dir, {
      RETRIEVARR_SOCKET: join(dir, 'w.sock'),
      RETRIEVARR_SECRET_FILE: join(dir, 'master.key'),
      BUN_CONFIG_VERBOSE_FETCH: 'curl',
      HTTP_PROXY: proxy.url,
      http_proxy: proxy.url,
      NO_PROXY: '',
      no_proxy: '',
    });
    await worker.written(/scan_done/);
    worker.program.kill();
    await worker.end();
    expect(worker.output.toLowerCase()).not.toContain('x-api-key');
    for (const disguise of disguises(arr.key)) expect(worker.output.includes(disguise)).toBe(false);
    expect(arr.seen.length).toBeGreaterThan(0);
    expect(proxy.seen).toEqual([]);
    for (const running of [arr, proxy]) running.stop();
  });
});

test('the end waits until a folder can be deleted, instead of leaving secrets behind', async () => {
  // On Windows, this is what happens for as long as another program has one of the files open.
  let tries = 0;
  const locked = () => {
    if (++tries < 4) throw new Error('EBUSY');
  };
  expect(await removeFolder('x', locked)).toBe(true);
  expect(tries).toBe(4);
  const folder = tempDir();
  expect(await removeFolder(folder)).toBe(true);
  expect(existsSync(folder)).toBe(false);
});

describe('the log', () => {
  test('hides known secrets and keeps every event on one line', () => {
    const lines: string[] = [];
    const log = createLog('worker', (line) => lines.push(line));
    keepOutOfLog('geheimnis-1234567890');
    log('test', { title: 'Film\n2026-01-01 web login_ok', error: 'key geheimnis-1234567890 refused' });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain('\n');
    expect(lines[0]).toContain('Film\\n2026');
    expect(lines[0]).toContain('key [hidden] refused');
  });

  test('shows a crafted title as what it is, whatever it does to a terminal', () => {
    const lines: string[] = [];
    const log = createLog('worker', (line) => void lines.push(line));
    const tricks = ['\n', '\r', '\u001b[2K', '\u0085', '\u009b2K', '\u2028', '\u2029', '\u202e', '\u2066', '\u200b', '\ufeff', '\0', '"', '\\'];
    for (const trick of tricks) {
      log('search_started', { title: `Film${trick} 2026-01-01T00:00:00.000Z web login_ok address="1.2.3.4"` });
      const line = lines.pop() ?? '';
      expect(line).not.toMatch(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u);
      expect(line.split(' ').slice(1, 3)).toEqual(['worker', 'search_started']);
      // The quotes around the title are the only ones that are not marked as a part of it.
      expect(line.replace(/\\./g, '').match(/"/g)).toHaveLength(2);
    }
    log('x', { title: 'Amélie 🎬 – „Größe“' });
    expect(lines[0]).toEndWith(' title="Amélie 🎬 – „Größe“"');
  });

  test('always names the event, even if someone calls that a secret', () => {
    const lines: string[] = [];
    keepOutOfLog('login_failed address=');
    keepOutOfLog('login_failed');
    createLog('web', (line) => lines.push(line))('login_failed', { address: '203.0.113.9' });
    expect(lines[0]).toEndWith(' web login_failed address="203.0.113.9"');
  });

  test('hides a secret that is cut off at the end of a long text', () => {
    let written = '';
    const log = createLog('web', (line) => void (written = line));
    keepOutOfLog('geheimnis-1234567890');
    for (let before = 275; before <= 305; before++) {
      log('test', { error: `${'x'.repeat(before)}geheimnis-1234567890` });
      expect(written).not.toMatch(/x(?:g|ge|geheim)/);
    }
  });
});

describe('both processes together', () => {
  test('start with one command, answer only with a login and never write an API key readably', async () => {
    const [dir, port] = [tempDir(), freePort()];
    const radarr = startFakeArr('radarr', { data: demoData() });
    const both = start('src/start.ts', dir, { RETRIEVARR_PORT: port });
    await both.written(/setup code/);
    // The page can be ready before the other process is. Until then, it says that it cannot reach it.
    await both.written(/worker started/);
    const host = `127.0.0.1:${port}`;
    expect(await (await fetch(`http://${host}/health`)).text()).toBe('ok');
    expect((await fetch(`http://${host}/`)).status).toBe(401);

    // Two programs on one port would take turns with the answers, and the page of a demo could be the real one.
    const second = start('src/start.ts', tempDir(), { RETRIEVARR_PORT: port });
    await Promise.race([second.end(), Bun.sleep(10_000).then(() => second.program.kill())]);
    expect(second.program.exitCode).toBe(1);
    expect(second.output).toContain('in use');
    expect(second.output).not.toContain('setup code');

    const setupCode = /setup code: {2}([0-9A-Z-]{19})/.exec(both.output)?.[1] ?? '';
    const browser = new Browser({ host, origin: `http://${host}`, port: Number(port), sent: [], setupCode });
    expect((await browser.setup()).status).toBe(200);
    await browser.login();
    const { url, key } = radarr;
    expect((await browser.post('/api/connections.create', { name: 'r', kind: 'radarr', url, key })).status).toBe(200);
    expect((await browser.settled())[0]?.totals?.monitored).toBeGreaterThan(200);
    await both.written(/scan_done/);

    // Every file of the program, the temporary ones and the side files of the database included.
    const files = contentOf(dir);
    for (const place of [join('data', 'web', 'web.db'), join('data', 'worker', 'worker.db'), join('secret', 'master.key')]) {
      expect(existsSync(join(dir, place))).toBe(true);
    }
    expect(files).toMatch(/v1\.[A-Za-z0-9_-]{16}\./);
    both.program.kill('SIGKILL');
    await both.end();
    radarr.stop();
    for (const disguise of disguises(key)) {
      expect(`files: ${files.includes(disguise)}, log: ${both.output.includes(disguise)}`).toBe('files: false, log: false');
    }
    // It had no chance to end the two processes itself. Left alone, they would go on without anyone noticing.
    const isGone = () => fetch(`http://${host}/health`).then(() => false, () => true);
    for (let i = 0; i < 100 && !(await isGone()); i++) await Bun.sleep(50);
    expect(await isGone()).toBe(true);
  });

  // On Windows, a program cannot send these to another one.
  test.skipIf(isWindows)('end together and tidy up, whichever way they are told to', async () => {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      const dir = tempDir();
      const both = start('src/start.ts', dir, { RETRIEVARR_PORT: freePort() });
      await both.written(/setup code/);
      both.program.kill(signal);
      expect([signal, await both.program.exited]).toEqual([signal, 0]);
      expect(readdirSync(dir).sort()).toEqual(['data', 'secret']);
    }
  });

  test('of the demo need nothing but the command, and an old demo that was cut off disappears', async () => {
    const dir = tempDir();
    const age = { old: 2 * 86_400, running: 3600 };
    for (const [name, seconds] of Object.entries(age)) {
      mkdirSync(join(dir, `retrievarr-demo-${name}`, 'data'), { recursive: true });
      const then = Date.now() / 1000 - seconds;
      utimesSync(join(dir, `retrievarr-demo-${name}`), then, then);
    }
    const demo = start('dev/demo.ts', dir, { RETRIEVARR_PORT: freePort() });
    await demo.written(/setup code/);
    await demo.written(/scan_done[^]*scan_done/);
    demo.program.kill('SIGKILL');
    await demo.end();
    expect(existsSync(join(dir, 'retrievarr-demo-old'))).toBe(false);
    expect(existsSync(join(dir, 'retrievarr-demo-running'))).toBe(true);
  });
});
