/**
 * Months of searching with everything that can go wrong, in a random order, seen from the app: whatever
 * happens, it must never be asked for more than what was agreed. And afterwards everything still gets its turn.
 * To try many of them, for longer: SEEDS=100-150 bun test test/half-year.test.ts
 */
import { afterEach, expect, test } from 'bun:test';
import type { Seen } from '../dev/fake-arr.ts';
import { addEpisode, addMovie, addSeries, emptyData, file, profile } from '../dev/sample.ts';
import { COMMANDS, DEFAULT_SETTINGS, REASONS, type Kind, type Settings } from '../src/shared/protocol.ts';
import { createHandlers } from '../src/worker/handlers.ts';
import { cleanUp, DAY, GB, HOUR, MINUTE, stage, type Stage } from './stage.ts';

afterEach(cleanUp);

/** The same numbers in every run. The one it starts with is in the name of the test. */
function dice(seed: number) {
  let state = seed;
  const roll = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  return {
    chance: (probability: number) => roll() < probability,
    between: (low: number, high: number) => low + Math.floor(roll() * (high - low + 1)),
    one: <T>(items: readonly T[]): T => items[Math.floor(roll() * items.length)] as T,
  };
}

type Json = Record<string, unknown>;

function collection(kind: Kind, { chance, between, one }: ReturnType<typeof dice>) {
  const data = emptyData();
  const options = () => ({
    file: one([null, {}, { score: 9000 }, { score: -30_000 }, { belowCutoff: true }]),
    lastSearch: one([null, between(1, 300)]),
    monitored: chance(0.9),
    // Old enough that most of it is still out when the clock is set back by years.
    released: between(-20, 2000),
  });
  if (kind === 'radarr') for (let i = 0; i < 40; i++) addMovie(data, `Film ${i}`, options());
  else {
    for (let i = 0; i < 6; i++) {
      const series = addSeries(data, `Serie ${i}`, { monitored: i !== 5, type: i === 4 ? 'anime' : 'standard' });
      for (let season = 0; season < 3; season++) for (let episode = 1; episode <= 8; episode++) addEpisode(data, series, season, episode, options());
    }
  }
  return data;
}

interface Order {
  readonly movieIds?: readonly number[];
  readonly episodeIds?: readonly number[];
  readonly seriesId?: number;
  readonly seasonNumber?: number;
}

interface Sent {
  readonly items: readonly number[];
  readonly real: number;
  readonly shown: number;
  /** What the clock showed when it was set back to before this search. The program counts from there until the date is right again. */
  met: number | null;
  /** Changes with everything after which nobody can know any more how much time has really passed. */
  readonly era: string;
}

