import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { startFakeArr } from '../dev/fake-arr.ts';
import { addEpisode, addMovie, addSeries, emptyData, profile, type Data } from '../dev/sample.ts';
import { KINDS, type Kind } from '../src/shared/protocol.ts';
import { classify, isLocked, loadLibrary, OLDEST, type Entry, type MediaFile } from '../src/worker/library.ts';
import { audioCodes, storedButNotHeard } from '../src/worker/languages.ts';

async function load(kind: Kind, data: Data) {
  const arr = startFakeArr(kind, { data });
  try {
    return { library: await loadLibrary(arr), seen: arr.seen };
  } finally {
    arr.stop();
  }
}

describe('sorting by the rules of the profile', () => {
  const rules = { id: 1, name: 'p', upgrades: true, allowed: new Set([3]), cutoff: '1080p', minScore: 7000, targetScore: 11_000, rules: 'r' };
  const make = (file: Partial<MediaFile> | null, changes: Partial<typeof rules> = {}, available = true) => ({
    available,
    profile: { ...rules, ...changes },
    file: file && { id: 1, score: 0, belowCutoff: false, qualityId: 3, quality: 'x', proper: false, unheard: [], audio: null, ...file },
  });
  const item = (...parts: Parameters<typeof make>) => classify(make(...parts));

  test('each case gets the right reason', () => {
    expect(item(null)).toBe('missing');
    expect(item(null, {}, false)).toBeNull();
    expect(item({ score: 6999 })).toBe('violates');
    expect(item({ score: 7000 })).toBe('score');
    expect(item({ score: 10_999 })).toBe('score');
    expect(item({ score: 11_000 })).toBeNull();
    expect(item({ score: 12_000, belowCutoff: true })).toBe('quality');
    expect(item({ score: 8000, belowCutoff: true })).toBe('quality');
    expect(item({ score: -25_000, belowCutoff: true })).toBe('violates');
  });

  test('without upgrades in the profile, only missing items count', () => {
    expect(item({ score: -25_000, belowCutoff: true }, { upgrades: false })).toBeNull();
    expect(item(null, { upgrades: false })).toBe('missing');
  });

  test('a quality above the cutoff that the profile does not allow is never searched, because nothing can replace it', () => {
    const unwanted = { qualityId: 19 };
    expect(item({ score: -25_000, ...unwanted })).toBeNull();
    expect(item({ score: 9000, ...unwanted })).toBeNull();
    // Below the cutoff, a better quality is always welcome.
    expect(item({ score: -25_000, belowCutoff: true, ...unwanted })).toBe('violates');
    expect(item({ score: 9000, belowCutoff: true, ...unwanted })).toBe('quality');
  });

  test('what the app would never replace is not called finished', () => {
    expect(isLocked(make({ score: 9000, qualityId: 19 }))).toBe(true);
    expect(isLocked(make({ score: 12_000 }, { upgrades: false }))).toBe(true);
    for (const other of [make({ score: 11_000, qualityId: 19 }), make({ score: 9000 }), make(null), make(null, { upgrades: false })]) {
      expect(isLocked(other)).toBe(false);
    }
  });

  test('nothing is searched that the app would turn down anyway', () => {
    // Target below the minimum: the app is satisfied, although the minimum is not reached.
    expect(item({ score: 5000 }, { targetScore: 0 })).toBeNull();
    expect(item({ score: 5000, belowCutoff: true }, { targetScore: 0 })).toBe('violates');
    expect(item({ score: -1 }, { minScore: 0, targetScore: 0 })).toBe('violates');
  });
});

