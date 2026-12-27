/** Reads the few facts about a request that come from the network. None of them grants any right. */
import { isIP } from 'node:net';

const plain = (address: string): string => address.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');

/**
 * The address for the event list and for slowing down attempts. X-Forwarded-For counts only if the
 * request comes from a proxy that is entered in the configuration.
 */
export function clientAddress(socketAddress: string, forwardedFor: string | null, proxies: readonly string[]): string {
  let address = plain(socketAddress);
  const hops = (forwardedFor ?? '').split(',').map((hop) => plain(hop.trim()));
  while (proxies.includes(address)) {
    const before = hops.pop();
    if (!before || !isIP(before)) break;
    address = before;
  }
  return address;
}

/** One household usually owns a whole /64 of IPv6 addresses, so that counts as one sender. */
export function throttleKey(address: string): string {
  if (isIP(address) !== 6) return address;
  const [head = '', tail = ''] = address.toLowerCase().split('%', 1)[0]?.split('::') ?? [];
  const left = head.split(':').filter(Boolean);
  const right = tail.split(':').filter(Boolean);
  const groups = address.includes('::')
    ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
    : left;
  return `${groups.slice(0, 4).map((group) => Number.parseInt(group, 16).toString(16)).join(':')}::/64`;
}

/**
 * Accepts the configured address, or an IP address and localhost if none is configured. A foreign
 * name means that a website has pointed its own domain at this server (DNS rebinding).
 */
export function isKnownHost(host: string | null, publicUrl: URL | null): boolean {
  if (!host) return false;
  if (publicUrl) return host.toLowerCase() === publicUrl.host;
  const name = host.replace(/:\d{1,5}$/, '');
  return name.toLowerCase() === 'localhost' || isIP(name.replace(/^\[(.*)\]$/, '$1')) !== 0;
}

/** Only this page itself may send changes. */
export function isOwnPage(headers: Headers, publicUrl: URL | null): boolean {
  const site = headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin') return false;
  return headers.get('origin') === (publicUrl?.origin ?? `http://${headers.get('host')?.toLowerCase()}`);
}

/** The address to open in a browser. IPv6 addresses need brackets there. */
export const originOf = (host: string, port: number): string => `http://${host.includes(':') ? `[${host}]` : host}:${port}`;

/** For the log. Whoever listens everywhere, as in a container, has to look up the address of the server. */
export const reachableAt = (host: string, port: number): string =>
  host === '0.0.0.0' || host === '::' ? `http://IP-ADDRESS-OF-THE-SERVER:${port}` : originOf(host, port);

export function cookiesNamed(name: string, header: string | null): string[] {
  return (header ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`))
    .map((part) => part.slice(name.length + 1))
    .filter((value) => /^[A-Za-z0-9_-]{43}$/.test(value));
}
