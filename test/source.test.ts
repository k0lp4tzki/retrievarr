/** Rules for the source code itself. They stop mistakes that no single request would reveal. */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const project = join(import.meta.dir, '..');
const SKIP = new Set(['node_modules', 'data', 'secret', '.git']);

function filesBelow(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesBelow(path) : [path];
  });
}

const files = filesBelow(project).map((path) => ({
  name: relative(project, path).replaceAll('\\', '/'),
  text: readFileSync(path, 'utf8'),
}));
const code = files.filter(({ name }) => /^src\/.*\.(ts|js)$/.test(name));
const where = (pattern: RegExp, among = code): string[] => among.filter(({ text }) => pattern.test(text)).map(({ name }) => name);

describe('dependencies', () => {
  const manifest = JSON.parse(files.find(({ name }) => name === 'package.json')?.text ?? '{}');

  test('the running program has none', () => {
    expect(manifest.dependencies).toBeUndefined();
    const imported = code.flatMap(({ text }) => [...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)['"`]([^'"`\n]+)/g)].map((match) => match[1] ?? ''));
    expect(imported.length).toBeGreaterThan(30);
    expect(imported.filter((name) => !/^(node:|bun:|\.{0,2}\/)/.test(name))).toEqual([]);
  });

  test('development tools have fixed versions and nothing runs on install', () => {
    for (const version of Object.values(manifest.devDependencies)) expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.trustedDependencies).toBeUndefined();
    expect(Object.keys(manifest.scripts).filter((name) => /install|prepare/.test(name))).toEqual([]);
    expect(existsSync(join(project, 'bun.lock'))).toBe(true);
  });

  test('Bun reads no stray .env file and reports nothing to its makers', () => {
    const settings = files.find(({ name }) => name === 'bunfig.toml')?.text ?? '';
    // Both stand at the top. Below a [heading], they would mean nothing.
    const [top = ''] = settings.split(/^\[/m);
    expect(top).toMatch(/^env = false$/m);
    expect(top).toMatch(/^telemetry = false$/m);
  });

  test('the package cannot be published by accident', () => {
    expect(manifest.private).toBe(true);
  });
});

describe('secrets', () => {
  test('are not in the repository', () => {
    const suspicious = [
      /\b[0-9a-f]{32}\b/i,
      /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
      /\bgh[pousr]_[A-Za-z0-9]{20,}/,
      /\bAKIA[0-9A-Z]{16}\b/,
      /\bxox[abprs]-/,
      /\b(?:password|passwort|api_?key|secret|token)\s*[:=]\s*['"][^'"\s]{12,}['"]/i,
    ];
    // Checksums of packages are not secrets.
    const checked = files.filter(({ name }) => name !== 'bun.lock');
    expect(checked.length).toBeGreaterThan(30);
    for (const pattern of suspicious) expect(where(pattern, checked)).toEqual([]);
  });
});

describe('foreign text', () => {
  test('is never turned into markup or code', () => {
    const risky = /innerHTML|outerHTML|insertAdjacentHTML|setHTML|document\.write|srcdoc|createContextualFragment|DOMParser|\beval\(|new Function|javascript:/;
    expect(where(risky)).toEqual([]);
  });

  test('never becomes part of a database command', () => {
    // Values are always bound. The only commands built from text would show up here.
    expect(where(/\.(?:query|run|prepare|exec)\([^)]*\$\{/)).toEqual([]);
  });
});

describe('connections to the outside', () => {
  test('exist in three places only', () => {
    const local = ['src/container.ts', 'src/worker/server.ts'];
    expect(where(/\bfetch\(/).sort()).toEqual([...local, 'src/web/public/shared.js', 'src/web/worker-client.ts', 'src/worker/arr.ts'].sort());
    // Two more only ask whether the program itself still answers: at its own port, or at the socket.
    const asked = code.filter(({ name }) => local.includes(name)).flatMap(({ text }) => [...text.matchAll(/\bfetch\(([^,]*),( \{ unix: \w+,)?/g)].map((match) => `${match[1]}${match[2] ?? ''}`));
    expect(asked.sort()).toEqual(["'http://worker/' { unix: path,", "'http://worker/' { unix: socket,", '`http://127.0.0.1:${port}/health`']);
    expect(where(/node:(?:http|https|net|tls|dgram|child_process)'|WebSocket|Bun\.(?:connect|udpSocket|\$)|sendBeacon|EventSource|XMLHttpRequest/).sort()).toEqual([
      'src/shared/address.ts',
      'src/shared/config.ts',
      'src/web/net.ts',
    ]);
    // Those three only use helpers that judge addresses.
    for (const name of ['src/shared/address.ts', 'src/shared/config.ts', 'src/web/net.ts']) {
      const text = code.find((file) => file.name === name)?.text ?? '';
      expect(text).toMatch(/import \{ (?:BlockList, )?isIP \} from 'node:net'/);
    }
  });

  test('to Radarr and Sonarr can only read, except for one address', () => {
    const client = code.find(({ name }) => name === 'src/worker/arr.ts')?.text ?? '';
    expect([...client.matchAll(/method: '([A-Z]+)'/g)].map((match) => match[1])).toEqual(['POST', 'GET']);
    expect(client.match(/method/g)).toHaveLength(3);
    expect(client.match(/\bfetch\(/g)).toHaveLength(1);
    expect(client.match(/redirect: '\w+'/g)).toEqual(["redirect: 'manual'"]);
    // A message with content goes to one fixed address, and has to ask for permission first.
    expect(client).toContain("if ('body' in call) return new URL(`${base}/api/v3/command`);");
    expect(client).toMatch(/if \('body' in call\) call\.permit\(\);\n  return understood\(signal, async \(\) => \{\n    const response = await fetch\(/);
    expect(client.match(/\/api\/v3\//g)).toHaveLength(2);
  });

  test('name three searches and no other task of the apps', () => {
    const client = code.find(({ name }) => name === 'src/worker/arr.ts')?.text ?? '';
    const three = ['MoviesSearch', 'EpisodeSearch', 'SeasonSearch'];
    expect([...client.matchAll(/\bname: ['"`]?(\w+)/g)].map((match) => match[1])).toEqual(three);
    const quoted = code.flatMap(({ text }) => [...text.matchAll(/['"`](\w+Search)['"`]/g)].map((match) => match[1] ?? ''));
    expect(quoted.filter((name) => /^[A-Z]/.test(name)).toSorted()).toEqual(three.toSorted());
    // Tasks of the apps that change or delete something, or search for everything at once.
    const others = /Rescan|Refresh(?:Movie|Series)|Rename(?:Files|Movie|Series)|Missing\w*Search|CutoffUnmet\w*Search|SeriesSearch|RssSync|EmptyRecycleBin|ApplicationUpdate|Backup\b|DownloadedMoviesScan|ManualImport/;
    expect(where(others)).toEqual([]);
  });

  test('never go without a valid certificate', () => {
    const mentions = code.flatMap(({ text }) => [...text.matchAll(/(rejectUnauthorized|TLS_REJECT)\W*(\w+)/gi)].map((match) => match[2]));
    expect(mentions).toEqual(['true']);
  });

  test('name no foreign server anywhere in the program', () => {
    const addresses = code.flatMap(({ text }) => [...text.matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]*)/gi)].map((match) => match[1]));
    // The last one is the name of a kind of picture. No browser ever asks it.
    expect([...new Set(addresses)].sort()).toEqual(['127.0.0.1', 'IP-ADDRESS-OF-THE-SERVER', 'retrievarr.example.org', 'worker', 'www.w3.org']);
    expect(addresses.filter((name) => name === 'www.w3.org')).toHaveLength(1);
    const drawn = code.flatMap(({ text }) => text.split('\n').filter((line) => line.includes('createElementNS')));
    expect(drawn.map((line) => line.trim())).toEqual(["const node = document.createElementNS('http://www.w3.org/2000/svg', tag);"]);
  });
});

describe('separation', () => {
  const importsOf = (folder: string) =>
    code
      .filter(({ name }) => name.startsWith(folder))
      .flatMap(({ text }) => [...text.matchAll(/(?:from|import)\s*\(?\s*['"`](\.[^'"`]+)/g)].map((match) => match[1] ?? ''));

  test('the web process contains no code that can open keys', () => {
    expect(importsOf('src/web/').filter((path) => path.includes('worker/'))).toEqual([]);
    expect(importsOf('src/worker/').filter((path) => path.includes('web/'))).toEqual([]);
    expect(importsOf('src/shared/').filter((path) => /web\/|worker\//.test(path))).toEqual([]);
  });

  test('settings come from the known list only', () => {
    const names = new Set(code.flatMap(({ text }) => text.match(/\bRETRIEVARR_[A-Z_]+[A-Z]\b/g) ?? []));
    expect([...names].sort()).toEqual([
      'RETRIEVARR_DATA',
      'RETRIEVARR_HOST',
      'RETRIEVARR_PORT',
      'RETRIEVARR_PUBLIC_URL',
      'RETRIEVARR_SECRET_FILE',
      'RETRIEVARR_SOCKET',
      'RETRIEVARR_TRUSTED_PROXIES',
    ]);
    expect(where(/process\.env/).sort()).toEqual([
      'src/container.ts',
      'src/reset-login.ts',
      'src/shared/guard.ts',
      'src/start.ts',
      'src/web/main.ts',
      'src/worker/main.ts',
    ]);
  });
});
