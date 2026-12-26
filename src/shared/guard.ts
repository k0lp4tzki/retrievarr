/** Checks that run before anything else starts. Each one stops the program instead of warning. */
import { chmodSync, fchmodSync, fstatSync, lstatSync, mkdirSync, statSync } from 'node:fs';

export class StartError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StartError';
  }
}

/** A path, or the handle of a file that is open already. Nobody can exchange what a handle stands for. */
type Place = string | number;

/** What these checks ask the system. Tests put something else here, because Windows has no such rights. */
export const system = {
  me: (): number | undefined => process.getuid?.(),
  rights: (place: Place): { mode: number; uid: number } => (typeof place === 'number' ? fstatSync(place) : statSync(place)),
  /** Of the link itself, if the path is one. */
  owner: (path: string): number => lstatSync(path).uid,
  close: (place: Place, mode: number): void => (typeof place === 'number' ? fchmodSync(place, mode) : chmodSync(place, mode)),
};

export function refuseRoot(uid: number | undefined = system.me()): void {
  if (uid === 0) throw new StartError('Refusing to run as root. Start Retrievarr with an ordinary user.');
}

/** Judges the rights of a file or folder. `foreign` means that it belongs to another user. */
export function judgeRights(file: { mode: number; uid: number }, me: number): 'fine' | 'open' | 'foreign' {
  if (file.uid !== me) return 'foreign';
  return (file.mode & 0o077) === 0 ? 'fine' : 'open';
}

function closeToOthers(place: Place, wanted: number): 'fine' | 'open' | 'foreign' {
  const me = system.me();
  // Windows has no such rights. There the protection of the user profile applies.
  if (me === undefined) return 'fine';
  const before = judgeRights(system.rights(place), me);
  if (before !== 'open') return before;
  system.close(place, wanted);
  return judgeRights(system.rights(place), me);
}

/** Creates the folder if needed and makes sure that only this user can open it. */
export function privateDir(path: string): void {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const rights = closeToOthers(path, 0o700);
  if (rights === 'foreign') throw new StartError(`The folder ${path} belongs to another user.`);
  if (rights === 'open') throw new StartError(`Other users can open ${path}, and this cannot be changed.`);
}

/** Whoever owns a folder, or a link to it, can put something else in the place of what is in it. */
export function requireOwnFolder(path: string): void {
  const me = system.me();
  if (me === undefined || (system.rights(path).uid === me && system.owner(path) === me)) return;
  throw new StartError(`The folder ${path} belongs to another user.`);
}

/** Closes an own file to others. A file from someone else, such as a Docker secret, stays as it is. */
export function privateFile(path: string, opened: Place = path): void {
  if (closeToOthers(opened, 0o600) === 'open') {
    throw new StartError(`Other users can read ${path}, and this cannot be changed.`);
  }
}

/** New files belong to the owner only, whatever the surrounding system has set. */
export function closeUmask(): void {
  process.umask(0o077);
}

/** Bun would send requests, API keys included, through a proxy named in these variables, or print them. */
export function keepRequestsPrivate(env: Record<string, string | undefined> = process.env): void {
  for (const name of Object.keys(env)) if (/^(https?|all)_proxy$/i.test(name)) delete env[name];
  env.BUN_CONFIG_VERBOSE_FETCH = '0';
}