async function live(kind: Kind, seed: number, length: number) {
  const random = dice(seed);
  const { between, chance, one } = random;
  let made: Stage = await stage(kind, collection(kind, random));
  const { arr, clock } = made;
  const { data } = arr;
  /** From here on, the present connection knows about its own searches. */
  let since = 0;
  const all = (): Json[] => (kind === 'radarr' ? data.movies : data.episodes);
  const real = () => clock.now - clock.jumped;
  const began = real();
  const sent: Sent[] = [];
  const problems: string[] = [];
  const counts = { orders: 0, starts: 0, jumps: 0 };
  let settings: Settings = DEFAULT_SETTINGS;
  let id = made.id;
  let mayLoad = true;

  /** What has happened, for whoever has to find out why a run went wrong. */
  const diary: string[] = [];
  const days = (ms: number) => (ms / DAY).toFixed(2);
  const note = (what: string) => diary.push(`day ${days(real() - began)}, clock ${days(clock.now - began)}: ${what}`);
  const historyOf = (items: Json[]) =>
    items.flatMap(({ id, lastSearchTime }) => [
      ...sent.filter((one) => one.items.includes(id as number)).map((one) => `${id} was searched on day ${days(one.real - began)}, clock ${days(one.shown - began)}`),
      `the app says about ${id}: ${days((shows(lastSearchTime) ?? 0) - began)}`,
    ]);

  const seriesOf = (item: Json) => data.series.find((one) => one.id === item.seriesId);
  const isQueued = (item: Json) => arr.queue.some((entry) => (entry.movieId ?? entry.episodeId) === item.id);
  const shows = (value: unknown) => (typeof value === 'string' ? Date.parse(value) : null);
  const era = () => `${counts.starts} ${clock.jumped}`;

  /** After every change of the clock, also when time passes. */
  const notice = () => {
    const soon = clock.now + HOUR;
    for (const search of sent) search.met = search.shown <= soon ? null : search.met !== null && search.met <= soon ? search.met : clock.now;
  };

  /** Everything that was agreed, checked in the moment in which the app gets an order. */
  const check = ({ body }: Seen) => {
    const { episodeIds = [], movieIds = episodeIds, seriesId, seasonNumber } = JSON.parse(body) as Order;
    const asked = all().filter((item) =>
      seriesId ? item.seriesId === seriesId && item.seasonNumber === seasonNumber : movieIds.includes(item.id as number),
    );
    const complain = (what: string) => problems.push(`${what}: ${body}`, ...diary.slice(-40), ...historyOf(asked));
    if (!mayLoad) complain('sent although it was switched off or stopped');
    if (asked.length === 0) complain('sent for nothing');
    if (arr.commands.some((other) => other.status === 'started' && real() < other.began + arr.takes)) complain('two at once');
    // Whether the app counts as one, or a program that was started again, or someone who has set the clock.
    const known = sent.filter((one) => one.era.split(' ')[0] === era().split(' ')[0] || one.era.split(' ')[1] === era().split(' ')[1]);
    const within = (span: number) => known.filter((one) => real() - one.real < span).length;
    const { perHour, perDay } = settings;
    if (within(HOUR) >= perHour) complain(`${within(HOUR)} in an hour instead of ${perHour}`);
    if (within(DAY) >= perDay) complain(`${within(DAY)} in a day instead of ${perDay}`);
    const last = Math.min(...known.map((one) => real() - one.real));
    if (last < HOUR / perHour - 1) complain(`only ${last / MINUTE} minutes after the last one, with ${perHour} in an hour`);
    const open = asked.filter((item) => item.monitored && (kind === 'radarr' || seriesOf(item)?.monitored));
    if (open.length === 0) complain('nothing in there is monitored');
    // Sonarr does not search for what nobody monitors, not even with the season around it.
    if (asked.some((item) => item.monitored && isQueued(item))) complain('is being loaded already');
    const isRecent = (item: Json) => {
      const last = shows(item.lastSearchTime);
      const own = sent.slice(since).findLast(({ items }) => items.includes(item.id as number));
      // By the clock, too: if someone sets it forward, the program cannot know that less time has passed.
      const passed = own ? Math.max(real() - own.real, clock.now - (own.met ?? own.shown)) : Number.POSITIVE_INFINITY;
      return passed < 7 * DAY - HOUR || (last !== null && last <= clock.now && clock.now - last < 7 * DAY - MINUTE);
    };
    // Of a season, some may have become open only after it was searched. Those that were meant are noted.
    const attempts = made.store.attempts(id);
    const meant = asked.filter((item) => attempts.get(item.id as number)?.at === clock.now);
    // Two are enough if nothing of the season is as it should be.
    const least = meant.length === open.length ? 2 : settings.seasonFrom;
    if (meant.length < (seriesId ? least : 1)) complain(`${meant.length} of them are open`);
    if (meant.some((item) => !item.monitored || isRecent(item))) complain('was searched only a few days ago');
    counts.orders++;
    note(`order ${body}`);
    // What the app turns down counts for the limits, but its items do not have to wait.
    const isTaken = arr.refuses === null || arr.refuses === 500;
    sent.push({ items: isTaken ? meant.map((item) => item.id as number) : [], real: real(), shown: clock.now, met: null, era: era() });
  };
  arr.onRequest = (request) => void (request.method === 'POST' && check(request));

  /** A release was found. It is loaded for a while, and is better or worse than what was promised. */
  arr.brings = ({ items }) => {
    if (!chance(0.3)) return 0;
    const item = one(items);
    arr.queue.push({ [kind === 'radarr' ? 'movieId' : 'episodeId']: item, downloadId: `d${counts.orders}`, status: one(['downloading', 'paused']), sizeleft: between(1, 9) * GB });
    return 1;
  };
  const giveFile = (number: unknown) => {
    const item = all().find((one) => one.id === number);
    if (!item) return;
    const made = file({ score: one([12_000, 9000, -30_000]) });
    item.hasFile = true;
    if (kind === 'sonarr') item.episodeFile = made;
    else {
      data.movieFiles = data.movieFiles.filter(({ movieId }) => movieId !== number);
      data.movieFiles.push({ movieId: number, ...made });
    }
  };

  const nothing = () => Object.assign(arr, { behaviour: 'normal', refuses: null, indexers: 3, answersOrder: null, health: [], takes: MINUTE });
  const troubles: (() => object)[] = [
    () => ({ behaviour: one(['broken', 'garbage', 'html', 'redirects', 'wrong_shape']) }),
    () => ({ refuses: one([400, 409, 500, 503]) }),
    () => ({ losesAnswer: true }),
    () => ({ indexers: 0 }),
    () => ({ takes: between(1, 400) * MINUTE }),
    () => ({ answersOrder: () => new Response('', { status: one([200, 201, 500, 502]) }) }),
    () => ({ health: [{ source: 'IndexerStatusCheck', type: 'error' }] }),
    () => ({ folders: one([[], [{ path: '/media/private', accessible: false }], [{ path: '/media/private', accessible: true, freeSpace: between(0, 90) * GB }]]) }),
  ];
  const events: [number, string, () => unknown][] = [
    [0.01, 'everything is fine again', nothing],
    [
      0.01,
      'trouble',
      () => {
        const trouble = one(troubles)();
        Object.assign(arr, trouble);
        return JSON.stringify(trouble);
      },
    ],
    [0.02, '', () => (arr.folders = [{ path: '/media/private/', accessible: true, freeSpace: 2e12 }])],
    [0.05, '', () => giveFile(arr.queue.splice(0, 1)[0]?.[kind === 'radarr' ? 'movieId' : 'episodeId'])],
    [0.02, '', () => (one(all()).monitored = chance(0.7))],
    [0.005, 'another profile', () => (data.profiles = [profile({ cutoffFormatScore: one([10_000, 11_000]) })])],
    [
      0.01,
      'other settings',
      () => {
        settings = {
          ...settings,
          perHour: between(1, 20),
          perDay: between(1, 200),
          maxQueue: one([1, 5, 20]),
          minFree: one([0, 50]),
          freshDays: one([0, 14]),
          seasonFrom: between(2, 6),
          weights: Object.fromEntries(REASONS.map((reason) => [reason, between(0, 4)])) as Settings['weights'],
        };
        made.store.saveSettings(settings);
        made.searcher.wake();
      },
    ],
    [
      0.01,
      'switched',
      () => {
        const [stop, active] = [chance(0.3), chance(0.8)];
        mayLoad = !stop && active;
        made.store.setActive(id, active);
        if (stop) made.searcher.emergencyStop();
        else made.searcher.resume();
        return mayLoad ? 'on' : 'off';
      },
    ],
    [0.003, 'waiting times start anew', () => made.store.resetAttempts(id)],
    [
      0.003,
      'the clock was set',
      () => {
        counts.jumps++;
        made.jump(one([1, -1]) * one([5 * MINUTE, 3 * HOUR, 2 * DAY, 500 * DAY]));
        notice();
      },
    ],
    [
      0.01,
      'started again',
      async () => {
        counts.starts++;
        made = await made.restart();
      },
    ],
    [
      0.002,
      'deleted and added again',
      async () => {
        // Deleted and added again. That is a new start as well: a new connection knows nothing about the old one.
        counts.starts++;
        since = sent.length;
        made.connections.remove(id);
        made.searcher.forget(id);
        made.scanner.forget(id);
        made = await made.restart({ settings, active: mayLoad });
        id = made.id;
        if (made.searcher.isStopped()) mayLoad = false;
      },
    ],
  ];

  const look = () => {
    const { connections, scanner, searcher, store } = made;
    const { overview } = createHandlers({ connections, scanner, searcher, store, log: () => {} });
    // Every state has to fit through the socket.
    const page = COMMANDS.overview.output(overview({}), 'overview');
    const [shown] = page.connections;
    if (shown?.search.state === 'paused' && !shown.search.pause) problems.push('paused without a reason');
  };

  for (let step = 0; real() < began + length * DAY && problems.length === 0; step++) {
    for (const [probability, name, happen] of events) {
      if (!chance(probability)) continue;
      const more = await happen();
      if (name) note(typeof more === 'string' ? `${name} ${more}` : name);
      // The clock must not move by an hour while the program is just doing something.
      await made.settled();
    }
    clock.now += between(1, 60) * MINUTE;
    notice();
    await made.scanner.scanDue();
    await made.searcher.step(id);
    if (step % 5 === 0) look();
  }
  expect(problems).toEqual([]);

  // Everything is fine again. Now nothing must be left behind for longer than the longest waiting time.
  nothing();
  arr.queue = [];
  arr.brings = () => 0;
  arr.folders = [{ path: '/media/private/', accessible: true, freeSpace: 2e12 }];
  settings = DEFAULT_SETTINGS;
  made.store.saveSettings(settings);
  made.store.setActive(id, true);
  mayLoad = true;
  made.searcher.resume();
  made.searcher.acceptLoss(id, Number.POSITIVE_INFINITY);
  await made.settled();
  const calm = real();
  while (real() < calm + 100 * DAY && problems.length === 0) {
    clock.now += 9 * HOUR;
    notice();
    await made.scanner.scanDue();
    for (let i = 0; i < 10; i++) {
      clock.now += 15 * MINUTE;
      notice();
      await made.searcher.step(id);
    }
  }
  expect(problems).toEqual([]);
  const { due, loading, waiting } = made.searcher.plan(id);
  const forgotten = [...due, ...loading, ...waiting].filter(({ ids }) => !sent.some((one) => one.real > calm && ids.every((item) => one.items.includes(item))));
  expect(forgotten.map(({ title, season, episodes }) => [title, season, episodes])).toEqual([]);
  return { ...counts, open: due.length + waiting.length };
}

const { SEEDS } = process.env;
const DAYS = SEEDS ? 90 : 30;
const [first = 1, last = first] = (SEEDS ?? '1').split('-').map(Number);
for (const kind of ['radarr', 'sonarr'] as const) {
  for (let seed = first; seed <= last; seed++) {
    test(`${DAYS} days with ${kind}, number ${seed}`, async () => {
      const { orders, starts, jumps, open } = await live(kind, seed, DAYS);
      // Otherwise it would prove nothing.
      if (!SEEDS) expect(Math.min(orders / 50, starts / 5, jumps, open / 3)).toBeGreaterThanOrEqual(1);
    }, 300_000);
  }
}
