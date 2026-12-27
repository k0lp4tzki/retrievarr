/**
 * The only way into the image. One of two roles runs in each container: "web", the page, or "worker", which
 * holds the keys and searches. Each has a user of its own, so that whoever takes over the page still cannot
 * open the files of the worker. Places and users are fixed. What the container could get wrong by itself is
 * checked at the start and then every minute, and the message names the command that repairs it.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { boot } from './shared/boot.ts';
import { KNOWN, readWebConfig, readWorkerConfig, refuseUnknown, type Env, type WebConfig, type WorkerConfig } from './shared/config.ts';
import { closeUmask, judgeRights, keepRequestsPrivate, refuseRoot, StartError, system } from './shared/guard.ts';
import { createLog, redact } from './shared/log.ts';

export type Role = 'web' | 'worker';

/** Numbers that no other program is likely to have. On Unraid, most containers share the user 99. */
export const USERS: Readonly<Record<Role, number>> = { web: 47381, worker: 47382 };
export const GROUP = 47380;
/** As in the templates and in compose.yaml. */
export const NAMES: Readonly<Record<Role, string>> = { web: 'retrievarr', worker: 'retrievarr-worker' };
export const PORT = 7387;

export interface Places {
  readonly data: string;
  readonly secret: string;
  readonly run: string;
}
export const PLACES: Places = { data: '/data', secret: '/secret', run: '/run/retrievarr' };

const socketIn = ({ run }: Places): string => join(run, 'worker.sock');
const SECRET = 'master.key';
/** What each of the program's own files begins with. Side files of the database are among them. */
const FILES = { web: 'web.db', worker: 'worker.db', secret: SECRET } as const;
/** All others are fixed in here. A name that is empty counts as not set, because Unraid passes on empty fields. */
const FREE: Readonly<Record<Role, readonly string[]>> = { web: ['RETRIEVARR_PUBLIC_URL', 'RETRIEVARR_TRUSTED_PROXIES'], worker: [] };

/**
 * The user decides the role. Whoever starts the worker as the user of the page would undo the separation.
 * With a wrong group, the page could not get to the worker any more, and neither could the emergency stop.
 */
export function ownRole(): Role {
  refuseRoot();
  const me = system.me();
  const group = system.group();
  const role = (['web', 'worker'] as const).find((name) => USERS[name] === me);
  if (role && group === GROUP) return role;
  throw new StartError(
    `This container has to run as ${USERS.web}:${GROUP} for the page or ${USERS.worker}:${GROUP} for the worker, not as ${me ?? '?'}:${group ?? '?'}. Set that with --user.`,
  );
}

function readFree(role: Role, env: Env): Env {
  refuseUnknown(env);
  for (const name of KNOWN) {
    if (env[name]?.trim() && !FREE[role].includes(name)) throw new StartError(`${name} cannot be set in the container "${NAMES[role]}".`);
  }
  return Object.fromEntries(FREE[role].map((name) => [name, env[name]]));
}

export const webConfig = (env: Env, places = PLACES): WebConfig => ({
  ...readWebConfig({ ...readFree('web', env), RETRIEVARR_SOCKET: socketIn(places), RETRIEVARR_HOST: '0.0.0.0', RETRIEVARR_PORT: String(PORT) }),
  dataDir: places.data,
  workerUser: USERS.worker,
});

export const workerConfig = (env: Env, places = PLACES): WorkerConfig => ({
  ...readWorkerConfig({
    ...readFree('worker', env),
    NODE_EXTRA_CA_CERTS: env.NODE_EXTRA_CA_CERTS,
    RETRIEVARR_SOCKET: socketIn(places),
    RETRIEVARR_DATA: places.data,
    RETRIEVARR_SECRET_FILE: join(places.secret, SECRET),
  }),
  dataDir: places.data,
});

/** Where something is mounted. Linux writes blanks and the like as three digits. */
export const mountPoints = (mountinfo: string): string[] =>
  mountinfo
    .split('\n')
    .map((line) => line.split(' ')[4] ?? '')
    .filter(Boolean)
    .map((path) => path.replace(/\\([0-7]{3})/g, (_, digits: string) => String.fromCharCode(Number.parseInt(digits, 8))));

