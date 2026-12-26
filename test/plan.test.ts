import { describe, expect, test } from 'bun:test';
import { DEFAULT_SETTINGS, REASONS, settings as checkSettings, type Reason, type Settings } from '../src/shared/protocol.ts';
import { classify, type Entry, type Library, type MediaFile } from '../src/worker/library.ts';
import { findHints } from '../src/worker/hints.ts';
import {
  buildPlan,
  dailyBudget,
  mix,
  nextAttempt,
  nextSlot,
  NO_CREDIT,
  spend,
  usedBudget,
  type Attempts,
} from '../src/worker/plan.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 25);
const profile = {
  id: 1,
  name: 'Deutsch',
  upgrades: true,
  allowed: new Set([3]),
  cutoff: '1080p',
  minScore: 7000,
  targetScore: 11_000,
  rules: 'r1',
};

const FILES: Record<Reason, Partial<MediaFile> | null> = {
  violates: { score: -30_000 },
  missing: null,
  quality: { score: 12_000, belowCutoff: true },
  score: { score: 9000 },
};

let nextId = 1;
interface Options {
  title?: string;
  series?: number;
  season?: number;
  episode?: number;
  fileId?: number;
  searched?: number | null;
  released?: number;
  bundled?: boolean;
  packed?: boolean;
  file?: Partial<MediaFile> | null;
}

function entry(reason: Reason | 'done', options: Options = {}): Entry {
  const id = nextId++;
  const wanted = options.file !== undefined ? options.file : reason === 'done' ? {} : FILES[reason];
  const file: MediaFile | null = wanted && {
    id: options.fileId ?? 100_000 + id,
    score: 12_000,
    belowCutoff: false,
    qualityId: 3,
    quality: 'WEBDL-1080p',
    proper: false,
    unheard: [],
    audio: null,
    ...wanted,
  };
  const searched = options.searched === undefined ? 100 : options.searched;
  const raw = {
    id,
    title: options.title ?? `Titel ${id}`,
    series: options.series ?? null,
    season: options.season ?? null,
    episode: options.episode ?? null,
    episodeTitle: null,
    bundled: options.bundled ?? true,
    packed: options.packed ?? true,
    profile,
    available: true,
    released: NOW - (options.released ?? 400) * DAY,
    lastSearch: searched === null ? null : NOW - searched * DAY,
    folder: null,
    file,
  };
  return { ...raw, reason: classify(raw) };
}

const library = (kind: Library['kind'], entries: Entry[], changes: Partial<Library> = {}): Library => ({
  kind,
  version: '1',
  analysis: true,
  recycleBin: true,
  prefersPropers: false,
  profiles: new Map(),
  loading: new Set(),
  unread: [],
  entries,
  ...changes,
});
const many = (count: number, make: (index: number) => Entry): Entry[] => Array.from({ length: count }, (_, i) => make(i));
const plan = (lib: Library, changes: Partial<Settings> = {}) => buildPlan(lib, { ...DEFAULT_SETTINGS, ...changes }, NOW).due;