describe('Radarr', () => {
  test('only monitored movies count, with name, cutoff group and score', async () => {
    const data = emptyData();
    addMovie(data, 'Fertig');
    addMovie(data, 'Englisch', { file: { score: -25_000, quality: 'Bluray-1080p' } });
    addMovie(data, 'Nicht überwacht', { monitored: false, file: { score: -25_000 } });
    addMovie(data, 'Kommt noch', { file: null, available: false, released: -30 });
    const { library } = await load('radarr', data);
    const byTitle = new Map(library.entries.map((entry) => [entry.title, entry]));
    expect([...byTitle.keys()]).toEqual(['Fertig (2020)', 'Englisch (2020)', 'Kommt noch (2020)']);
    expect(byTitle.get('Englisch (2020)')).toMatchObject({
      reason: 'violates',
      file: { score: -25_000, quality: 'Bluray-1080p' },
      profile: { cutoff: '1080p', minScore: 7000, targetScore: 11_000 },
    });
    expect(byTitle.get('Fertig (2020)')?.reason).toBeNull();
    expect(byTitle.get('Kommt noch (2020)')).toMatchObject({ reason: null, available: false });
  });

  test('large libraries are read completely', async () => {
    const data = emptyData();
    for (let i = 0; i < 173; i++) addMovie(data, `Film ${i}`, { file: { score: i } });
    const { library, seen } = await load('radarr', data);
    expect(library.entries.map((entry) => entry.file?.score)).toEqual(Array.from({ length: 173 }, (_, i) => i));
    expect(seen.filter(({ path }) => path.endsWith('/moviefile'))).toHaveLength(4);
  });

  test('a file that vanishes while reading does not stop the check', async () => {
    const data = emptyData();
    addMovie(data, 'Bleibt');
    addMovie(data, 'Verschwindet');
    data.movieFiles.pop();
    const { library } = await load('radarr', data);
    expect(library.entries.map((entry) => entry.title)).toEqual(['Bleibt (2020)']);
    // It is not in the list, but it still counts as one that had a file.
    expect(library.unread).toEqual([data.movies[1]?.id as number]);
  });

  test('a movie of which Radarr does not know yet whether it has a file waits for the next check', async () => {
    const data = emptyData();
    addMovie(data, 'Bekannt');
    addMovie(data, 'Gerade erst hinzugefügt', { file: null });
    delete data.movies[1]?.hasFile;
    const { library } = await load('radarr', data);
    expect(library.entries.map((entry) => entry.title)).toEqual(['Bekannt (2020)']);
  });

  test('something is only missing once it has been released, whatever minimum availability is set', async () => {
    const data = emptyData();
    const nextYear = new Date().getUTCFullYear() + 1;
    addMovie(data, 'Erschienen', { file: null });
    addMovie(data, 'Angekündigt', { file: null, released: -200 });
    addMovie(data, 'Noch nicht verfügbar', { file: null, available: false });
    addMovie(data, 'Alt, ohne Datum', { file: null, released: null, year: 1962 });
    addMovie(data, 'Ohne Datum', { file: null, released: null, year: nextYear });
    addMovie(data, 'Ohne alles', { file: null, released: null, year: 0 });
    const { library } = await load('radarr', data);
    const missing = library.entries.filter((entry) => entry.reason === 'missing').map((entry) => entry.title);
    expect(library.entries).toHaveLength(6);
    expect(missing).toEqual(['Erschienen (2020)', 'Alt, ohne Datum (1962)']);
  });

  test('allowed qualities are read from single entries and from groups', async () => {
    const data = emptyData();
    addMovie(data, 'Aus einer Gruppe', { file: { quality: 'Bluray-1080p', score: 9000 } });
    addMovie(data, 'Nicht erlaubt', { file: { quality: 'Bluray-2160p', score: 9000 } });
    addMovie(data, 'Zweite Ausgabe', { file: { revision: 2 } });
    const { library } = await load('radarr', data);
    expect([...(library.entries[0]?.profile.allowed ?? [])].sort()).toEqual([1, 3, 4, 5, 6, 7]);
    expect(library.entries.map((entry) => entry.reason)).toEqual(['score', null, null]);
    expect(library.entries.map(isLocked)).toEqual([false, true, false]);
    expect(library.entries.map((entry) => entry.file?.proper)).toEqual([false, false, true]);
  });

  test('a single quality as cutoff also gets its name', async () => {
    const data = emptyData({ profiles: [profile({ cutoff: 1 })] });
    addMovie(data, 'Film');
    const { library } = await load('radarr', data);
    expect(library.entries[0]?.profile.cutoff).toBe('SDTV');
  });
});

