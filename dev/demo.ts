/**
 * Starts Retrievarr with invented movies and series, without touching a real Radarr or Sonarr. Two
 * apps are connected, and one of them has been searched for a few days. A third one is waiting to be
 * connected by hand. All data is deleted at the end.
 */
import { mkdtempSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DEFAULT_PORT } from '../src/shared/config.ts';
import { removeFolder } from '../src/start.ts';
import { Connections } from '../src/worker/connections.ts';
import { Scanner } from '../src/worker/scanner.ts';
import { Searcher } from '../src/worker/searcher.ts';
import { WorkerStore } from '../src/worker/store.ts';
import { Vault } from '../src/worker/vault.ts';
import { startFakeArr, type FakeArr } from './fake-arr.ts';
import { demoData, file } from './sample.ts';

const PREFIX = 'retrievarr-demo-';
const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
// What an earlier demo had to leave behind, for example because the computer was switched off.
for (const path of readdirSync(tmpdir()).filter((name) => name.startsWith(PREFIX)).map((name) => join(tmpdir(), name))) {
  if ((statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0) >= Date.now() - DAY) continue;
  try {
    rmSync(path, { recursive: true, force: true });
  } catch {
    // It belongs to someone else or is still locked. The next demo tries again.
  }
}

const folder = mkdtempSync(resolve(tmpdir(), PREFIX));
// So that the next demo does not take this one for a leftover, however long it runs.
setInterval(() => utimesSync(folder, new Date(), new Date()), DAY / 24).unref();
const [radarr, sonarr] = [startFakeArr('radarr', { data: demoData() }), startFakeArr('sonarr', { data: demoData() })];
const spare = startFakeArr('radarr', { data: demoData() });

const data = join(folder, 'data');
const secret = join(folder, 'secret', 'master.key');
const store = new WorkerStore(join(data, 'worker'));
const connections = new Connections(store, Vault.open(secret), async () => {});
const { id } = await connections.create({ name: 'Radarr', kind: 'radarr', url: radarr.url, key: radarr.key });
await connections.create({ name: 'Sonarr', kind: 'sonarr', url: sonarr.url, key: sonarr.key });
store.setActive(id, true);
await letPass(9);
store.close();

/** Lets the last days pass in a moment, so that there is a history to look at. */
async function letPass(days: number): Promise<void> {
  const clock = { now: Date.now() - days * DAY };
  const now = () => clock.now;
  Object.assign(radarr, { now, uptime: now });
  findSometimes(radarr, 0);
  const silent = () => {};
  const scanner = new Scanner(connections, silent, undefined, undefined, now);
  const searcher = new Searcher({ store, connections, scanner, log: silent }, now, undefined, now);
  for (let i = 0; clock.now < Date.now() - 20 * MINUTE; i++) {
    await scanner.scan(id);
    // One step starts a search, and the next one looks what has become of it.
    for (let step = 0; step < 2; step++) await searcher.step(id);
    clock.now += (300 + ((i * 37) % 100)) * MINUTE;
  }
  scanner.stop();
  searcher.stop();
  Object.assign(radarr, { now: Date.now, uptime: Date.now, takes: MINUTE / 2 });
  findSometimes(radarr, 2 * MINUTE);
  // Two more that someone else has started, and one of them has got stuck.
  const others = radarr.data.movies.filter(({ hasFile, isAvailable, monitored }) => !hasFile && isAvailable && monitored).slice(-2);
  const download = (movie: (typeof others)[number], status: string) => ({ movieId: movie.id, downloadId: `other-${movie.id}`, status, sizeleft: 6e9 });
  radarr.queue.push(...others.map((movie, index) => download(movie, index === 0 ? 'downloading' : 'paused')));
}

/** Every fourth search finds something better. It stands in the queue for a while, and is there afterwards. */
function findSometimes(arr: FakeArr, loads: number): void {
  arr.brings = ({ id: number, items }) => {
    const movie = arr.data.movies.find((one) => one.id === items[0]);
    if (!movie || number % 4 > 0) return 0;
    const download = { movieId: movie.id, downloadId: `demo-${number}`, status: 'downloading', sizeleft: 8e9 };
    const arrive = () => {
      const better = file({ score: 12_500, quality: 'Bluray-1080p' });
      Object.assign(movie, { hasFile: true, movieFileId: better.id });
      arr.data.movieFiles = [...arr.data.movieFiles.filter((one) => one.movieId !== movie.id), { movieId: movie.id, ...better }];
      arr.queue = arr.queue.filter((one) => one !== download);
    };
    if (loads === 0) arrive();
    else {
      arr.queue.push(download);
      setTimeout(arrive, loads).unref();
    }
    return 1;
  };
}

console.log(`\n  Demo: http://127.0.0.1:${process.env.RETRIEVARR_PORT ?? DEFAULT_PORT}`);
console.log(`  Radarr to try out the form: ${spare.url.replace('http://', '')}  API key: ${spare.key}`);
console.log('  Searching is already switched on for Radarr. Sonarr is still in the dry run.');
console.log('  Everything here is invented and deleted at the end. Please do not enter a real API key.');

const program = Bun.spawn([process.execPath, resolve(import.meta.dir, '../src/start.ts')], {
  env: {
    ...process.env,
    RETRIEVARR_DATA: data,
    RETRIEVARR_SECRET_FILE: secret,
    // Ends it if the demo is killed and can no longer do that itself.
    BUN_FEATURE_FLAG_NO_ORPHANS: '1',
  },
  stdio: ['ignore', 'inherit', 'inherit'],
});

process.on('SIGTERM', () => program.kill());
// Ctrl+C and closing the window usually reach the program as well, so it may end on its own first.
for (const signal of ['SIGINT', 'SIGHUP'] as const) process.on(signal, () => setTimeout(() => program.kill(), 2000));
const code = await program.exited;
for (const arr of [radarr, sonarr, spare]) arr.stop();
if (!(await removeFolder(folder))) console.error(`Please delete this folder yourself: ${folder}`);
process.exit(code);
