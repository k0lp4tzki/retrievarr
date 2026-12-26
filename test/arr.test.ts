/** Huntarr findings 16 and 17, read-only access, and which addresses the worker contacts. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startFakeArr, type Behaviour, type FakeArr } from '../dev/fake-arr.ts';
import { addEpisode, addMovie, addSeries, demoData, emptyData, profile } from '../dev/sample.ts';
import { cleanAddress, isBlocked, leadsToBlocked } from '../src/shared/address.ts';
import { bool, type Check } from '../src/shared/schema.ts';
import { itemsOf, READABLE, read, readList, type Limits, type Target } from '../src/worker/arr.ts';
import { Connections } from '../src/worker/connections.ts';
import { loadLibrary } from '../src/worker/library.ts';
import { Scanner } from '../src/worker/scanner.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { signedIn, tempDir } from './app.ts';
import { untrustedCertificate } from './certificate.ts';

const FAST: Limits = { ms: 400, bytes: 3_000_000 };
const anything: Check<unknown> = (value) => value;

/** The complete list of what may be read. Every addition has to be made here as well. */
const COMMON = ['command', 'command/#', 'config/mediamanagement', 'health', 'qualityprofile', 'queue/details', 'rootfolder', 'system/status'];
const AGREED = {
  radarr: [...COMMON, 'movie', 'movie/#', 'moviefile'].sort(),
  sonarr: [...COMMON, 'episode', 'series', 'series/#'].sort(),
};

describe('Radarr and Sonarr', () => {
  test('are only read by a check, and only at the agreed addresses', async () => {
    for (const kind of ['radarr', 'sonarr'] as const) {
      expect(Object.values<string>(READABLE[kind]).sort()).toEqual(AGREED[kind]);
      const arr = startFakeArr(kind, { data: demoData() });
      await loadLibrary(arr);
      expect(arr.seen.length).toBeGreaterThan(5);
      for (const { method, path, query, key } of arr.seen) {
        expect(method).toBe('GET');
        expect(AGREED[kind]).toContain(path.replace('/api/v3/', ''));
        expect(query).toMatch(/^(\?((movieId|seriesId)=\d+|includeEpisodeFile=true)(&((movieId|seriesId)=\d+|includeEpisodeFile=true))*)?$/);
        expect(key).toBe(arr.key);
      }
      arr.stop();
    }
  });

  test('get the key only with a valid certificate, whatever a variable of the system says', async () => {
    let requests = 0;
    const tls = untrustedCertificate();
    const server = Bun.serve({ hostname: '127.0.0.1', port: 0, tls, fetch: () => Response.json({ requests: ++requests }) });
    const target: Target = { kind: 'radarr', url: `https://127.0.0.1:${server.port}`, key: 'k'.repeat(32) };
    const before = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
    try {
      for (const value of ['1', '0']) {
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = value;
        await expect(read(target, 'status', anything)).rejects.toMatchObject({ code: 'unreachable' });
      }
      expect(requests).toBe(0);
      // The certificate itself is sound. It is only that nobody vouches for it.
      expect((await fetch(target.url, { tls: { ca: tls.cert, rejectUnauthorized: true } })).status).toBe(200);
    } finally {
      if (before === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
      else process.env.NODE_TLS_REJECT_UNAUTHORIZED = before;
      server.stop(true);
    }
  });
});

test('a certificate of one\'s own counts only if someone names its file', async () => {
  const tls = untrustedCertificate();
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, tls, fetch: () => Response.json({}) });
  const own = join(tempDir(), 'own.pem');
  writeFileSync(own, tls.cert);
  // Read once at the start of a program, so each case needs one of its own.
  const script = `
    const { read } = await import(process.argv[1]);
    const target = { kind: 'radarr', url: process.argv[2], key: 'k'.repeat(32) };
    console.log(await read(target, 'status', () => 'answered').catch((error) => error.code));`;
  const ask = async (settings: Record<string, string>) => {
    const { stdout } = Bun.spawn([process.execPath, '-e', script, join(import.meta.dir, '../src/worker/arr.ts'), `https://127.0.0.1:${server.port}`], {
      env: { ...process.env, ...settings },
    });
    return (await new Response(stdout).text()).trim();
  };
  expect(await Promise.all([ask({}), ask({ NODE_EXTRA_CA_CERTS: own })])).toEqual(['unreachable', 'answered']);
  server.stop(true);
});