test('counting begins anew with every change of a profile that can make another release fit, but not with its name', async () => {
  const rulesOf = async (changes: Parameters<typeof profile>[0]) => {
    const { library } = await load('radarr', emptyData({ profiles: [profile(changes)] }));
    return library.profiles.get(9)?.rules;
  };
  const before = await rulesOf({});
  expect(before).toBeString();
  expect(await rulesOf({ name: 'Anders' })).toBe(before);
  for (const changes of [
    { language: { id: 4, name: 'German' } },
    { language: null },
    { minUpgradeFormatScore: 500 },
    { minFormatScore: 6999 },
    { formatItems: [{ format: 1, score: 5 }] },
  ]) {
    expect(await rulesOf(changes)).not.toBe(before);
  }
});

test('every score that fits into the apps is accepted, because some use the largest one as "never enough"', async () => {
  const [smallest, largest] = [-(2 ** 31), 2 ** 31 - 1];
  for (const kind of KINDS) {
    const data = emptyData({ profiles: [profile({ minFormatScore: smallest, cutoffFormatScore: largest })] });
    const series = addSeries(data, 'Serie');
    [smallest, largest].forEach((score, episode) => {
      addMovie(data, 'Film', { file: { score } });
      addEpisode(data, series, 1, episode, { file: { score } });
    });
    const { library } = await load(kind, data);
    expect(library.entries.map(({ file, reason }) => [file?.score, reason])).toEqual([[smallest, 'score'], [largest, null]]);
  }
});

describe('Sonarr', () => {
  test('only monitored episodes of monitored series count, and only once they have aired', async () => {
    const data = emptyData();
    const series = addSeries(data, 'Serie');
    addEpisode(data, series, 1, 1);
    addEpisode(data, series, 1, 2, { file: null });
    addEpisode(data, series, 1, 3, { file: null, monitored: false });
    addEpisode(data, series, 1, 4, { file: null, released: -5 });
    addEpisode(data, series, 1, 5, { file: null, released: null });
    const ignored = addSeries(data, 'Ignoriert', { monitored: false });
    addEpisode(data, ignored, 1, 1, { file: null });
    const { library, seen } = await load('sonarr', data);
    const summary = library.entries.map((entry: Entry) => `${entry.title} ${entry.episode} ${entry.reason}`);
    expect(summary).toEqual(['Serie 1 null', 'Serie 2 missing', 'Serie 4 null', 'Serie 5 null']);
    expect(seen.filter(({ query }) => query.includes(`seriesId=${ignored}`))).toEqual([]);
  });

  test('a season with an episode that is not monitored is marked, because Sonarr turns down every pack of it', async () => {
    const data = emptyData();
    const series = addSeries(data, 'Serie');
    for (const season of [1, 2]) for (const episode of [1, 2, 3]) addEpisode(data, series, season, episode, { file: null, monitored: season + episode !== 4 });
    addEpisode(data, series, 2, 4);
    delete data.episodes.at(-1)?.episodeFile;
    const { library } = await load('sonarr', data);
    expect(library.entries.map(({ season, episode, packed }) => [season, episode, packed])).toEqual([
      [1, 1, false],
      [1, 2, false],
      [2, 1, false],
      [2, 3, false],
    ]);
    expect(library.unread).toEqual([data.episodes.at(-1)?.id as number]);
  });

  test('specials and anime are marked, because Sonarr asks for each of their episodes anyway', async () => {
    const data = emptyData();
    const [series, anime] = [addSeries(data, 'Serie'), addSeries(data, 'Anime', { type: 'anime' })];
    for (const [id, season] of [[series, 0], [series, 1], [anime, 0], [anime, 1]] as const) addEpisode(data, id, season, 1);
    const { library } = await load('sonarr', data);
    expect(library.entries.map((entry) => `${entry.title} ${entry.season} ${entry.bundled}`)).toEqual([
      'Serie 0 false',
      'Serie 1 true',
      'Anime 0 false',
      'Anime 1 false',
    ]);
  });
});