describe('the order of searches', () => {
  test('a thousand missing titles never push out the upgrades', () => {
    const searches = plan(
      library('radarr', [
        ...many(1000, () => entry('missing')),
        ...many(100, () => entry('violates')),
        ...many(100, () => entry('quality')),
        ...many(100, () => entry('score')),
      ]),
    );
    expect(searches).toHaveLength(1300);
    for (let start = 0; start < 200; start += 10) {
      const ten = searches.slice(start, start + 10).map((search) => search.reason);
      expect(REASONS.map((reason) => ten.filter((r) => r === reason).length)).toEqual([4, 3, 2, 1]);
    }
  });

  test('the share of an empty reason goes to the others', () => {
    const dealt = mix(
      { violates: [], missing: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], quality: [], score: ['s1', 's2'] },
      DEFAULT_SETTINGS.weights,
    );
    expect(dealt.slice(0, 4).filter((x) => x.startsWith('s'))).toHaveLength(1);
    expect(dealt).toHaveLength(8);
  });

  test('never searched comes first, then what has waited longest', () => {
    const titles = plan(
      library('radarr', [
        entry('missing', { title: 'vor zehn Tagen', searched: 10 }),
        entry('missing', { title: 'nie, alt', searched: null, released: 900 }),
        entry('missing', { title: 'lange her', searched: 300 }),
        entry('missing', { title: 'nie, neuer', searched: null, released: 90 }),
      ]),
    ).map((search) => search.title);
    expect(titles).toEqual(['nie, neuer', 'nie, alt', 'lange her', 'vor zehn Tagen']);
  });

  test('weight 0 switches a reason off', () => {
    const lib = library('radarr', REASONS.map((reason) => entry(reason)));
    const weights = { ...DEFAULT_SETTINGS.weights, missing: 0 };
    expect(plan(lib, { weights }).map((search) => search.reason)).toEqual(['violates', 'quality', 'score']);
    expect(plan(lib, { weights: { violates: 0, missing: 0, quality: 0, score: 0 } })).toEqual([]);
  });

  test('new releases are left to the apps for two weeks', () => {
    const lib = library('radarr', [
      entry('missing', { title: '13 Tage', released: 13 }),
      entry('missing', { title: '15 Tage', released: 15 }),
      entry('missing', { title: 'erst in 9 Tagen', released: -9 }),
    ]);
    expect(plan(lib).map((search) => search.title)).toEqual(['15 Tage']);
    expect(plan(lib, { freshDays: 0 }).map((search) => search.title).sort()).toEqual(['13 Tage', '15 Tage']);
  });
});