describe('a badly behaving app', () => {
  let arr: FakeArr;
  beforeAll(() => void (arr = startFakeArr('radarr')));
  afterAll(() => arr.stop());

  const movies = (target: Target, shape = anything, limits = FAST) => readList(target, 'movies', shape, {}, () => {}, limits);
  const attempt = async (behaviour: Behaviour, shape?: Check<unknown>, limits?: Limits): Promise<{ code: string; ms: number }> => {
    arr.behaviour = behaviour;
    const started = performance.now();
    const code = await movies(arr, shape, limits).then(
      () => 'no error',
      (error) => error.code,
    );
    return { code, ms: performance.now() - started };
  };

  test('that never answers or never finishes is given up in time', async () => {
    for (const behaviour of ['silent', 'stalls'] as const) {
      const { code, ms } = await attempt(behaviour);
      expect(code).toBe('timeout');
      expect(ms).toBeLessThan(5000);
    }
  });

  test('that sends without end is cut off', async () => {
    // Enough time, so that the size decides even on a busy computer.
    const endless: Limits = { ms: 10_000, bytes: Number.POSITIVE_INFINITY };
    expect((await attempt('endless', anything, endless)).code).toBe('too_large');
    expect((await attempt('endless_list', anything, { ...endless, bytes: FAST.bytes })).code).toBe('too_large');
    expect(await read(arr, 'status', anything).catch((error) => error.code)).toBe('too_large');
    // Each item is looked at on arrival, so the first wrong one ends it.
    expect((await attempt('endless_list', bool, endless)).code).toBe('unexpected_answer');
  });

  /** For tests that ask what goes wrong, not when. A busy computer would otherwise turn it into a timeout. */
  const PATIENT: Limits = { ...FAST, ms: 10_000 };

  test('that sends a tiny file which unpacks to 50 MB is not unpacked', async () => {
    expect((await attempt('zip_bomb', anything, PATIENT)).code).toBe('unexpected_answer');
  });

  test('that sends something else is refused, without its text reaching anyone', async () => {
    for (const behaviour of ['garbage', 'html', 'broken', 'redirects'] as const) {
      expect((await attempt(behaviour, anything, PATIENT)).code).toBe('unexpected_answer');
    }
    arr.behaviour = 'wrong_shape';
    await expect(loadLibrary(arr)).rejects.toMatchObject({ code: 'unexpected_answer' });
    arr.behaviour = 'normal';
    await expect(movies({ ...arr, key: 'x'.repeat(32) })).rejects.toMatchObject({ code: 'key_rejected' });
    await expect(movies({ ...arr, url: 'http://127.0.0.1:1' })).rejects.toMatchObject({ code: 'unreachable' });
  });

  test('gets the same reading as from the standard parser, wherever its answer is cut', async () => {
    const pieces = ['[', ']', '{', '}', ',', ':', '"', '\\', '\\"', '"a"', '"a":', '1', '-2.5e3', 'true', 'null', ' ', '\n', 'ü', '€', '\ufeff', '\u00a0', '[]', '{}', '[1,2]', '{"a":[1,{"b":"],}"}]}', '"\\\\"', '"\\""', 'x'];
    const some = <T>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)] as T;
    const valid = (depth: number): unknown => {
      const kind = Math.floor(Math.random() * (depth > 3 ? 4 : 6));
      if (kind === 4) return Array.from({ length: Math.floor(Math.random() * 4) }, () => valid(depth + 1));
      if (kind === 5) return Object.fromEntries(Array.from({ length: Math.floor(Math.random() * 4) }, () => [some(pieces), valid(depth + 1)]));
      return [some(pieces), Math.random() * 1000, null, false][kind];
    };
    const standard = (raw: string): unknown => {
      try {
        const value = JSON.parse(raw);
        return Array.isArray(value) ? value : 'refused';
      } catch {
        return 'refused';
      }
    };
    const own = async (raw: string): Promise<unknown> => {
      const bytes = new TextEncoder().encode(raw);
      const cut = async function* () {
        for (let at = 0; at < bytes.length; ) {
          const end = at + 1 + Math.floor(Math.random() * 6);
          yield bytes.subarray(at, end);
          at = end;
        }
      };
      try {
        const found: unknown[] = [];
        for await (const item of itemsOf(cut())) found.push(JSON.parse(item));
        return found;
      } catch {
        return 'refused';
      }
    };
    let accepted = 0;
    for (let i = 0; i < 12_000; i++) {
      let raw = JSON.stringify(Array.from({ length: Math.floor(Math.random() * 5) }, () => valid(0)), null, some([0, 0, 1]));
      // Two of three texts are damaged at one place.
      if (i % 3 > 0) {
        const at = Math.floor(Math.random() * (raw.length + 1));
        raw = raw.slice(0, at) + some(pieces) + raw.slice(at + Math.floor(Math.random() * 3));
      }
      const expected = standard(raw);
      if (expected !== 'refused') accepted++;
      expect([raw, await own(raw)]).toEqual([raw, expected]);
    }
    expect(accepted).toBeGreaterThan(4000);
    expect(accepted).toBeLessThan(10_000);
  });

  test('does not hold up the page or the other app', async () => {
    // The one that hangs comes first in the list. If one were read after the other, the other one would have to wait.
    const [hanging, healthy] = [startFakeArr('radarr'), startFakeArr('sonarr', { data: demoData() })];
    const { app, browser } = await signedIn();
    for (const { kind, url, key } of [hanging, healthy]) {
      await browser.post('/api/connections.create', { name: kind, kind, url, key });
    }
    await browser.settled();
    let connections: any[] = (await browser.post('/api/overview')).json.connections;
    const stateOf = (kind: string) => connections.find((c: any) => c.connection.kind === kind);
    expect(connections[0]).toBe(stateOf('radarr'));
    const before = stateOf('sonarr').scan.checkedAt;
    hanging.behaviour = 'silent';
    await browser.post('/api/scan.start');
    for (const end = performance.now() + 5000; performance.now() < end; await Bun.sleep(50)) {
      const started = performance.now();
      connections = (await browser.post('/api/overview')).json.connections;
      // Far below the time after which the hanging app is given up. Waiting for that one would take longer.
      expect(performance.now() - started).toBeLessThan(5000);
      if (stateOf('sonarr').scan.checkedAt > before) break;
    }
    // Both were read before already. Only the date shows that the healthy one was read again.
    expect(stateOf('sonarr').scan.checkedAt).toBeGreaterThan(before);
    expect(stateOf('sonarr').scan.state).toBe('done');
    expect(stateOf('sonarr').totals.monitored).toBeGreaterThan(200);
    expect(stateOf('radarr').scan.state).toBe('running');
    // The last good result stays visible while the new check is still running.
    expect(stateOf('radarr').scan.checkedAt).not.toBeNull();
    app.stop();
    hanging.stop();
    healthy.stop();
  });
});