describe('the app behind an address', () => {
  test('has to be the chosen one', async () => {
    const sonarr = startFakeArr('sonarr');
    await expect(loadLibrary({ kind: 'radarr', url: sonarr.url, key: sonarr.key })).rejects.toMatchObject({ code: 'wrong_app' });
    sonarr.stop();
  });

  test('must not be too old, because old versions leave out files without saying so', async () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    for (const kind of KINDS) {
      const arr = startFakeArr(kind);
      const [major = 0, minor = 0, patch = 0] = OLDEST[kind].split('.').map(Number);
      for (const version of [`${major - 1}.99.99.9999`, `${major}.${minor}.${patch - 1}.9999`, `${major}.${minor}`]) {
        arr.version = version;
        await expect(loadLibrary(arr)).rejects.toMatchObject({ code: 'too_old' });
      }
      for (const version of [`${OLDEST[kind]}.1`, `${major}.${minor + 1}.0.1`, `${major + 1}.0.0.1`, 'eigener Bau']) {
        arr.version = version;
        expect((await loadLibrary(arr)).version).toBe(version);
      }
      arr.stop();
      expect(readme).toContain(OLDEST[kind]);
    }
  });
});

describe('stored language and audio track', () => {
  test('a stored language without a track is noticed', () => {
    expect(storedButNotHeard(['German'], ['fre', 'eng'])).toEqual(['German']);
    expect(storedButNotHeard(['German', 'English'], ['eng'])).toEqual(['German']);
  });

  test('both spellings of a code are the same language', () => {
    expect(storedButNotHeard(['German', 'French', 'Dutch', 'Czech'], ['deu', 'fra', 'nld', 'ces'])).toEqual([]);
    expect(storedButNotHeard(['German', 'French', 'Dutch', 'Czech'], ['ger', 'fre', 'dut', 'cze'])).toEqual([]);
  });

  test('additional tracks are fine', () => {
    expect(storedButNotHeard(['German'], ['ger', 'eng', 'jpn'])).toEqual([]);
  });

  test('nothing is claimed when a track has no language or nothing is known', () => {
    expect(storedButNotHeard(['German'], [])).toBeNull();
    // Without a language, with several, without speech, and codes that are not in the list.
    for (const code of ['und', 'mul', 'zxx', 'qaa', 'epo', 'e', 'en']) expect(storedButNotHeard(['German'], ['eng', code])).toBeNull();
    expect(storedButNotHeard(['Unknown', 'Original'], ['eng'])).toEqual([]);
  });

  test('a track in a regional variant counts for the language itself', () => {
    expect(storedButNotHeard(['Portuguese', 'Dutch', 'German'], ['pob', 'vls', 'gsw'])).toEqual([]);
  });

  test('rare codes that the apps translate themselves are known', () => {
    expect(storedButNotHeard(['Romanian', 'Mongolian'], ['mol', 'khk'])).toEqual([]);
    expect(storedButNotHeard(['Mongolian'], ['mvf'])).toEqual([]);
    expect(storedButNotHeard(['Croatian', 'Serbian'], ['scr', 'scc'])).toEqual([]);
  });

  test('codes are read from the text of the app', () => {
    expect(audioCodes('ger/eng/eng', 3)).toEqual(['ger', 'eng']);
    expect(audioCodes('GER / eng', 2)).toEqual(['ger', 'eng']);
    expect(audioCodes(null, 0)).toEqual([]);
    expect(audioCodes('eng,fre/ger', 2)).toEqual(['eng', 'fre', 'ger']);
  });

  test('a track that the app leaves out for lack of a language is noticed by the number of tracks', async () => {
    expect(audioCodes('eng', 2)).toEqual(['eng', 'und']);
    expect(audioCodes('eng/eng', 3)).toEqual(['eng', 'und']);
    // Two languages, but both of the same track.
    expect(audioCodes('eng,fre', 2)).toEqual(['eng', 'fre', 'und']);
    expect(audioCodes('eng/ ', 2)).toEqual(['eng', 'und']);
    expect(audioCodes(null, 1)).toEqual(['und']);
    const data = emptyData();
    addMovie(data, 'Eine Spur', { file: { audio: 'eng' } });
    addMovie(data, 'Zwei Spuren', { file: { audio: 'eng', tracks: 2 } });
    addMovie(data, 'Deutsch', { file: { audio: 'ger/eng' } });
    const { library } = await load('radarr', data);
    // The tracks are only kept where they matter.
    expect(library.entries.map(({ file }) => [file?.unheard, file?.audio])).toEqual([[['German'], 'eng'], [null, null], [[], null]]);
  });

  test('names that every JavaScript object knows are no languages', () => {
    expect(storedButNotHeard(['constructor', '__proto__', 'toString', 'German'], ['eng'])).toEqual(['German']);
  });
});
