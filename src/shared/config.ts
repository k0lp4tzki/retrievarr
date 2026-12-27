/**
 * Settings from the environment. The list is complete: an unknown RETRIEVARR_ variable stops the
 * start, so that a typo in a security setting does not go unnoticed. No setting turns the login off,
 * and none takes an API key: keys are entered on the page and only ever stored encrypted.
 */
import { readFileSync, realpathSync } from 'node:fs';
import { isIP } from 'node:net';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { cleanAddress } from './address.ts';
import { StartError } from './guard.ts';

export type Env = Readonly<Record<string, string | undefined>>;

export const KNOWN = [
  'RETRIEVARR_DATA',
  'RETRIEVARR_SOCKET',
  'RETRIEVARR_SECRET_FILE',
  'RETRIEVARR_HOST',
  'RETRIEVARR_PORT',
  'RETRIEVARR_PUBLIC_URL',
  'RETRIEVARR_TRUSTED_PROXIES',
] as const;

export interface WorkerConfig {
  readonly dataDir: string;
  readonly secretFile: string;
  readonly socket: string;
}

export interface WebConfig {
  readonly dataDir: string;
  readonly socket: string;
  /** The user of the worker, if it is another one. Then the folder of the socket has to belong to that user. */
  readonly workerUser?: number;
  readonly host: string;
  readonly port: number;
  /** Set when a reverse proxy provides HTTPS. Then only this address is answered. */
  readonly publicUrl: URL | null;
  readonly trustedProxies: readonly string[];
}

export const DEFAULT_PORT = 7387;
export const PROJECT = resolve(import.meta.dir, '../..');

/** Where nobody replaces it, "~" would become a folder of that name in the project. */
function readPath(env: Env, name: 'RETRIEVARR_DATA' | 'RETRIEVARR_SECRET_FILE', otherwise: string): string {
  const path = env[name]?.trim() || otherwise;
  if (!isAbsolute(path)) throw new StartError(`${name} must be a complete path. Nothing is replaced in it: ${path}`);
  return resolve(path);
}

/** Web and worker each get their own folder in here. */
const dataBase = (env: Env): string => readPath(env, 'RETRIEVARR_DATA', join(PROJECT, 'data'));

export function refuseUnknown(env: Env): void {
  for (const name of Object.keys(env)) {
    // Windows does not tell capitals from small letters. The program does, so another spelling would be ignored.
    if (name.toUpperCase().startsWith('RETRIEVARR_') && !(KNOWN as readonly string[]).includes(name)) {
      throw new StartError(`Unknown setting ${name}. Known are: ${KNOWN.join(', ')}.`);
    }
  }
}

function required(env: Env, name: (typeof KNOWN)[number]): string {
  const value = env[name]?.trim();
  if (!value) throw new StartError(`${name} is not set.`);
  return value;
}

/** Not read by this program but by Bun, which would go on without a word. The page could only say that there is no connection. */
function refuseUselessCertificates(file: string | undefined): void {
  if (!file) return;
  try {
    if (isAbsolute(file) && readFileSync(file, 'latin1').includes('CERTIFICATE-----')) return;
  } catch {
    // Not there, or not readable.
  }
  throw new StartError(`NODE_EXTRA_CA_CERTS must name a PEM file with certificates, with its complete path. This is none: ${file}`);
}

export function readWorkerConfig(env: Env, home = homedir()): WorkerConfig {
  refuseUnknown(env);
  refuseUselessCertificates(env.NODE_EXTRA_CA_CERTS);
  return {
    dataDir: join(dataBase(env), 'worker'),
    secretFile: readSecretPath(env, home),
    socket: required(env, 'RETRIEVARR_SOCKET'),
  };
}

export function readWebConfig(env: Env): WebConfig {
  refuseUnknown(env);
  return {
    dataDir: join(dataBase(env), 'web'),
    socket: required(env, 'RETRIEVARR_SOCKET'),
    host: readHost(env.RETRIEVARR_HOST),
    port: readPort(env.RETRIEVARR_PORT),
    publicUrl: readPublicUrl(env.RETRIEVARR_PUBLIC_URL),
    trustedProxies: readProxies(env.RETRIEVARR_TRUSTED_PROXIES),
  };
}

/** Where a path really leads, links included. Its last part or parts may not exist yet. */
function realPlace(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realPlace(parent), basename(path));
  }
}

/** True if a copy of the folder would contain the file. */
function contains(folder: string, file: string): boolean {
  const way = relative(realPlace(folder), realPlace(file));
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

/**
 * Whoever copies the data, for example for a backup, must not get the secret that opens the keys in it.
 * That is why it does not even lie in the project folder, unless someone decides so.
 */
function readSecretPath(env: Env, home: string): string {
  const file = readPath(env, 'RETRIEVARR_SECRET_FILE', join(home, '.retrievarr', 'master.key'));
  if (contains(dataBase(env), file)) {
    throw new StartError('RETRIEVARR_SECRET_FILE must lie outside of the data folder, so that a copy of the data is worthless.');
  }
  if (!env.RETRIEVARR_SECRET_FILE?.trim() && contains(PROJECT, file)) {
    throw new StartError(`The secret would lie in the project folder, ${file}. Move the project, or choose a place with RETRIEVARR_SECRET_FILE.`);
  }
  return file;
}

function readHost(value: string | undefined): string {
  // Without an explicit decision, only this computer can reach the page.
  const host = value?.trim() || '127.0.0.1';
  if (!isIP(host)) throw new StartError('RETRIEVARR_HOST must be an IP address.');
  return host;
}

function readPort(value: string | undefined): number {
  const port = Number(value?.trim() || DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new StartError('RETRIEVARR_PORT is not a port.');
  return port;
}

function readPublicUrl(value: string | undefined): URL | null {
  if (!value?.trim()) return null;
  const address = cleanAddress(value);
  const url = address ? new URL(address) : null;
  if (!url || url.pathname !== '/') {
    throw new StartError('RETRIEVARR_PUBLIC_URL must look like https://retrievarr.example.org');
  }
  return url;
}

function readProxies(value: string | undefined): string[] {
  const proxies = (value ?? '').split(',').map((entry) => entry.trim()).filter(Boolean);
  for (const proxy of proxies) {
    if (!isIP(proxy)) throw new StartError('RETRIEVARR_TRUSTED_PROXIES must be a list of IP addresses.');
  }
  return proxies;
}