/**
 * Without its folders, everything would be gone with the next update. And the page must not have the secret,
 * even though it could not open it: one mistake alone should never be enough.
 */
export function checkMounts(role: Role, mountinfo: string, places = PLACES): void {
  const mounted = mountPoints(mountinfo);
  const has = (place: string) => mounted.some((path) => path === place || path.startsWith(`${place}/`));
  if (role === 'web' && has(places.secret)) {
    throw new StartError(`${places.secret} must not be mounted in the container "${NAMES.web}". It belongs only to "${NAMES.worker}".`);
  }
  for (const place of [places.data, places.run, ...(role === 'worker' ? [places.secret] : [])]) {
    if (!mounted.includes(place)) throw new StartError(`Nothing is mounted at ${place} in the container "${NAMES[role]}". See the installation guide.`);
  }
}

/**
 * Finds the folder on the server by itself: only Docker knows where it is. Touches nothing but the folder and
 * the program's own files, because the folder may be the wrong one. Links are left out: they lead elsewhere.
 */
export function repairOf(role: Role, place: string, file: string | null): string {
  const owner = `${USERS[role]}:${GROUP}`;
  return [
    `P=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "${place}"}}{{.Source}}{{end}}{{end}}' ${NAMES[role]})`,
    '[ -n "$P" ]',
    `chown ${owner} "$P"`,
    `chmod ${file === null ? '710' : '700'} "$P"`,
    ...(file === null ? [] : [`find "$P" -maxdepth 1 ! -type l -name '${file}*' -exec chown ${owner} {} + -exec chmod u=rwX,go= {} +`]),
  ].join(' && ');
}

/** Null if the folder does not show them. Then it may be new, or have been in use for a long time. */
function namesIn(place: string): string[] | null {
  try {
    return readdirSync(place);
  } catch {
    return null;
  }
}

const howTo = (role: Role, command: string): string => `If the container is not called "${NAMES[role]}", put in its name:\n  ${command}`;

/** The way from the page to the worker. If it is closed, or open to others, the emergency stop does not get through. */
function checkWay({ run }: Places): void {
  const { uid, gid = GROUP, mode } = system.rights(run);
  if (uid === USERS.worker && gid === GROUP && (mode & 0o777) === 0o710) return;
  throw new StartError(
    `${run} has the wrong owner or the wrong rights. The page and its emergency stop do not get through. Run this command on the server. Then start the container again.\n${howTo('worker', repairOf('worker', run, null))}`,
  );
}

/** On the server, someone or some tool can change the rights at any time. Unraid even has a button for that. */
export function checkRights(role: Role, places = PLACES): void {
  const me = USERS[role];
  const other: Role = role === 'web' ? 'worker' : 'web';
  const folders = [{ place: places.data, file: FILES[role] as string }, ...(role === 'worker' ? [{ place: places.secret, file: FILES.secret as string }] : [])];
  if (role === 'worker') checkWay(places);
  for (const { place, file } of folders) {
    const folder = system.rights(place);
    if (folder.uid === USERS[other]) {
      throw new StartError(`The folder mounted at ${place} belongs to the container "${NAMES[other]}". The container "${NAMES[role]}" needs one of its own.`);
    }
    const names = namesIn(place);
    const existing = (names ?? []).filter((name) => name.startsWith(file));
    const stop = (path: string): never => {
      const problem = `${path} belongs to another user or is open to others.`;
      if (names && names.length > 0 && existing.length === 0) {
        throw new StartError(`${problem}\nIt holds other things, but nothing of Retrievarr. This looks like the wrong folder. The container "${NAMES[role]}" needs an empty one of its own at ${place}.`);
      }
      const isNew = names?.length === 0;
      throw new StartError(
        [
          problem,
          ...(isNew
            ? ['Before the first start, run this command on the server. Then start the container again.']
            : [
                `${names ? 'Others' : 'If Retrievarr has run with this folder before, others'} may have been able to read or change it. Run this command on the server. Then start the container again and check the settings and the emergency stop.`,
                role === 'web' ? 'Also reset the login.' : 'If the backups or the folder with the secret were open as well, create new API keys in Radarr and Sonarr.',
              ]),
          howTo(role, repairOf(role, place, file)),
        ].join('\n'),
      );
    };
    // A new, empty folder may be open. It is closed before anything gets in.
    if (folder.uid !== me || !names || (existing.length > 0 && judgeRights(folder, me) !== 'fine')) stop(place);
    for (const name of existing) {
      const path = join(place, name);
      let verdict: ReturnType<typeof judgeRights>;
      try {
        verdict = judgeRights(system.rights(path), me);
      } catch (error) {
        // A side file of the database lives for a moment only.
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
        throw error;
      }
      if (verdict !== 'fine') stop(path);
    }
  }
}

