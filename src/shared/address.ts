/** Decides which addresses the worker may contact at all. */
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

/** What is stored must fit into every answer. A short name can grow when it is turned into ASCII. */
const LONGEST = 200;

/** Turns what someone typed into one canonical form. Null if it is not a plain http(s) address. */
export function cleanAddress(input: string): string | null {
  const typed = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `http://${typed}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!url.hostname || url.username || url.password || url.search || url.hash) return null;
  const path = url.pathname.replace(/\/+$/, '');
  if (!/^(\/[A-Za-z0-9._~-]+)*$/.test(path)) return null;
  const address = url.origin + path;
  return address.length <= LONGEST ? address : null;
}

/**
 * Never a Radarr or Sonarr, but places where cloud servers hand out credentials, or addresses with a
 * special meaning. Home networks and localhost stay allowed: that is where the apps run.
 */
const blocked = new BlockList();
blocked.addSubnet('0.0.0.0', 8, 'ipv4');
blocked.addSubnet('169.254.0.0', 16, 'ipv4');
blocked.addAddress('100.100.100.200', 'ipv4');
blocked.addAddress('168.63.129.16', 'ipv4');
blocked.addSubnet('224.0.0.0', 3, 'ipv4');
blocked.addAddress('::', 'ipv6');
blocked.addSubnet('fe80::', 10, 'ipv6');
blocked.addSubnet('ff00::', 8, 'ipv6');
blocked.addSubnet('fd00:ec2::', 32, 'ipv6');
blocked.addAddress('fd00:c1::a9fe:a9fe', 'ipv6');
blocked.addAddress('fd20:ce::254', 'ipv6');
blocked.addSubnet('64:ff9b::', 96, 'ipv6');
blocked.addSubnet('64:ff9b:1::', 48, 'ipv6');

export function isBlocked(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return isBlocked(mapped);
  const family = isIP(ip);
  if (family === 0) return true;
  return blocked.check(ip, family === 6 ? 'ipv6' : 'ipv4');
}

type Resolve = (host: string) => Promise<readonly string[]>;

const resolveAll: Resolve = async (host) => (await lookup(host, { all: true })).map((entry) => entry.address);

/** Checks the address behind the name as well, so that a harmless name cannot hide a blocked target. */
export async function leadsToBlocked(hostname: string, resolve: Resolve = resolveAll): Promise<boolean> {
  const host = hostname.replace(/^\[|\]$/g, '');
  const ips = isIP(host) ? [host] : await resolve(host);
  return ips.length === 0 || ips.some(isBlocked);
}
