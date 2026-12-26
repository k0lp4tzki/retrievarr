/**
 * Starts web and worker as two processes on this computer. Both run as the same user here, so this is
 * meant for trying out: separate users need two containers.
 */
import { mkdtempSync, rmSync, write } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { KNOWN, PROJECT, refuseUnknown, type Env } from './shared/config.ts';
import { refuseRoot, StartError } from './shared/guard.ts';

const SYSTEM = ['PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR', 'TZ', 'LANG', 'LC_ALL'];
/** Only the worker opens keys and connections. The second one is the usual name for a file with own certificates. */
const WORKER_ONLY = ['RETRIEVARR_SECRET_FILE', 'NODE_EXTRA_CA_CERTS'];
/** Ctrl+C and closing the window reach the two as well. Windows could only cut them off, so they may first close their files. */
const PATIENCE_MS = 1500;

/** Each process gets only what it needs. The web process does not even learn where the secret for the keys is. */
export function splitEnvironment(env: Env): { web: Record<string, string>; worker: Record<string, string> } {
  const select = (allowed: (name: string) => boolean) =>
    Object.fromEntries(
      Object.entries(env).filter((entry): entry is [string, string] => Boolean(entry[1]) && allowed(entry[0])),
    );
  const isForWorker = (name: string) => WORKER_ONLY.includes(name.toUpperCase());
  const isForBoth = (name: string) => SYSTEM.includes(name.toUpperCase()) || (KNOWN as readonly string[]).includes(name);
  const web = select((name) => isForBoth(name) && !isForWorker(name));
  return { web, worker: { ...web, ...select(isForWorker) } };
}

/** On Windows, a program that is ending still holds its files for a moment. False if they stay locked. */
export async function removeFolder(path: string, remove = () => rmSync(path, { recursive: true, force: true })): Promise<boolean> {
  for (let left = 40; left > 0; left--) {
    try {
      remove();
      return true;
    } catch {
      await Bun.sleep(100);
    }
  }
  return false;
}

/** So many bytes of the log may wait until the window takes them. That is weeks. */
const MAX_WAITING = 1_000_000;
const LEFT_OUT = new TextEncoder().encode('\n(Some lines are missing here, because this window has not taken any for a long time.)\n');

/**
 * Whoever marks text in the window of Windows holds up every program that writes to it, until they press Esc.
 * So only this one does that. It goes on to take the lines of the two others all the same, or they would have
 * to wait as well, and with them the page and its emergency stop.
 */
export async function passOn(from: AsyncIterable<Uint8Array>, put: (chunk: Uint8Array) => Promise<void>): Promise<void> {
  let waiting = 0;
  let isMissing = false;
  let last = Promise.resolve();
  const add = (chunk: Uint8Array) => {
    waiting += chunk.length;
    last = last
      .then(() => put(chunk))
      // If nobody reads them any more, the two still have to get rid of their lines.
      .catch(() => {})
      .then(() => void (waiting -= chunk.length));
  };
  for await (const chunk of from) {
    const isFull = waiting > MAX_WAITING;
    if (!isFull) add(chunk);
    // At once and not before the next line: there may be none.
    else if (!isMissing) add(LEFT_OUT);
    isMissing = isFull;
  }
  await last;
}

/** Writes beside everything else. process.stdout would hold up the whole program until the window takes it. */
const putInto = (fd: number) => async (chunk: Uint8Array): Promise<void> => {
  for (let at = 0; at < chunk.length; ) {
    const { error, written } = await new Promise<{ error: NodeJS.ErrnoException | null; written: number }>((done) =>
      write(fd, chunk, at, chunk.length - at, null, (error, written) => done({ error, written })),
    );
    // Some terminals say this when they are not ready for more at the moment.
    if (error?.code === 'EAGAIN') await Bun.sleep(50);
    else if (error) throw error;
    else at += written;
  }
};

function main(): void {
  refuseRoot();
  refuseUnknown(process.env);
  const { web, worker } = splitEnvironment(process.env);

  // A new private folder for every start. The path must be short: sockets allow about 100 characters.
  const folder = mkdtempSync(resolve(tmpdir(), 'retrievarr-'));
  const socket = join(folder, 'worker.sock');

  let ending = false;
  const end = async (code: number, patience = 0) => {
    if (ending) return;
    ending = true;
    const gone = Promise.all(children.map((child) => child.exited));
    await Promise.race([gone, Bun.sleep(patience)]);
    for (const child of children) child.kill();
    await Promise.race([Promise.all([gone, ...outputs]), Bun.sleep(3000)]);
    await removeFolder(folder);
    process.exit(code);
  };

  const outputs: Promise<void>[] = [];
  const launch = (script: string, env: Record<string, string>) => {
    const child = Bun.spawn([process.execPath, join(import.meta.dir, script)], {
      cwd: PROJECT,
      // The second one ends them if this process is killed and can no longer do that itself.
      env: { ...env, RETRIEVARR_SOCKET: socket, BUN_FEATURE_FLAG_NO_ORPHANS: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      // Without a mistake, one only ends if it was told to, and this is often noticed before the signal itself arrives here.
      onExit: (_, code) => void (code === 0 ? end(0, PATIENCE_MS) : end(1)),
    });
    outputs.push(passOn(child.stdout, putInto(1)), passOn(child.stderr, putInto(2)));
    return child;
  };

  const children = [launch('worker/main.ts', worker), launch('web/main.ts', web)];
  process.on('SIGTERM', () => void end(0));
  for (const signal of ['SIGINT', 'SIGHUP'] as const) process.on(signal, () => void end(0, PATIENCE_MS));
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof StartError ? error.message : String(error));
    process.exit(1);
  }
}