/** The image cannot demand these itself. They come from the template or from compose.yaml. */
export function missingProtection(mountinfo: string, status: string): string[] {
  const root = mountinfo.split('\n').map((line) => line.split(' ')).filter((parts) => parts[4] === '/').at(-1);
  const valueOf = (name: string) => new RegExp(`^${name}:\\s*(\\S+)$`, 'm').exec(status)?.[1];
  return [
    ...(root?.[5]?.split(',').includes('ro') ? [] : ['--read-only']),
    ...(/^0+$/.test(valueOf('CapBnd') ?? '') ? [] : ['--cap-drop=ALL']),
    ...(valueOf('NoNewPrivs') === '1' ? [] : ['--security-opt=no-new-privileges']),
  ];
}

/** Checks again and again, and ends the program as soon as something is wrong. Its next start then says why. */
export function watch(check: () => void, end: () => void, every = 60_000, print: (line: string) => void = console.error): () => void {
  const timer = setInterval(() => {
    try {
      check();
    } catch (error) {
      clearInterval(timer);
      print(redact(error instanceof StartError ? error.message : `Check failed: ${String(error)}`));
      end();
    }
  }, every);
  return () => clearInterval(timer);
}

async function run(role: Role): Promise<{ stop(): void }> {
  const log = createLog(role);
  const mountinfo = system.process('mountinfo');
  checkMounts(role, mountinfo);
  checkRights(role);
  const missing = missingProtection(mountinfo, system.process('status'));
  if (missing.length > 0) log('less_protected', { missing: missing.join(' ') });
  // Neither loads the program of the other one.
  const running =
    role === 'web'
      ? (await import('./web/server.ts')).startWeb(webConfig(process.env), log)
      : await (await import('./worker/main.ts')).runWorker(workerConfig(process.env));
  const unwatch = watch(
    () => checkRights(role),
    () => {
      running.stop();
      process.exit(1);
    },
  );
  return {
    stop() {
      unwatch();
      running.stop();
    },
  };
}

/** The page without its worker is healthy: it says so itself, and to restart it would not help. */
export async function isHealthy(role: Role, { port = PORT, socket = socketIn(PLACES) } = {}): Promise<boolean> {
  // Docker may hand on a proxy to every container. It could not get to this address.
  keepRequestsPrivate();
  const signal = AbortSignal.timeout(5000);
  try {
    if (role === 'web') return (await fetch(`http://127.0.0.1:${port}/health`, { signal })).status === 200;
    // It takes commands only, and says so.
    return (await fetch('http://worker/', { unix: socket, signal })).status === 405;
  } catch {
    return false;
  }
}

const HELP = 'Say what to start: "web" for the page or "worker" for the searches. For a forgotten password there is "reset-login".';

async function main(words: readonly string[]): Promise<void> {
  const [word, ...more] = words;
  if (more.length > 0 || !['web', 'worker', 'health', 'reset-login'].includes(word ?? '')) throw new StartError(HELP);
  const role = ownRole();
  if (word === 'health') {
    process.exitCode = (await isHealthy(role)) ? 0 : 1;
  } else if (word === 'reset-login') {
    if (role !== 'web') throw new StartError(`The login belongs to the container "${NAMES.web}". Run this command there.`);
    closeUmask();
    checkRights(role);
    console.log((await import('./reset-login.ts')).resetLogin(PLACES.data, 'If there is no account yet, the setup code is in the log of this container.'));
  } else if (word !== role) {
    throw new StartError(`"${word}" has to run as ${USERS[word as Role]}:${GROUP}, and this is the user of "${role}". Set the right one with --user.`);
  } else {
    await boot(() => run(role));
  }
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(redact(error instanceof StartError ? error.message : `Start failed: ${String(error)}`));
    process.exit(1);
  }
}
