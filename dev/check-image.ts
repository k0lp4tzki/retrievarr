/**
 * Starts the finished image the way users do, with compose.yaml and with the templates for Unraid, and then
 * attacks it. Needs Linux with Docker, and sudo to give folders to other users. The image has to exist
 * under the name in compose.yaml: docker build -t ghcr.io/k0lp4tzki/retrievarr:<version> .
 */
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { GROUP, NAMES, USERS, type Role } from '../src/container.ts';
import { VERSION } from '../src/shared/protocol.ts';
import { readTemplate, setupCommand } from './templates.ts';

const PROJECT = resolve(import.meta.dir, '..');
const IMAGE = `ghcr.io/k0lp4tzki/retrievarr:${VERSION}`;
const PAGE = 'http://127.0.0.1:7387';
const ACCOUNT = { name: 'tester', password: 'a long sentence for tests 42' };
const KEY = 'c0ffee'.repeat(5) + '42';
const APP = 'stand-in-radarr';
const ROLES = ['web', 'worker'] as const;
const VOLUMES = ['retrievarr-secret', 'retrievarr-run'];
const home = mkdtempSync(join(tmpdir(), 'retrievarr-image-'));

interface Result {
  code: number;
  out: string;
}

async function run(command: readonly string[], cwd = home): Promise<Result> {
  const child = Bun.spawn([...command], { cwd, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
  const [out, errors, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { code, out: out + errors };
}

async function must(...command: string[]): Promise<string> {
  const { code, out } = await run(command);
  if (code !== 0) throw new Error(`${command.join(' ')} ended with ${code}:\n${out}`);
  return out;
}

const docker = (...words: string[]) => must('docker', ...words);
const compose = (...words: string[]) => docker('compose', ...words);
const logs = async (name: string) => (await run(['docker', 'logs', name])).out;

function claim(what: string, isTrue: boolean, more: unknown = ''): void {
  if (!isTrue) throw new Error(`Not true: ${what}\n${typeof more === 'string' ? more : JSON.stringify(more, null, 1)}`);
  console.log(`✔ ${what}`);
}

async function until(what: string, isDone: () => Promise<boolean>, seconds = 60): Promise<void> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await Bun.sleep(500)) if (await isDone()) return claim(what, true);
  claim(what, false, `not within ${seconds} seconds\n${(await Promise.all(ROLES.map((role) => logs(NAMES[role])))).join('\n---\n')}`);
}

const inspect = async (name: string) => JSON.parse(await docker('inspect', name))[0];
/** Asks the program itself. What Docker knows about its health can be minutes old. */
const answers = async (role: Role, ...options: string[]) => (await run(['docker', 'exec', ...options, NAMES[role], 'bun', 'src/container.ts', 'health'])).code === 0;
const isUp = async (role: Role) => (await inspect(NAMES[role])).State.Health?.Status === 'healthy';
const bothUp = () => until('both containers are healthy', async () => (await isUp('web')) && (await isUp('worker')), 90);

/** What Docker has really made of the options, and what the program itself has noticed. */
async function checkProtection(role: Role): Promise<void> {
  const { Config, HostConfig, Mounts } = await inspect(NAMES[role]);
  const found = {
    user: Config.User,
    readOnly: HostConfig.ReadonlyRootfs,
    privileged: HostConfig.Privileged,
    dropped: HostConfig.CapDrop,
    added: HostConfig.CapAdd ?? [],
    security: (HostConfig.SecurityOpt as string[]).map((option) => option.replace('=', ':')),
    processes: HostConfig.PidsLimit,
    temporary: HostConfig.Tmpfs,
    ports: Object.keys(HostConfig.PortBindings ?? {}),
    mounts: (Mounts as { Destination: string; RW: boolean }[]).map(({ Destination, RW }) => `${Destination} ${RW ? 'rw' : 'ro'}`).sort(),
  };
  const wanted = {
    user: `${USERS[role]}:${GROUP}`,
    readOnly: true,
    privileged: false,
    dropped: ['ALL'],
    added: [],
    security: ['no-new-privileges:true'],
    processes: 256,
    temporary: { '/tmp': 'rw,noexec,nosuid,nodev,size=16m' },
    ports: role === 'web' ? ['7387/tcp'] : [],
    mounts: role === 'web' ? ['/data rw', '/run/retrievarr ro'] : ['/data rw', '/run/retrievarr rw', '/secret rw'],
  };
  claim(`"${NAMES[role]}" has every protection`, Bun.deepEquals(found, wanted), { found, wanted });
  claim(`"${NAMES[role]}" misses none itself`, !(await logs(NAMES[role])).includes('less_protected'), await logs(NAMES[role]));
}

class Page {
  #headers: Record<string, string> = { Origin: PAGE, 'Content-Type': 'application/json' };

  // biome-ignore lint/suspicious/noExplicitAny: answers are inspected freely
  async post(name: string, body: unknown = {}): Promise<{ status: number; json: any; cookie: string | null }> {
    const response = await fetch(`${PAGE}/api/${name}`, { method: 'POST', headers: this.#headers, body: JSON.stringify(body) });
    return { status: response.status, json: await response.json().catch(() => null), cookie: response.headers.get('set-cookie') };
  }

  async login(): Promise<number> {
    const { status, json, cookie } = await this.post('login', ACCOUNT);
    if (status === 200) this.#headers = { ...this.#headers, 'X-Retrievarr-Token': json.token, Cookie: cookie?.split(';', 1)[0] ?? '' };
    return status;
  }

  /** With the code from the log of the page. */
  async setup(): Promise<void> {
    const code = [...(await logs(NAMES.web)).matchAll(/setup code: {2}([0-9A-Z-]{19})/g)].at(-1)?.[1];
    const { status } = await this.post('setup', { code, ...ACCOUNT });
    claim('an account can be created with the code from the log', status === 200 && (await this.login()) === 200, String(status));
  }
}

/** A Radarr that the worker finds at 127.0.0.1, because it shares its network. */
async function startApp(): Promise<void> {
  await run(['docker', 'rm', '-f', APP]);
  const script = `const { startFakeArr } = await import('./dev/fake-arr.ts'); const { demoData } = await import('./dev/sample.ts'); startFakeArr('radarr', { port: 7878, key: '${KEY}', data: demoData() });`;
  await docker('run', '-d', '--name', APP, '--network', `container:${NAMES.worker}`, '--user', '1000:1000', '-v', `${PROJECT}:/repo:ro`, '-w', '/repo', '--entrypoint', 'bun', IMAGE, '--no-install', '-e', script);
}

/** Tries something in the image, and names the error for each attempt, or "done". */
async function attempts(where: string[], tries: Record<string, string>): Promise<Record<string, string>> {
  const script = `const fs = require('node:fs'); const found = {}; for (const [name, work] of Object.entries({ ${Object.entries(tries).map(([name, code]) => `${JSON.stringify(name)}: () => ${code}`).join(', ')} })) { try { work(); found[name] = 'done'; } catch (error) { found[name] = error.code ?? String(error); } } console.log(JSON.stringify(found));`;
  return JSON.parse(await docker(...where, '--no-install', '-e', script));
}
const inPage = ['exec', NAMES.web, 'bun'];
const asUser = (user: string, ...mounts: string[]) => ['run', '--rm', '--user', user, ...mounts.flatMap((mount) => ['-v', mount]), '--entrypoint', 'bun', IMAGE];

const data = (role: Role) => join(home, 'data', role);
const PROTECTED = ['--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges:true', '--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m'];
/** Starts one more container that is expected to refuse, and returns what it says. */
async function refused(role: Role, ...mounts: string[]): Promise<string> {
  const { code, out } = await run(['timeout', '30', 'docker', 'run', '--rm', `--user=${USERS[role]}:${GROUP}`, ...PROTECTED, ...mounts.flatMap((mount) => ['-v', mount]), IMAGE, role]);
  return code === 1 ? out : `(ended with ${code})\n${out}`;
}

async function checkThatNothingIsThere(): Promise<void> {
  const [containers, volumes] = [await docker('ps', '--all', '--format', '{{.Names}}'), await docker('volume', 'ls', '--format', '{{.Name}}')];
  const found = `${containers}\n${volumes}`.split('\n').filter((name) => [APP, ...Object.values(NAMES), ...VOLUMES].includes(name));
  // They could be the ones that someone really uses. This check deletes all of them at its end.
  claim('no Retrievarr is installed here', found.length === 0, found);
}

async function cleanUp(): Promise<void> {
  await run(['docker', 'rm', '-f', APP, ...Object.values(NAMES)]);
  await run(['docker', 'volume', 'rm', '-f', ...VOLUMES]);
  // Its folders belong to other users by now.
  await run(['sudo', 'rm', '-rf', home], '/');
}

async function checkFirstStart(): Promise<void> {
  console.log('\nThe first start');
  copyFileSync(join(PROJECT, 'compose.yaml'), join(home, 'compose.yaml'));
  await must('mkdir', '-p', data('web'), data('worker'));
  // Whoever runs this is neither of the two users, as if the preparation had been forgotten.
  await compose('up', '-d', '--pull', 'never');
  for (const role of ROLES) {
    await until(`"${NAMES[role]}" refuses a folder that is not its own`, async () => (await logs(NAMES[role])).includes('Before the first start'));
    const command = /^ {2}(P=.*)$/m.exec(await logs(NAMES[role]))?.[1] ?? '';
    claim('and names a command', command.includes('chown'), await logs(NAMES[role]));
    await must('sudo', 'bash', '-c', command);
    claim('that repairs the right folder', (await must('stat', '-c', '%u:%g %a', data(role))).trim() === `${USERS[role]}:${GROUP} 700`);
  }
  await compose('down');
  await compose('up', '-d', '--pull', 'never');
  await bothUp();
  for (const role of ROLES) await checkProtection(role);
  claim('Bun in the image is the one that all other tests use', (await docker('run', '--rm', '--entrypoint', 'bun', IMAGE, '--version')).trim() === Bun.version);
  claim('there is no shell in it', (await run(['docker', 'run', '--rm', '--entrypoint', '/bin/sh', IMAGE, '-c', 'true'])).code !== 0);
  const { out } = await run(['docker', 'run', '--rm', '--user=0:0', IMAGE, 'web']);
  claim('root is refused', out.includes('Refusing to run as root'), out);
  const { out: halved } = await run(['docker', 'run', '--rm', `--user=${USERS.worker}`, IMAGE, 'worker']);
  claim('a user without its group is refused', halved.includes(`not as ${USERS.worker}:0`), halved);
  claim('a proxy in the settings of Docker does not make the page look ill', await answers('web', '-e', 'HTTP_PROXY=http://127.0.0.1:9', '-e', 'http_proxy=http://127.0.0.1:9'));
}

async function checkUse(page: Page): Promise<string> {
  console.log('\nIn use');
  await page.setup();
  await startApp();
  let id = '';
  await until('Radarr can be connected', async () => {
    const { status, json } = await page.post('connections.create', { name: 'Radarr', kind: 'radarr', url: 'http://127.0.0.1:7878', key: KEY });
    id = json?.id ?? '';
    return status === 200;
  });
  const first = async () => (await page.post('overview')).json?.connections?.[0];
  await until('and is read completely', async () => (await first())?.scan.state === 'done');
  const on = await page.post('search.on', { password: ACCOUNT.password, input: { connection: id, withoutRecycleBin: true } });
  claim('searching can be switched on', on.status === 200, on);
  await until('a search runs', async () => (await logs(NAMES.worker)).includes('search_started'), 90);
  claim('the emergency stop gets through', (await page.post('search.stop')).json?.changed === true);
  for (const role of ROLES) claim(`the key is not in the log of "${NAMES[role]}"`, !(await logs(NAMES[role])).includes(KEY));
  const volumes = (await docker('volume', 'inspect', '--format', '{{.Mountpoint}}', ...VOLUMES)).trim().split('\n');
  const hits = await run(['sudo', 'grep', '-rl', KEY, home, ...volumes]);
  claim('the key is in no file', hits.code === 1, hits.out);
  console.log(await docker('stats', '--no-stream', '--format', '{{.Name}}: {{.MemUsage}}', ...Object.values(NAMES)));
  return id;
}

async function checkSeparation(): Promise<void> {
  console.log('\nFrom a page that someone has taken over');
  const socket = '/run/retrievarr/worker.sock';
  const inside = await attempts(inPage, {
    'read the secret': `fs.readdirSync('/secret')`,
    'list the folder of the socket': `fs.readdirSync('/run/retrievarr')`,
    'delete the socket': `fs.unlinkSync('${socket}')`,
    'put another one there': `fs.writeFileSync('/run/retrievarr/other.sock', '')`,
    'change the program': `fs.writeFileSync('/app/src/container.ts', '')`,
    'change the socket': `fs.chmodSync('${socket}', 0o777)`,
  });
  for (const [what, answer] of Object.entries(inside)) claim(`cannot ${what} (${answer})`, ['EACCES', 'EPERM', 'EROFS'].includes(answer), inside);
  claim('the folder of the worker is not there', !(await docker(...inPage, '-e', `console.log(require('node:fs').readdirSync('/data').join())`)).includes('worker'));

  console.log('\nThe rights alone, with everything mounted by mistake');
  const mounts = [`${data('worker')}:/w`, 'retrievarr-secret:/s', 'retrievarr-run:/r'];
  const tries = { folder: `fs.readdirSync('/w')`, database: `fs.readFileSync('/w/worker.db')`, secret: `fs.readFileSync('/s/master.key')`, swap: `fs.renameSync('/r/worker.sock', '/r/x')` };
  const page = await attempts(asUser(`${USERS.web}:${GROUP}`, ...mounts), tries);
  claim('stop the user of the page', Object.values(page).every((answer) => answer === 'EACCES'), page);
  const { swap, ...reads } = tries;
  const worker = await attempts(asUser(`${USERS.worker}:${GROUP}`, ...mounts), reads);
  // Otherwise the attempts above could have failed for any other reason.
  claim('but not the worker', Object.values(worker).every((answer) => answer === 'done'), worker);
  const stranger = await attempts(asUser('99:100', ...mounts), { ...tries, socket: `fs.statSync('/r/worker.sock')` });
  claim('and stop a container with the usual user of Unraid, from the socket as well', Object.values(stranger).every((answer) => answer === 'EACCES'), stranger);
  await must('sudo', 'install', '-d', '-o', String(USERS.web), '-g', String(GROUP), '-m', '700', data('web') + '-2');

  console.log('\nMistakes in the setup');
  const wrong = await refused('web', `${data('web')}-2:/data`, 'retrievarr-run:/run/retrievarr', 'retrievarr-secret:/secret');
  claim('a page with the secret does not start', wrong.includes('/secret must not be mounted'), wrong);
  const taken = await refused('web', `${data('worker')}:/data`, 'retrievarr-run:/run/retrievarr');
  claim('a page with the folder of the worker does not start', taken.includes('needs one of its own') && !taken.includes('chown'), taken);
  const above = await refused('web', `${join(home, 'data')}:/data`, 'retrievarr-run:/run/retrievarr');
  claim('a page with the folder above does not start, and names no command', above.includes('looks like the wrong folder') && !above.includes('chown'), above);
  const loose = await refused('worker', 'retrievarr-run:/run/retrievarr');
  claim('a worker without folders does not start', loose.includes('Nothing is mounted at /data'), loose);
  await must('sudo', 'install', '-d', '-o', String(USERS.worker), '-g', String(GROUP), '-m', '700', `${data('worker')}-2`);
  const second = await refused('worker', `${data('worker')}-2:/data`, 'retrievarr-run:/run/retrievarr', 'retrievarr-secret:/secret');
  claim('a second worker does not take over the socket', second.includes('Another worker is running already'), second);
  claim('and the first one still answers', await answers('worker'));
}

async function checkTrouble(page: Page, id: string): Promise<void> {
  console.log('\nTrouble');
  await run(['docker', 'rm', '-f', APP]);
  await docker('kill', NAMES.worker);
  const gone = await page.post('overview');
  claim('the page says that the worker is gone', gone.json?.error === 'worker_gone', gone);
  claim('and is healthy itself', await answers('web'));
  await docker('start', NAMES.worker);
  await until('a worker that was killed starts again', async () => (await page.post('overview')).status === 200);
  const { json } = await page.post('overview');
  claim('with its connection and the emergency stop', json.stopped === true && json.connections[0]?.connection.id === id, json);

  await docker('stop', ...Object.values(NAMES));
  for (const role of ROLES) claim(`"${NAMES[role]}" ends in order`, (await inspect(NAMES[role])).State.ExitCode === 0);
  await docker('start', ...Object.values(NAMES));
  await bothUp();

  // What "New Permissions" of Unraid does. Docker counts how often a container has ended by itself.
  const { RestartCount: before } = await inspect(NAMES.worker);
  await must('sudo', 'mkdir', join(data('worker'), 'worker.db-old'));
  await must('sudo', 'chown', '-R', '99:100', data('worker'));
  await must('sudo', 'chmod', '-R', 'a+rwX', data('worker'));
  await until('a worker whose data was opened to everyone ends', async () => (await inspect(NAMES.worker)).RestartCount > before && (await logs(NAMES.worker)).includes('Others may have been able to read or change it'), 90);
  const command = [...(await logs(NAMES.worker)).matchAll(/^ {2}(P=.*)$/gm)].at(-1)?.[1] ?? '';
  await must('sudo', 'bash', '-c', command);
  await docker('restart', NAMES.worker);
  await until('and starts again after the repair', async () => (await page.post('overview')).json?.connections?.[0]?.connection.id === id);

  const shown = /'docker (exec [^']+)'/.exec(readFileSync(join(PROJECT, 'src/web/public/login.js'), 'utf8'))?.[1] ?? '';
  const reset = await docker(...shown.split(' '));
  claim('the command of the login page resets the login', /setup code: {2}[0-9A-Z-]{19}/.test(reset), reset);
  claim('and the old one is over', (await page.post('overview')).status === 401 && (await page.login()) !== 200);
}

/** The way Unraid puts its command together: options from the template, the image, and the role at the end. */
async function checkTemplates(): Promise<void> {
  console.log('\nWith the templates for Unraid');
  await compose('down', '--volumes');
  const move = (text: string) => text.replaceAll('/mnt/user/appdata', join(home, 'appdata'));
  const templates = ROLES.map((role) => [role, readTemplate(role)] as const);
  await must('sudo', 'bash', '-c', move(setupCommand(templates[0]![1].overview)));
  for (const [, template] of templates) {
    const options = template.configs.flatMap(({ type, target, mode, value }) =>
      type === 'Path' ? ['-v', `${move(value)}:${target}:${mode}`] : type === 'Port' ? ['-p', `${value}:${target}/${mode}`] : ['-e', `${target}=${value}`],
    );
    await docker('run', '-d', '--pull', 'never', '--name', template.name, '--net', template.network, ...options, ...template.extraParams.split(' '), IMAGE, template.postArgs);
  }
  await bothUp();
  for (const role of ROLES) await checkProtection(role);
  const page = new Page();
  await page.setup();
  claim('the page reaches the worker', (await page.post('overview')).status === 200);
}

let isMine = false;
try {
  await checkThatNothingIsThere();
  isMine = true;
  await checkFirstStart();
  const page = new Page();
  const id = await checkUse(page);
  await checkSeparation();
  await checkTrouble(page, id);
  await checkTemplates();
  console.log('\nThe image does what it promises.');
} catch (error) {
  console.error(`\n✘ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  if (isMine) await cleanUp();
}
