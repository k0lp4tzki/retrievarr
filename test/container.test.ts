/** The two containers: who may start as what, what must be mounted, and what happens when rights change. */
import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkMounts,
  checkRights,
  GROUP,
  isHealthy,
  missingProtection,
  mountPoints,
  ownRole,
  repairOf,
  USERS,
  watch,
  webConfig,
  workerConfig,
  type Places,
  type Role,
} from '../src/container.ts';
import { StartError, system } from '../src/shared/guard.ts';
import { COMMANDS, FOR_EVERY_VERSION, Refused, VERSION, VERSION_HEADER } from '../src/shared/protocol.ts';
import { resetLogin } from '../src/reset-login.ts';
import { reachableAt } from '../src/web/net.ts';
import { OtherWorkerVersion, WorkerClient, WorkerGone } from '../src/web/worker-client.ts';
import type { Handlers } from '../src/worker/handlers.ts';
import { runWorker } from '../src/worker/main.ts';
import { nobodyListens, requireFreeSocket, serveCommands } from '../src/worker/server.ts';
import { signedIn, tempDir } from './app.ts';

const real = { ...system };
const ends: (() => void)[] = [];
afterEach(() => {
  Object.assign(system, real);
  for (const end of ends.splice(0)) end();
});

const handlers = { 'search.stop': () => ({ changed: true }), 'search.resume': () => { throw new Refused('not_checked'); }, 'scan.start': () => ({}) } as unknown as Handlers;
const until = async (done: () => boolean) => {
  for (let i = 0; i < 300 && !done(); i++) await Bun.sleep(10);
  expect(done()).toBe(true);
};
const messageOf = (work: () => unknown): string => {
  try {
    work();
  } catch (error) {
    expect(error).toBeInstanceOf(StartError);
    return (error as Error).message;
  }
  return '';
};

/** Folders as on the server, and rights as Linux would have them. */
function server() {
  const dir = tempDir();
  const places: Places = { data: join(dir, 'data'), secret: join(dir, 'secret'), run: join(dir, 'run') };
  for (const place of Object.values(places)) mkdirSync(place);
  const rights = new Map<string, { mode: number; uid: number; gid?: number }>();
  const as = (role: Role) =>
    Object.assign(system, {
      me: () => USERS[role],
      group: () => GROUP,
      rights: (place) => {
        if (typeof place === 'string' && !existsSync(place)) throw Object.assign(new Error('gone'), { code: 'ENOENT' });
        return rights.get(String(place)) ?? (place === places.run ? { mode: 0o40710, uid: USERS.worker, gid: GROUP } : { mode: 0o700, uid: USERS[role] });
      },
      owner: () => USERS[role],
      close: () => {},
    } satisfies Partial<typeof system>);
  return { places, rights, as };
}