describe('a check', () => {
  const manySeries = () => {
    const data = emptyData();
    for (let i = 0; i < 80; i++) addEpisode(data, addSeries(data, `Serie ${i}`), 1, 1);
    return data;
  };
  const connected = async (arr: FakeArr, longest?: number) => {
    const connections = new Connections(new WorkerStore(tempDir()), new Vault('x'.repeat(40)), async () => {});
    const { id } = await connections.create({ name: 'x', kind: arr.kind, url: arr.url, key: arr.key });
    return { id, scanner: new Scanner(connections, () => {}, loadLibrary, longest) };
  };

  test('ends at once when the connection is deleted', async () => {
    const arr = startFakeArr('sonarr', { data: manySeries() });
    const { id, scanner } = await connected(arr);
    const scan = scanner.scan(id);
    while (arr.seen.length < 10) await Bun.sleep(1);
    scanner.forget(id);
    const asked = arr.seen.length;
    await scan;
    await Bun.sleep(100);
    // Four requests at a time may already have been on their way.
    expect(arr.seen.length).toBeLessThanOrEqual(asked + 4);
    arr.stop();
  });

  test('asks for nothing more after the first failure', async () => {
    const data = manySeries();
    // One unreadable answer among many good ones.
    Object.assign(data.episodes[10] ?? {}, { seasonNumber: 'eleven' });
    const arr = startFakeArr('sonarr', { data });
    const { id, scanner } = await connected(arr);
    await scanner.scan(id);
    expect(scanner.view(id)).toMatchObject({ state: 'failed', error: 'unexpected_answer' });
    await Bun.sleep(200);
    expect(arr.seen.length).toBeLessThan(40);
    arr.stop();
  });

  test('of an app that answers just quickly enough every time does not go on forever', async () => {
    const arr = startFakeArr('sonarr', { data: manySeries() });
    const { id, scanner } = await connected(arr, 1000);
    arr.onRequest = () => Bun.sleep(200);
    const started = performance.now();
    await scanner.scan(id);
    expect(performance.now() - started).toBeLessThan(4000);
    expect(scanner.view(id)).toMatchObject({ state: 'failed', error: 'timeout' });
    // Several answers did arrive in time. It was all of them together that took too long.
    expect(arr.seen.length).toBeGreaterThan(4);
    arr.stop();
  });
});

