/** What an app says about its queue, its folders and itself, right before a search. */
import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { startFakeArr } from '../dev/fake-arr.ts';
import { bytesToCome, countDownloads, itemsIn, readCondition, readDownloads, readRootFolders, rootOf } from '../src/worker/condition.ts';

const arr = startFakeArr('sonarr');
beforeEach(() => void Object.assign(arr, { queue: [], health: [], folders: [], behaviour: 'normal' }));
afterAll(() => arr.stop());

describe('the queue', () => {
  test('counts a season in one download once, and its size as well', async () => {
    arr.queue = [
      ...[1, 2, 3].map((episodeId) => ({ episodeId, seriesId: 7, downloadId: 'pack', status: 'downloading', sizeleft: 900 })),
      { episodeId: 4, seriesId: 7, downloadId: 'one', status: 'paused', sizeleft: 50 },
      // Waits in the app itself and has no number yet.
      { episodeId: 5, seriesId: 8, title: 'Release', status: 'delay', sizeleft: 7 },
      { seriesId: 9, downloadId: 'unknown episode', status: 'completed', sizeleft: 0 },
      { downloadId: 'unknown series', status: 'warning', sizeleft: 3 },
    ];
    const downloads = await readDownloads(arr);
    expect(downloads.map(({ items, series, moving }) => [items, series, moving])).toEqual([
      [[1, 2, 3], null, true],
      [[4], null, false],
      [[5], null, true],
      [[], 9, false],
      [[], null, false],
    ]);
    expect(bytesToCome(downloads)).toBe(960);
    expect(countDownloads(downloads, () => false)).toBe(2);
    expect(countDownloads(downloads, (item) => item === 4)).toBe(3);
    const entries = [1, 6, 10, 11].map((id) => ({ id, series: id > 9 ? 9 : 7 }));
    expect([...itemsIn(downloads, entries)].toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 10, 11]);
  });

  test('may be long, but not endless', async () => {
    const long = (count: number) => Array.from({ length: count }, (_, i) => ({ episodeId: i + 1, downloadId: `d${i}`, title: 'x'.repeat(200), more: 'y'.repeat(200) }));
    arr.queue = long(10_000);
    expect(await readDownloads(arr)).toHaveLength(10_000);
    arr.queue = long(50_001);
    await expect(readDownloads(arr)).rejects.toMatchObject({ code: 'too_large' });
  });

  test('with absurd values is refused or understood as nothing, never as a number that breaks the sum', async () => {
    for (const sizeleft of [-5, '9', null, 1e999, [], {}, true]) {
      arr.queue = [{ episodeId: 1, downloadId: 'a', sizeleft }, { episodeId: 2, downloadId: 'b', sizeleft: 5 }];
      expect([sizeleft, bytesToCome(await readDownloads(arr))]).toEqual([sizeleft, 5]);
    }
    for (const episodeId of [0, -1, 1.5, '1', 1e300, 2 ** 31]) {
      arr.queue = [{ episodeId, downloadId: 'a' }];
      await expect(readDownloads(arr)).rejects.toMatchObject({ code: 'unexpected_answer' });
    }
  });
});

test('one answer that is missing is enough to know nothing', async () => {
  arr.behaviour = 'normal';
  expect(await readCondition(arr)).toEqual({ downloads: [], problem: null });
  for (const broken of ['queue/details', 'health', 'command']) {
    arr.onRequest = ({ path }) => void (arr.behaviour = path.endsWith(broken) ? 'broken' : 'normal');
    await expect(readCondition(arr)).rejects.toMatchObject({ code: 'unexpected_answer' });
  }
  arr.onRequest = () => {};
});

test('a drive that says nonsense about its space does not make the other folders unreadable', async () => {
  const free = [-1, 1.5, 1e300, '9', null, undefined, 7];
  arr.folders = free.map((freeSpace, i) => ({ path: `/f${i}`, accessible: true, freeSpace }));
  expect((await readRootFolders(arr)).map((folder) => folder.free)).toEqual([null, 1.5, 1e300, null, null, null, 7]);
});

test('a folder may name many things that the app does not know, but not without end', async () => {
  const unmapped = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `x${i}`.padEnd(200, 'x'), path: 'y'.repeat(200) }));
  arr.folders = [{ path: '/a', accessible: true, freeSpace: 5, unmappedFolders: unmapped(20_000) }];
  expect(await readRootFolders(arr)).toEqual([{ path: '/a', accessible: true, free: 5 }]);
  arr.folders = [{ path: '/a', accessible: true, freeSpace: 5, unmappedFolders: unmapped(26_000) }];
  await expect(readRootFolders(arr)).rejects.toMatchObject({ code: 'too_large' });
});

test('something lies in the innermost folder that contains it', async () => {
  arr.folders = ['/media', '/media/serien/', 'D:\\Serien\\', '\\\\nas\\tv'].map((path, i) => ({ path, accessible: true, freeSpace: i }));
  const roots = await readRootFolders(arr);
  const cases: [string | null, number | null][] = [
    ['/media/serien/A', 1],
    ['/media/serien', 1],
    ['/media/serien2/A', 0],
    ['/medien/A', null],
    ['d:\\serien\\A\\Staffel 1', 2],
    ['D:/Serien/A', 2],
    ['\\\\NAS\\tv\\A', 3],
    ['', null],
    [null, null],
  ];
  expect(cases.map(([path]) => [path, rootOf(path, roots)?.free ?? null])).toEqual(cases);
});