describe('seasons', () => {
  const season = (count: number, reason: Reason, options: Options = {}) =>
    many(count, (i) => entry(reason, { series: 1, season: 2, episode: i + 1, title: 'Serie', ...options }));

  test('four or more gaps become one search, fewer stay single', () => {
    const settled = entry('done', { series: 1, season: 2, episode: 99, title: 'Serie' });
    const scopes = (count: number) => plan(library('sonarr', [...season(count, 'missing'), settled])).map((search) => search.scope);
    expect([scopes(3), scopes(4)]).toEqual([['episode', 'episode', 'episode'], ['season']]);
    const [search, ...rest] = plan(library('sonarr', season(12, 'missing')));
    expect(rest).toEqual([]);
    expect(search).toMatchObject({ scope: 'season', season: 2, reason: 'missing', score: null, quality: null });
    expect(search?.episodes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  test('of which nothing is there are searched as a whole from two episodes on, because Sonarr takes a pack only then', () => {
    const scopes = (entries: Entry[], changes: Partial<Settings> = {}) => plan(library('sonarr', entries), changes).map(({ scope }) => scope);
    expect([1, 2, 3].map((count) => scopes(season(count, 'missing')))).toEqual([['episode'], ['season'], ['season']]);
    expect(scopes(season(2, 'violates'), { seasonFrom: 50 })).toEqual(['season']);
    // The third one is too new, comes later or is searched on its own. So the season is not open as a whole.
    const third = { series: 1, season: 2, episode: 3, title: 'Serie' };
    expect(scopes([...season(2, 'missing'), entry('missing', { ...third, released: 3 })])).toEqual(['episode', 'episode']);
    expect(scopes([...season(2, 'missing'), entry('missing', { ...third, released: -3 })])).toEqual(['episode', 'episode']);
    // One file for everything is one search anyway.
    expect(scopes(season(2, 'score', { fileId: 700 }))).toEqual(['episode']);
  });

  test('different reasons in one season still need one search only', () => {
    const entries = [
      ...season(2, 'missing'),
      ...many(3, (i) => entry('violates', { series: 1, season: 2, episode: i + 3, title: 'Serie' })),
      ...many(5, (i) => entry('done', { series: 1, season: 2, episode: i + 6, title: 'Serie' })),
    ];
    const searches = plan(library('sonarr', entries));
    expect(searches).toHaveLength(1);
    expect(searches[0]).toMatchObject({ scope: 'season', reason: 'violates', counts: { violates: 3, missing: 2, quality: 0, score: 0 } });
    expect(searches[0]?.episodes).toEqual([1, 2, 3, 4, 5]);
  });

  test('different seasons and series are not mixed', () => {
    const entries = [
      ...season(4, 'missing'),
      ...season(4, 'missing', { season: 3 }),
      ...season(4, 'missing', { series: 2, title: 'Andere' }),
    ];
    expect(plan(library('sonarr', entries)).map((s) => `${s.title} ${s.season}`).sort()).toEqual(['Andere 2', 'Serie 2', 'Serie 3']);
  });

  test('specials and anime stay single, because Sonarr asks for each of their episodes anyway', () => {
    const searches = plan(library('sonarr', season(12, 'missing', { bundled: false })));
    expect(searches).toHaveLength(12);
    expect(new Set(searches.map((search) => search.scope))).toEqual(new Set(['episode']));
  });

  test('a file with several episodes counts once', () => {
    const entries = many(6, (i) => entry('score', { series: 1, season: 1, episode: i + 1, fileId: 500 + Math.floor(i / 2) }));
    entries.push(entry('done', { series: 1, season: 1, episode: 7 }));
    const searches = plan(library('sonarr', entries));
    expect(searches.map((search) => search.scope)).toEqual(['episode', 'episode', 'episode']);
    expect(searches.map((search) => search.episodes)).toEqual([[1, 2], [3, 4], [5, 6]]);
    expect(plan(library('sonarr', entries), { seasonFrom: 3 })).toHaveLength(1);
  });

  test('two are enough only if Sonarr would take a pack of the whole season', () => {
    const scopes = (packed: boolean) =>
      plan(library('sonarr', many(3, (i) => entry('missing', { series: 1, season: 1, episode: i + 1, packed })))).map(({ scope }) => scope);
    expect(scopes(true)).toEqual(['season']);
    // One of its episodes is not monitored, so every pack is turned down.
    expect(scopes(false)).toEqual(['episode', 'episode', 'episode']);
  });

  describe('are searched as a whole only if every episode in them may be loaded or replaced', () => {
    const episodes = (reasons: readonly (Reason | 'done')[]) =>
      reasons.map((reason, i) => entry(reason, { series: 1, season: 1, episode: i + 1 }));
    const scopes = (entries: Entry[], settings: Partial<Settings> = {}, changes: Partial<Library> = {}) =>
      buildPlan(library('sonarr', entries, changes), { ...DEFAULT_SETTINGS, ...settings }, NOW).due.map(({ scope }) => scope);
    const only = (...reasons: Reason[]) => ({
      weights: { violates: 0, missing: 0, quality: 0, score: 0, ...Object.fromEntries(reasons.map((reason) => [reason, 1])) },
    });

    test('and not while one of them is being loaded', () => {
      const entries = episodes(['missing', 'missing', 'missing', 'missing', 'missing', 'done']);
      expect(scopes(entries)).toEqual(['season']);
      for (const index of [0, 5]) {
        const loading = new Set([entries[index]?.id ?? 0]);
        expect(scopes(entries, {}, { loading })).toEqual(Array(index === 0 ? 4 : 5).fill('episode'));
      }
    });

    test('and not if one of them has a reason that is switched off', () => {
      const entries = episodes(['missing', 'missing', 'missing', 'missing', 'score']);
      expect(scopes(entries)).toEqual(['season']);
      expect(scopes(entries, only('missing', 'violates'))).toEqual(['episode', 'episode', 'episode', 'episode']);
    });

    test('and not over a file if only missing ones are wanted', () => {
      const entries = episodes(['missing', 'missing', 'missing', 'missing', 'done']);
      expect(scopes(entries, only('missing'))).toEqual(['episode', 'episode', 'episode', 'episode']);
      expect(scopes(entries, only('missing', 'violates'))).toEqual(['season']);
      expect(scopes(entries.slice(0, 4), only('missing'))).toEqual(['season']);
    });
  });

  test('every wanted episode is covered exactly once', () => {
    const entries = many(500, (i) =>
      entry((['violates', 'missing', 'quality', 'score', 'done'] as const)[(i * 7) % 5] ?? 'done', {
        series: i % 13,
        season: i % 4,
        episode: i,
      }),
    );
    const covered = plan(library('sonarr', entries)).flatMap((search) => search.episodes);
    const wanted = entries.filter((e) => e.reason).map((e) => e.episode ?? -1);
    expect(covered.toSorted((a, b) => a - b)).toEqual(wanted.toSorted((a, b) => a - b));
  });
});

describe('waiting times', () => {
  /** What is planned after so many searches of its own, the last one some days ago. */
  const after = (count: number, days: number, one = entry('missing', { searched: null }), cause = 'r1 missing') => {
    const attempts: Attempts = new Map([[one.id, { at: NOW - days * DAY, met: null, count, cause }]]);
    return buildPlan(library('radarr', [one]), DEFAULT_SETTINGS, NOW, { attempts });
  };
  const isDue = (...given: Parameters<typeof after>) => after(...given).due.length === 1;

  test('grow from 7 days over 14 and 30 to 90', () => {
    for (const [count, days] of [[1, 7], [2, 14], [3, 30], [4, 90], [5, 90], [40, 90]] as const) {
      expect(isDue(count, days - 0.01)).toBe(false);
      expect(isDue(count, days)).toBe(true);
      expect(after(count, 1).waiting[0]?.due).toBe(NOW + (days - 1) * DAY);
    }
  });

  test('also count for a search by the app or by hand, from the later one of both', () => {
    const waits = (searched: number) => buildPlan(library('radarr', [entry('missing', { searched })]), DEFAULT_SETTINGS, NOW).waiting;
    expect(waits(6.9)).toHaveLength(1);
    expect(waits(7)).toHaveLength(0);
    // The own search was 20 days ago and the third one, so it would be over in 10 days. Someone else searched yesterday.
    expect(after(3, 20, entry('missing', { searched: 1 })).waiting[0]?.due).toBe(NOW + 29 * DAY);
    expect(isDue(1, 1, entry('missing', { searched: 300 }))).toBe(false);
  });

  test('start again with another profile or another problem, but never below 7 days', () => {
    expect(isDue(4, 7, undefined, 'r0 missing')).toBe(true);
    expect(isDue(4, 6.9, undefined, 'r0 missing')).toBe(false);
    expect(isDue(4, 7, entry('violates', { searched: null }))).toBe(true);
    expect(isDue(4, 7)).toBe(false);
  });

  test('go on growing if a new file has the same problem again', () => {
    const waits = (first: Reason) => {
      let attempts: Attempts = new Map();
      let one = entry(first, { searched: null });
      let now = NOW;
      return Array.from({ length: 6 }, (_, round) => {
        attempts = new Map([[one.id, nextAttempt(one, attempts, now)]]);
        // Each search brings another file that is as wrong as the one before.
        one = { ...entry('violates', { fileId: 900 + round }), id: one.id, lastSearch: now };
        const due = buildPlan(library('radarr', [one]), DEFAULT_SETTINGS, now, { attempts }).waiting[0]?.due ?? 0;
        const wait = (due - now) / DAY;
        now = due;
        return wait;
      });
    };
    expect(waits('violates')).toEqual([7, 14, 30, 90, 90, 90]);
    expect(waits('missing')).toEqual([7, 7, 14, 30, 90, 90]);
  });

  test('are as short as after the first search again if someone starts them anew', () => {
    expect(isDue(0, 6.9)).toBe(false);
    expect(isDue(0, 7)).toBe(true);
    const one = entry('missing');
    const before: Attempts = new Map([[one.id, { at: NOW, met: null, count: 0, cause: 'r1 missing' }]]);
    expect(nextAttempt(one, before, NOW).count).toBe(1);
  });

  test('a wrong clock locks nothing for years, and does not lift anything either', () => {
    const one = entry('missing', { searched: null });
    const plan = (at: number, met: number | null) => {
      const attempts: Attempts = new Map([[one.id, { at: NOW + at * DAY, met: met === null ? null : NOW - met * DAY, count: 1, cause: 'r1 missing' }]]);
      return buildPlan(library('radarr', [one]), DEFAULT_SETTINGS, NOW, { attempts }).waiting.map(({ due }) => ((due ?? 0) - NOW) / DAY);
    };
    // Searched in the year after next, and that was noticed three days ago. So it waits for four days more.
    for (const at of [1, 400]) expect([plan(at, null), plan(at, 3), plan(at, 7)]).toEqual([[7], [4], []]);
    // The clock was set right again, so the date of the search is true after all.
    expect(plan(-2, 6)).toEqual([5]);
    // Nobody knows since when the clock of an app has been wrong.
    expect(isDue(1, 0, entry('missing', { searched: -400 }))).toBe(false);
    expect(isDue(1, 8, entry('missing', { searched: -400 }))).toBe(true);
  });

  test('count as well from when something was last seen in the queue', () => {
    const one = entry('missing', { searched: null });
    const plan = (days: number, loading: number[] = []) => {
      const queued = new Map([[one.id, NOW - days * DAY]]);
      return buildPlan(library('radarr', [one], { loading: new Set(loading) }), DEFAULT_SETTINGS, NOW, { queued });
    };
    expect(plan(2)).toMatchObject({ due: [], loading: [], waiting: [{ ids: [one.id], due: NOW + 5 * DAY, lastSearch: null }] });
    expect(plan(7)).toMatchObject({ due: [{ ids: [one.id] }], loading: [], waiting: [] });
    expect(plan(0, [one.id])).toMatchObject({ due: [], loading: [{ ids: [one.id] }], waiting: [] });
    // Even if it was in there for weeks, and nobody has seen that.
    expect(plan(30, [one.id])).toMatchObject({ due: [], loading: [{ ids: [one.id] }] });
  });

  test('a season is due with the first of its episodes, but waits until none was searched or loaded within a week', () => {
    const season = (searched: (number | null)[], { counts = [], queued = [] }: { counts?: number[]; queued?: number[] } = {}) => {
      const entries = searched.map((days, i) => entry('missing', { series: 1, season: 1, episode: i + 1, searched: days }));
      const attempts: Attempts = new Map(
        counts.flatMap((count, i) => {
          const days = searched[i];
          return typeof days === 'number' ? [[entries[i]?.id ?? 0, { at: NOW - days * DAY, met: null, count, cause: 'r1 missing' }] as const] : [];
        }),
      );
      const seen = new Map(queued.map((days, i) => [entries[i]?.id ?? 0, NOW - days * DAY]));
      const { due, waiting } = buildPlan(library('sonarr', entries), DEFAULT_SETTINGS, NOW, { attempts, queued: seen });
      // Always one search for all of them. Nothing is planned on its own.
      expect([...due, ...waiting].map((search) => [search.scope, search.ids.length])).toEqual([['season', searched.length]]);
      return waiting[0] ? ((waiting[0].due ?? 0) - NOW) / DAY : 'now';
    };
    expect(season([null, null, null, null])).toBe('now');
    // With the new episode, the others come a little early. They had to wait for 90 days.
    expect(season([null, 8, 9, 10], { counts: [0, 5, 5, 5] })).toBe('now');
    expect(season([null, 2, 9, 10], { counts: [0, 5, 5, 5] })).toBe(5);
    expect(season([200, 200, 200, 200], { queued: [3] })).toBe(4);
    expect(season([8, 8, 8, 8], { counts: [2, 3, 3, 3] })).toBe(6);
  });

  test('what waits is sorted by the day it is due', () => {
    const entries = [3, 1, 6, 5].map((searched) => entry('missing', { searched }));
    const { waiting } = buildPlan(library('radarr', entries), DEFAULT_SETTINGS, NOW);
    expect(waiting.map((search) => ((search.due ?? 0) - NOW) / DAY)).toEqual([1, 2, 4, 6]);
  });
});

describe('taking turns', () => {
  test('goes on where the last search has stopped', () => {
    const searches = many(400, (i) => entry(REASONS[i % 4] ?? 'missing'));
    let credit = NO_CREDIT;
    const turns: Reason[] = [];
    for (let i = 0; i < 100; i++) {
      const { due } = buildPlan(library('radarr', searches), DEFAULT_SETTINGS, NOW, { credit });
      const [first] = due;
      if (!first) throw new Error('nothing is planned');
      // One at a time gives the same order as the whole plan has shown it.
      if (i === 0) turns.push(...due.slice(0, 100).map(({ reason }) => reason));
      expect(first.reason).toBe(turns[i] as Reason);
      credit = spend(credit, REASONS, DEFAULT_SETTINGS.weights, first.reason);
      searches.splice(searches.findIndex(({ id }) => id === first.ids[0]), 1);
    }
    expect(REASONS.map((reason) => turns.filter((one) => one === reason).length)).toEqual([40, 30, 20, 10]);
  });

  test('leaves out what cannot be loaded at the moment, and names it', () => {
    const entries = [1, 2, 3].map((nr) => entry('missing', { title: `Film ${nr}` }));
    const { due, skipped } = buildPlan(library('radarr', entries), DEFAULT_SETTINGS, NOW, { skip: ({ title }) => title !== 'Film 2' });
    expect([due, skipped].map((searches) => searches.map(({ title }) => title))).toEqual([['Film 2'], ['Film 1', 'Film 3']]);
  });

  test('a reason without anything to search saves up no turns', () => {
    let credit = NO_CREDIT;
    for (let i = 0; i < 50; i++) credit = spend(credit, ['missing'], DEFAULT_SETTINGS.weights, 'missing');
    expect(credit).toEqual(NO_CREDIT);
  });
});

describe('limits', () => {
  const pace = { perHour: 5, perDay: 50 };
  const ago = (...minutes: number[]) => minutes.map((minute) => NOW - minute * 60_000);

  test('spread the searches over the hour', () => {
    expect(nextSlot([], pace, NOW)).toBeLessThanOrEqual(NOW);
    expect(nextSlot(ago(5), pace, NOW)).toBe(NOW + 7 * 60_000);
    expect(nextSlot(ago(12), pace, NOW)).toBeLessThanOrEqual(NOW);
  });

  test('hold for every hour and every day, wherever these begin', () => {
    // Someone has lowered the limit: five in the last hour, but only two are allowed now.
    expect(nextSlot(ago(59, 47, 35, 23, 11), { perHour: 2, perDay: 50 }, NOW)).toBe(NOW + 37 * 60_000);
    const day = Array.from({ length: 50 }, (_, i) => NOW - (23 - i / 50) * HOUR);
    expect(nextSlot(day, pace, NOW)).toBe(NOW + HOUR);
    expect(nextSlot(day.slice(1), pace, NOW)).toBeLessThanOrEqual(NOW);
  });

  test('are not lifted by a clock that was set back, and not locked for years either', () => {
    expect(nextSlot([NOW + 5 * 60_000], pace, NOW)).toBeGreaterThan(NOW);
    expect(nextSlot([NOW + 400 * DAY], pace, NOW)).toBeLessThanOrEqual(NOW);
    expect(usedBudget([...ago(1, 30, 61, 1439, 1441), NOW + 400 * DAY], NOW)).toEqual({ hour: 2, day: 4 });
  });

  test('cannot be set higher than the fixed maximum', () => {
    const attempt = (changes: object) => () => checkSettings({ ...DEFAULT_SETTINGS, ...changes }, 'settings');
    expect(attempt({})).not.toThrow();
    expect(attempt({ perHour: 20, perDay: 200 })).not.toThrow();
    for (const changes of [
      { perHour: 21 },
      { perDay: 201 },
      { perHour: 0 },
      { perHour: 1.5 },
      { perHour: '5' },
      { perHour: Number.NaN },
      { seasonFrom: 1 },
      { freshDays: -1 },
      { maxQueue: 0 },
      { maxQueue: 1001 },
      { minFree: -1 },
      { weights: { violates: 1 } },
      { weights: { ...DEFAULT_SETTINGS.weights, violates: 11 } },
    ]) {
      expect(attempt(changes)).toThrow();
    }
  });

  test('the smaller limit decides', () => {
    expect(dailyBudget({ perHour: 1, perDay: 200 })).toBe(24);
    expect(dailyBudget({ perHour: 20, perDay: 50 })).toBe(50);
  });
});

describe('hints', () => {
  test('a clean library has none', () => {
    expect(findHints('c', library('radarr', [entry('done')]))).toEqual([]);
  });

  test('each problem is named with its details', () => {
    const locked = { ...entry('done'), profile: { ...profile, name: 'Archiv', upgrades: false } };
    const wrong = entry('done', { title: 'Falsch', file: { unheard: ['German'], audio: 'eng, fre' } });
    const unknown = entry('done', { file: { unheard: null } });
    const hints = findHints('c', library('radarr', [locked, wrong, unknown], { analysis: false, recycleBin: false }));
    expect(hints).toEqual([
      { connection: 'c', code: 'upgrades_off', count: 1, unchecked: 0, profiles: ['Archiv'], examples: [] },
      { connection: 'c', code: 'analysis_off', count: 1, unchecked: 0, profiles: [], examples: [] },
      {
        connection: 'c',
        code: 'language_mismatch',
        count: 1,
        unchecked: 1,
        profiles: [],
        examples: [{ title: 'Falsch', season: null, episode: null, unheard: ['German'], audio: 'eng, fre' }],
      },
      { connection: 'c', code: 'no_recycle_bin', count: 1, unchecked: 0, profiles: [], examples: [] },
    ]);
  });

  test('a quality that the profile does not allow is named, unless the target is reached or a better one is due', () => {
    const files = [{ score: 9000 }, { score: -30_000 }, { score: 11_000 }, { score: 9000, belowCutoff: true }];
    const entries = files.map((file) => entry('done', { file: { ...file, qualityId: 19 } }));
    expect(findHints('c', library('radarr', entries))).toEqual([
      { connection: 'c', code: 'quality_not_allowed', count: 2, unchecked: 0, profiles: ['Deutsch'], examples: [] },
    ]);
  });

  test('a PROPER that only another PROPER can replace is named, if the setting is to blame', () => {
    const proper = { proper: true };
    const entries = [
      entry('score', { file: { ...proper, score: 9000 } }),
      entry('violates', { file: { ...proper, score: -30_000 } }),
      // These can be replaced or need not be.
      entry('quality', { file: { ...proper, belowCutoff: true } }),
      entry('done', { file: proper }),
      entry('score'),
      entry('missing'),
    ];
    expect(findHints('c', library('radarr', entries, { prefersPropers: true }))).toMatchObject([{ code: 'propers_first', count: 2 }]);
    expect(findHints('c', library('radarr', entries))).toEqual([]);
  });

  test('a file with two episodes is reported once', () => {
    const twice = [1, 2].map((episode) =>
      entry('done', { series: 1, season: 1, episode, fileId: 7, file: { id: 7, unheard: ['German'], audio: 'eng' } }),
    );
    expect(findHints('c', library('sonarr', twice))).toMatchObject([{ code: 'language_mismatch', count: 1 }]);
  });
});