test('absurd values from an app break no page', async () => {
  const locked = Array.from({ length: 400 }, (_, i) => profile({ id: 100 + i, name: 'P'.repeat(500) + i, upgradeAllowed: false }));
  const codes = (from: number) => Array.from({ length: 300 }, (_, i) => String.fromCharCode(from, 97 + (i % 26), 97 + Math.floor(i / 26))).join('/');
  const extreme = profile({ minFormatScore: -(2 ** 31), cutoffFormatScore: 2 ** 31 - 1 });
  const data = emptyData({ profiles: [extreme, ...locked], mediaManagement: { enableMediaInfo: false } });
  const long = 'Ü'.repeat(5000);
  locked.forEach(({ id }) => addMovie(data, long, { profile: id as number, file: { score: -(2 ** 31), quality: long } }));
  for (let i = 0; i < 300; i++) addMovie(data, long, { file: { score: 2 ** 31 - 1, languages: Array(100).fill('German'), audio: codes(120) } });
  for (let i = 0; i < 100; i++) addMovie(data, long, { file: { score: -(2 ** 31) } });
  addMovie(data, long, { file: null, lastSearch: 90_000_000 });
  addMovie(data, long, { file: null, released: -90_000_000 });
  const series = addSeries(data, long);
  for (let i = 0; i < 2500; i++) Object.assign(addEpisode(data, series, 100_000, i, { file: null }), { title: long });

  const { app, browser } = await signedIn();
  const apps = [startFakeArr('radarr', { data }), startFakeArr('sonarr', { data })];
  for (const { kind, url, key } of apps) await browser.post('/api/connections.create', { name: kind, kind, url, key });
  for (const { connection, scan } of await browser.settled()) {
    expect(scan).toMatchObject({ state: 'done', error: null });
    for (const [name, input] of [
      ['findings', { connection: connection.id, page: 1 }],
      ['plan', { connection: connection.id, page: 1 }],
      ['hints', {}],
    ] as const) {
      const { status, json } = await browser.post(`/api/${name}`, input);
      expect(`${name} ${status} ${Object.values(json).some((part) => Array.isArray(part) && part.length > 0)}`).toBe(`${name} 200 true`);
    }
  }
  app.stop();
  for (const arr of apps) arr.stop();
});

describe('addresses', () => {
  test('of cloud credential services and special ranges are never contacted', () => {
    const forbidden = [
      '169.254.169.254',
      '169.254.0.1',
      '100.100.100.200',
      '0.0.0.0',
      '224.0.0.1',
      '255.255.255.255',
      '::',
      'fe80::1',
      'ff02::1',
      'fd00:ec2::254',
      'fd00:c1::a9fe:a9fe',
      'fd20:ce::254',
      '168.63.129.16',
      '64:ff9b:1::a9fe:a9fe',
      '::ffff:169.254.169.254',
      '64:ff9b::a9fe:a9fe',
      'not an address',
      '',
    ];
    for (const ip of forbidden) expect(`${ip} ${isBlocked(ip)}`).toBe(`${ip} true`);
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.5', '172.18.0.2', '::1', 'fd12:3456::1', 'fd20:ce::1', '100.64.1.1', '8.8.8.8']) {
      expect(`${ip} ${isBlocked(ip)}`).toBe(`${ip} false`);
    }
  });

  test('cannot be disguised by another notation or by a name', async () => {
    const written = ['2852039166', '0xa9fea9fe', '0251.0376.0251.0376', '169.254.43518', '[::ffff:a9fe:a9fe]', '[::ffff:169.254.169.254]'];
    for (const host of written) {
      const address = cleanAddress(`http://${host}`);
      expect(address).not.toBeNull();
      expect(`${host} ${await leadsToBlocked(new URL(address ?? '').hostname)}`).toBe(`${host} true`);
    }
    expect(await leadsToBlocked('radarr.example', async () => ['169.254.169.254'])).toBe(true);
    expect(await leadsToBlocked('radarr.example', async () => ['10.0.0.1', 'fe80::1'])).toBe(true);
    expect(await leadsToBlocked('radarr.example', async () => [])).toBe(true);
    expect(await leadsToBlocked('radarr.example', async () => ['10.0.0.1'])).toBe(false);
  });

  test('are only accepted in a simple form', () => {
    const accepted = {
      'http://10.1.2.3:7878': 'http://10.1.2.3:7878',
      ' http://10.1.2.3:7878/ ': 'http://10.1.2.3:7878',
      '10.1.2.3:7878': 'http://10.1.2.3:7878',
      'radarr:7878': 'http://radarr:7878',
      'HTTPS://Radarr.Example.org/radarr/': 'https://radarr.example.org/radarr',
      // Stored as resolved, so what is checked is also what is called.
      'http://host/a/%2e%2e/x': 'http://host/x',
    };
    for (const [typed, clean] of Object.entries(accepted)) expect(cleanAddress(typed)).toBe(clean);
    const refused = [
      '',
      'file:///etc/passwd',
      'ftp://host',
      'javascript://x',
      'gopher://host',
      'http://user:secret@host',
      'http://user@host',
      'http://host?x=1',
      'http://host#x',
      'http://host/a b',
      'http://host/a;b',
      // Fits when typed, but becomes much longer in the form that is stored.
      `http://${'ü.'.repeat(60)}example/${'a'.repeat(50)}`,
      'http://',
      'http://ho st',
    ];
    for (const typed of refused) expect(`${typed} ${cleanAddress(typed)}`).toBe(`${typed} null`);
  });
});