describe('a container', () => {
  test('has the role of its user and of nobody else', () => {
    for (const [uid, role] of [[USERS.web, 'web'], [USERS.worker, 'worker']] as const) {
      Object.assign(system, { me: () => uid, group: () => GROUP });
      expect(ownRole()).toBe(role);
      // Docker takes the group of root if --user names none.
      for (const group of [0, 100, undefined]) {
        Object.assign(system, { group: () => group });
        expect(ownRole).toThrow(`not as ${uid}:${group ?? '?'}`);
      }
    }
    Object.assign(system, { group: () => GROUP });
    Object.assign(system, { me: () => 0 });
    expect(ownRole).toThrow('Refusing to run as root');
    for (const uid of [99, 1000, GROUP, undefined]) {
      Object.assign(system, { me: () => uid });
      expect(ownRole).toThrow('has to run as 47381:47380 for the page or 47382:47380 for the worker');
    }
    expect(USERS.web).not.toBe(USERS.worker);
  });

  test('has fixed places, and takes only the settings that belong to its role', () => {
    const { places } = server();
    expect(webConfig({ RETRIEVARR_PUBLIC_URL: 'https://r.example.org', RETRIEVARR_TRUSTED_PROXIES: '10.0.0.2' }, places)).toEqual({
      dataDir: places.data,
      socket: join(places.run, 'worker.sock'),
      host: '0.0.0.0',
      port: 7387,
      publicUrl: new URL('https://r.example.org'),
      trustedProxies: ['10.0.0.2'],
      workerUser: USERS.worker,
    });
    expect(workerConfig({}, places)).toEqual({ dataDir: places.data, secretFile: join(places.secret, 'master.key'), socket: join(places.run, 'worker.sock') });
    for (const name of ['RETRIEVARR_DATA', 'RETRIEVARR_SOCKET', 'RETRIEVARR_SECRET_FILE', 'RETRIEVARR_HOST', 'RETRIEVARR_PORT']) {
      expect(() => webConfig({ [name]: '/x' }, places)).toThrow(`${name} cannot be set`);
      expect(() => workerConfig({ [name]: '/x' }, places)).toThrow(`${name} cannot be set`);
      // Unraid passes on fields that were left empty.
      expect(() => webConfig({ [name]: ' ' }, places)).not.toThrow();
    }
    expect(() => workerConfig({ RETRIEVARR_PUBLIC_URL: 'https://r.example.org' }, places)).toThrow('cannot be set');
    expect(() => webConfig({ RETRIEVARR_NO_LOGIN: '1' }, places)).toThrow('Unknown setting');
    expect(() => workerConfig({ NODE_EXTRA_CA_CERTS: '/missing.pem' }, places)).toThrow('NODE_EXTRA_CA_CERTS');
  });

  const line = (path: string, options = 'rw,relatime') => `36 35 98:0 /x ${path} ${options} master:1 - ext4 /dev/root rw`;
  const [data, run, secret] = [line('/data'), line('/run/retrievarr'), line('/secret')];

  test('does not start without its folders, and the page not with the secret', () => {
    const check = (role: Role, ...lines: string[]) => messageOf(() => checkMounts(role, [line('/'), ...lines, ''].join('\n')));
    expect(check('web', data, run)).toBe('');
    expect(check('worker', data, run, secret)).toBe('');
    expect(check('web', run)).toContain('Nothing is mounted at /data');
    expect(check('web', data)).toContain('Nothing is mounted at /run/retrievarr');
    expect(check('worker', data, run)).toContain('Nothing is mounted at /secret');
    for (const path of ['/secret', '/secret/master.key', '/secret/deeper']) {
      expect(check('web', data, run, line(path))).toContain('/secret must not be mounted');
    }
    // Something else that only begins with the same letters.
    expect(check('web', data, run, line('/secrets'))).toBe('');
    expect(mountPoints(line('/with\\040blank'))).toEqual(['/with blank']);
  });

  test('says which of its protections are missing', () => {
    const status = (caps: string, privileges: string) => `Name:\tbun\nCapEff:\t0000000000000000\nCapBnd:\t${caps}\nNoNewPrivs:\t${privileges}\n`;
    expect(missingProtection(line('/', 'ro,relatime'), status('0000000000000000', '1'))).toEqual([]);
    expect(missingProtection(line('/'), status('00000000a80425fb', '0'))).toEqual(['--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges']);
    // The last one lies on top. And "ro" has to be a word of its own.
    expect(missingProtection(`${line('/', 'ro')}\n${line('/', 'rw,errors=remount-ro')}`, status('0', '1'))).toEqual(['--read-only']);
    expect(missingProtection('', '')).toHaveLength(3);
  });

  test('starts with a new folder, whatever its rights, as long as it is its own', () => {
    const { places, rights, as } = server();
    as('worker');
    rights.set(places.data, { mode: 0o40777, uid: USERS.worker });
    expect(() => checkRights('worker', places)).not.toThrow();
    // Files that are none of ours do not matter.
    writeFileSync(join(places.data, 'note.txt'), '');
    rights.set(join(places.data, 'note.txt'), { mode: 0o666, uid: 99 });
    expect(() => checkRights('worker', places)).not.toThrow();
  });

  test('names the command for a folder that Unraid or Docker has created', () => {
    const { places, rights, as } = server();
    for (const role of ['web', 'worker'] as const) {
      as(role);
      for (const uid of [0, 99]) {
        rights.set(places.data, { mode: 0o40777, uid });
        const message = messageOf(() => checkRights(role, places));
        expect(message).toContain('Before the first start');
        expect(message).toContain(repairOf(role, places.data, `${role}.db`));
      }
    }
    const find = (place: string) => `P=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "${place}"}}{{.Source}}{{end}}{{end}}' retrievarr-worker) && [ -n "$P" ] && chown 47382:47380 "$P"`;
    // Only the folder itself and the own files: whoever runs this is root, and the folder may be the wrong one.
    expect(repairOf('worker', '/data', 'worker.db')).toBe(
      `${find('/data')} && chmod 700 "$P" && find "$P" -maxdepth 1 ! -type l -name 'worker.db*' -exec chown 47382:47380 {} + -exec chmod u=rwX,go= {} +`,
    );
    expect(repairOf('worker', '/run/retrievarr', null)).toBe(`${find('/run/retrievarr')} && chmod 710 "$P"`);
  });

  test('takes a folder with foreign things in it for the wrong one, and offers no command', () => {
    const { places, rights, as } = server();
    // The whole appdata, or the folder above the right one.
    for (const name of ['plex', 'worker']) mkdirSync(join(places.data, name));
    for (const role of ['web', 'worker'] as const) {
      as(role);
      rights.set(places.data, { mode: 0o40777, uid: 99 });
      const message = messageOf(() => checkRights(role, places));
      expect(message).toContain('looks like the wrong folder');
      expect(message).not.toContain('chown');
    }
  });

  test('does not call a folder new if it cannot look into it', () => {
    const { places, rights, as } = server();
    // Something that cannot be listed.
    const closed = { ...places, data: join(places.data, 'file') };
    writeFileSync(closed.data, '');
    for (const role of ['web', 'worker'] as const) {
      as(role);
      for (const uid of [99, USERS[role]]) {
        rights.set(closed.data, { mode: 0o40700, uid });
        const message = messageOf(() => checkRights(role, closed));
        expect(message).toContain('If Retrievarr has run with this folder before, others may have been able');
        expect(message).toContain('chown');
        expect(message).not.toContain('Before the first start');
      }
    }
  });

  test('of the worker ends if the page and its emergency stop could no longer get through', () => {
    const { places, rights, as } = server();
    const ways = [{ mode: 0o40777, uid: 99, gid: 100 }, { mode: 0o40770, uid: USERS.worker, gid: GROUP }, { mode: 0o40700, uid: USERS.worker, gid: GROUP }, { mode: 0o40710, uid: USERS.worker, gid: 0 }];
    for (const way of ways) {
      rights.set(places.run, way);
      as('worker');
      expect(messageOf(() => checkRights('worker', places))).toContain('chmod 710');
      // The page stays, so that it can say that the worker is gone.
      as('web');
      expect(() => checkRights('web', places)).not.toThrow();
    }
  });

  test('never offers to take the folder of the other one', () => {
    const { places, rights, as } = server();
    for (const [role, other] of [['web', 'worker'], ['worker', 'web']] as const) {
      as(role);
      rights.set(places.data, { mode: 0o40700, uid: USERS[other] });
      const message = messageOf(() => checkRights(role, places));
      expect(message).toContain('needs one of its own');
      expect(message).not.toContain('chown');
    }
  });

  test('stops at every single file and folder that others can open, and says what that may have meant', () => {
    const { places, rights, as } = server();
    const files = { data: ['worker.db', 'worker.db-journal'], secret: ['master.key'] };
    for (const name of files.data) writeFileSync(join(places.data, name), '');
    for (const name of files.secret) writeFileSync(join(places.secret, name), '');
    as('worker');
    expect(() => checkRights('worker', places)).not.toThrow();
    const everything = [places.data, places.secret, ...files.data.map((name) => join(places.data, name)), join(places.secret, 'master.key')];
    for (const path of everything) {
      for (const wrong of [{ mode: 0o777, uid: 99 }, { mode: 0o740, uid: USERS.worker }, { mode: 0o704, uid: USERS.worker }]) {
        rights.set(path, wrong);
        const message = messageOf(() => checkRights('worker', places));
        expect(message).toContain(`${path} belongs to another user or is open to others`);
        expect(message).toContain('Others may have been able to read or change it');
        rights.delete(path);
      }
    }
    as('web');
    writeFileSync(join(places.data, 'web.db'), '');
    rights.set(join(places.data, 'web.db'), { mode: 0o666, uid: 99 });
    expect(messageOf(() => checkRights('web', places))).toContain('Also reset the login');
  });

  test('does not stumble over a side file that is gone a moment later', () => {
    const { places, as } = server();
    writeFileSync(join(places.data, 'worker.db'), '');
    writeFileSync(join(places.data, 'worker.db-journal'), '');
    as('worker');
    const { rights } = system;
    Object.assign(system, { rights: (place: string) => (place.endsWith('-journal') && rmSync(place), rights(place)) });
    expect(() => checkRights('worker', places)).not.toThrow();
  });

  test('ends as soon as a check fails while it is running, and only once', async () => {
    let isFine = true;
    let checks = 0;
    let ended = 0;
    const lines: string[] = [];
    ends.push(watch(() => {
      checks++;
      if (!isFine) throw new StartError('open to others');
    }, () => void ended++, 10, (text) => void lines.push(text)));
    await until(() => checks > 2);
    expect(ended).toBe(0);
    isFine = false;
    await until(() => ended > 0);
    const before = checks;
    await Bun.sleep(60);
    expect([ended, checks, lines]).toEqual([1, before, ['open to others']]);
  });

  test('is told apart from one that does not answer', async () => {
    const socket = join(tempDir(), 'w.sock');
    expect(await isHealthy('worker', { socket })).toBe(false);
    const worker = serveCommands(socket, handlers, () => {});
    ends.push(() => worker.stop());
    expect(await isHealthy('worker', { socket })).toBe(true);
    const { app } = await signedIn();
    expect(await isHealthy('web', { port: app.port })).toBe(true);
    // Docker hands on a proxy from its settings to every container.
    process.env.HTTP_PROXY = process.env.http_proxy = 'http://127.0.0.1:9';
    expect(await isHealthy('web', { port: app.port })).toBe(true);
    // The page says itself that the worker is gone. To call it ill would hide that.
    app.stopWorker();
    expect(await isHealthy('web', { port: app.port })).toBe(true);
    app.stop();
    expect(await isHealthy('web', { port: app.port })).toBe(false);
  });

  test('refuses to start with anything but its few words', async () => {
    for (const words of [[], ['both'], ['web', 'worker']]) {
      const program = Bun.spawnSync([process.execPath, 'src/container.ts', ...words], { cwd: join(import.meta.dir, '..') });
      expect([words, program.exitCode]).toEqual([words, 1]);
      expect(program.stderr.toString()).toContain('Say what to start');
    }
  });

  test('of the page can reset a forgotten password', async () => {
    const { app } = await signedIn();
    app.stop();
    expect(resetLogin(join(app.dir, 'web'), '')).toMatch(/setup code: {2}[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
    expect(() => resetLogin(tempDir(), 'Look there.')).toThrow(/Nothing was reset.* Look there\.$/);
  });

  test('can be stopped while it is still starting', () => {
    const script = "const { boot } = await import('./src/shared/boot.ts'); setTimeout(() => process.exit(7), 5000); await boot(() => { setTimeout(() => process.emit('SIGTERM'), 50); return new Promise(() => {}); });";
    const program = Bun.spawnSync([process.execPath, '-e', script], { cwd: join(import.meta.dir, '..') });
    expect([program.exitCode, program.stderr.toString()]).toEqual([0, '']);
  });

  test('does not call its own address the one of the server', () => {
    for (const host of ['0.0.0.0', '::']) expect(reachableAt(host, 7387)).toBe('http://IP-ADDRESS-OF-THE-SERVER:7387');
    expect(reachableAt('10.0.0.5', 7387)).toBe('http://10.0.0.5:7387');
  });
});

describe('page and worker as two users', () => {
  test('meet in the folder of the worker, and in no other', async () => {
    const socket = join(tempDir(), 'w.sock');
    const worker = serveCommands(socket, handlers, () => {});
    ends.push(() => worker.stop());
    const seenBy = (me: number, uid: number, mode = 0o40710) => Object.assign(system, { me: () => me, rights: () => ({ mode, uid }), owner: () => uid });
    const page = new WorkerClient(socket, undefined, USERS.worker);
    seenBy(USERS.web, USERS.worker);
    expect(await page.run('search.stop', {})).toEqual({ changed: true });
    // Also not in one of its own: then the page itself, or whoever has taken it over, would be the worker.
    for (const uid of [USERS.web, 99, 0]) {
      seenBy(USERS.web, uid);
      await expect(page.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    }
    seenBy(USERS.web, USERS.worker, 0o40730);
    await expect(page.run('search.stop', {})).rejects.toBeInstanceOf(WorkerGone);
    // Without containers, it stays the own user.
    seenBy(1000, 1000);
    expect(await new WorkerClient(socket).run('search.stop', {})).toEqual({ changed: true });
  });

  test('the worker opens no socket in a folder of someone else, not even at the start', () => {
    const folder = tempDir();
    Object.assign(system, { me: () => USERS.worker, rights: () => ({ mode: 0o40777, uid: 99 }), owner: () => 99 });
    expect(() => serveCommands(join(folder, 'w.sock'), handlers, () => {})).toThrow('belongs to another user');
    expect(existsSync(join(folder, 'w.sock'))).toBe(false);
  });

  test('with different versions, only the emergency stop goes through, both ways round', async () => {
    const socket = join(tempDir(), 'w.sock');
    let scans = 0;
    const worker = serveCommands(socket, { ...handlers, 'scan.start': () => { scans++; return {}; } } as unknown as Handlers, () => {});
    ends.push(() => worker.stop());
    const ask = async (command: string, version?: string) =>
      (await fetch('http://worker/', { unix: socket, method: 'POST', headers: version ? { [VERSION_HEADER]: version } : {}, body: JSON.stringify({ command, input: {} }) }));
    for (const version of ['0.2.9', '0.30.0', undefined]) {
      expect((await ask('scan.start', version)).status).toBe(426);
      expect(await (await ask('search.stop', version)).json()).toEqual({ changed: true });
    }
    expect(scans).toBe(0);
    expect((await ask('scan.start', VERSION)).status).toBe(200);
    expect(scans).toBe(1);

    // A newer worker, asked by this page.
    const newer = join(tempDir(), 'w.sock');
    const other = Bun.serve({
      unix: newer,
      fetch: async (request) => (((await request.json()) as { command: string }).command === 'search.stop' ? Response.json({ changed: false, more: 1 }) : new Response(null, { status: 426 })),
    });
    ends.push(() => void other.stop(true));
    const log: string[] = [];
    const page = new WorkerClient(newer, (event) => void log.push(event));
    await expect(page.run('scan.start', {})).rejects.toBeInstanceOf(OtherWorkerVersion);
    expect(await page.run('search.stop', {})).toEqual({ changed: false });
    expect(log).toEqual([]);
  });

  test('the form of the emergency stop never changes, because an older page has to be able to press it', () => {
    expect(FOR_EVERY_VERSION).toBe('search.stop');
    expect(VERSION_HEADER).toBe('X-Retrievarr-Version');
    expect(COMMANDS[FOR_EVERY_VERSION].input({}, 'input')).toEqual({});
    expect(COMMANDS[FOR_EVERY_VERSION].output({ changed: true }, 'output')).toEqual({ changed: true });
  });
});

describe('two workers with one socket', () => {
  test('are impossible: the second one does not start, and the first one keeps its socket', async () => {
    const dir = tempDir();
    const socket = join(dir, 'w.sock');
    const config = (name: string) => ({ dataDir: join(dir, name), secretFile: join(dir, `${name}-secret`, 'master.key'), socket });
    const first = await runWorker(config('one'));
    ends.push(() => first.stop());
    await expect(runWorker(config('two'))).rejects.toThrow('Another worker is running already');
    expect(await new WorkerClient(socket).run('search.stop', {})).toEqual({ changed: true });
    expect(existsSync(join(dir, 'two'))).toBe(false);
  });

  test('a socket left over from a crash is recognized on every system, and nothing else is taken for one', () => {
    // As Bun reports it on Linux and on Windows.
    expect(nobodyListens(new TypeError('ECONNREFUSED: Was there a typo in the url or port?'))).toBe(true);
    for (const code of ['ECONNREFUSED', 'ConnectionRefused', 'FailedToOpenSocket']) expect(nobodyListens(Object.assign(new Error('no'), { code }))).toBe(true);
    for (const code of ['ConnectionClosed', 'ECONNRESET', 'EACCES', 'TimeoutError']) expect(nobodyListens(Object.assign(new Error('no'), { code }))).toBe(false);
    for (const other of [new DOMException('The operation timed out.', 'TimeoutError'), null, undefined]) expect(nobodyListens(other)).toBe(false);
  });

  test('one that hangs or hangs up counts as well, one that has crashed does not', async () => {
    const dir = tempDir();
    const at = (name: string) => join(dir, name);
    await expect(requireFreeSocket(at('none'))).resolves.toBeUndefined();
    const silent = Bun.listen({ unix: at('silent'), socket: { data() {} } });
    const rude = Bun.listen({ unix: at('rude'), socket: { open: (caller) => void caller.end(), data() {} } });
    ends.push(() => silent.stop(true), () => rude.stop(true));
    await expect(requireFreeSocket(at('silent'), 200)).rejects.toThrow('Another worker');
    await expect(requireFreeSocket(at('rude'), 200)).rejects.toThrow('Another worker');
    const crashed = Bun.spawn([process.execPath, '-e', `Bun.serve({ unix: ${JSON.stringify(at('old'))}, fetch: () => new Response() }); console.log('up'); setInterval(() => {}, 1000)`], { stdout: 'pipe' });
    await crashed.stdout.getReader().read();
    crashed.kill('SIGKILL');
    await crashed.exited;
    expect(existsSync(at('old'))).toBe(true);
    await expect(requireFreeSocket(at('old'))).resolves.toBeUndefined();
    // Windows does not even let anyone look at such a file. There, every start has a folder of its own.
    if (process.platform === 'win32') return;
    const server = serveCommands(at('old'), handlers, () => {});
    ends.push(() => server.stop());
    expect(await new WorkerClient(at('old')).run('search.stop', {})).toEqual({ changed: true });
  });

  test('if it happens all the same, the one that nobody can stop any more ends itself', async () => {
    const socket = join(tempDir(), 'w.sock');
    const log: string[] = [];
    let left = 0;
    let identity: string | null = 'first';
    Object.assign(system, { identity: () => identity });
    const first = serveCommands(socket, handlers, (event) => void log.push(event), 10, () => void left++);
    ends.push(() => first.stop());
    await Bun.sleep(60);
    // The system does not say, which is no reason to end.
    identity = null;
    await Bun.sleep(60);
    expect([left, log]).toEqual([0, []]);
    identity = 'second';
    await until(() => left > 0);
    await Bun.sleep(60);
    // The file is the way to the other one now.
    expect([left, log, existsSync(socket)]).toEqual([1, ['socket_taken'], true]);
  });
});

test('the page of the login names a command that exists, and the one for Docker as well', () => {
  const read = (path: string) => readFileSync(join(import.meta.dir, '..', path), 'utf8');
  const script = read('src/web/public/login.js');
  expect(script).toContain("'bun run reset-login'");
  expect(JSON.parse(read('package.json')).scripts['reset-login']).toBe('bun src/reset-login.ts');
  expect(script).toContain("'docker exec retrievarr bun src/container.ts reset-login'");
});
