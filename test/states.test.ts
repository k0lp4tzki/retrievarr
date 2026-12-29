/** Every state a search can be in, and every code the server can send, in words. */
import { afterAll, describe, expect, setSystemTime, spyOn, test } from 'bun:test';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMANDS, LIMITS, OUTCOMES, PAUSES, REASONS, REFUSALS, SCAN_ERRORS, VERSION, type OutputOf, type PauseCode, type SearchView } from '../src/shared/protocol.ts';
import { EVENTS } from '../src/web/store.ts';
import { nextSlot } from '../src/worker/plan.ts';
import { tempDir, type Browser } from './app.ts';
import { openPage } from './browser.ts';

type Overview = OutputOf<'overview'>;
type App = Overview['connections'][number];
const DAY = 86_400_000;

const quiet: SearchView = {
  active: true,
  state: 'waiting',
  now: null,
  next: null,
  last: null,
  pause: null,
  skipped: null,
  lost: 0,
  used: { hour: 0, day: 0 },
};
/** Two weeks back, today and two weeks ahead. */
const calendar = (days: Record<number, Partial<NonNullable<App['calendar']>['days'][number]>> = {}, later = 0) => ({
  days: Array.from({ length: 29 }, (_, index) => ({ searches: 0, grabbed: 0, planned: 0, ...days[index - 14] })),
  later,
});
const app = (search: Partial<SearchView>, more: Partial<App> = {}): App => ({
  connection: { id: 'c-1', name: 'Filme', kind: 'radarr', url: 'http://10.0.0.5:7878' },
  scan: { state: 'done', error: null, checkedAt: Date.now() },
  search: { ...quiet, ...search },
  appVersion: '9.9.9',
  recycleBin: true,
  totals: { monitored: 10, settled: 5, locked: 0, upcoming: 0, reasons: { violates: 5, missing: 0, quality: 0, score: 0 }, fresh: 0 },
  plan: { due: 0, loading: 0, waiting: 5, days: 0, nextDue: Date.now() + 40 * DAY, dueAgain: Date.now() + 40 * DAY },
  calendar: calendar(),
  hints: 0,
  ...more,
});
const overview = (search: Partial<SearchView>, more: Partial<Overview> = {}): Overview => ({
  version: VERSION,
  now: Date.now(),
  stopped: false,
  stopStored: true,
  perHour: 5,
  perDay: 50,
  connections: [app(search)],
  ...more,
});
/** With something else in the plan, or in the numbers about the library. */
const withPlan = (search: Partial<SearchView>, plan: Partial<NonNullable<App['plan']>>, totals: Partial<NonNullable<App['totals']>> = {}) => {
  const one = app(search);
  return overview({}, { connections: [{ ...one, plan: { ...one.plan!, ...plan }, totals: { ...one.totals!, ...totals } }] });
};

/** The scripts of the page in one language, with a server that says whatever it is told to. */
async function open(language: string, wait = 10_000, kept?: string, now: Overview | null = overview({})) {
  let stops = false;
  /** By how much the clock of the server is ahead. */
  let ahead = 0;
  /** How long the server thinks before it writes an answer. */
  let takes = 0;
  /** What is answered instead, for example by a proxy that wants a login of its own. */
  const instead = new Map<string, { status: number; text: string }>();
  const answers: Record<string, () => unknown> = {
    // Checked like a real answer, so that nothing in here is made up.
    '/api/overview': () => now && COMMANDS.overview.output({ ...now, now: Date.now() + ahead }, 'output'),
    '/api/hints': () => ({ hints: [] }),
    '/api/search.stop': () => stops && { changed: true },
  };
  const send = async (_: string, path: string) => {
    if (takes > 0) setSystemTime(Date.now() + takes);
    const body = (now || path !== '/api/hints') && answers[path]?.();
    const { status, text } = instead.get(path) ?? { status: body ? 200 : 503, text: JSON.stringify(body || { error: 'worker_gone' }) };
    return { status, headers: new Headers(), text, json: null };
  };
  const page = openPage({ send, token: 'x', cookie: 'x' } as unknown as Browser, 'app', language);
  if (kept) sessionStorage.setItem(kept, 'yes');
  const scripts = tempDir();
  cpSync(new URL('../src/web/public', import.meta.url), scripts, { recursive: true });
  edit(join(scripts, 'app.js'), '[1500, 10_000]', `[1500, ${wait}]`);
  const load = (name: string) => import(join(scripts, `${name}.js`));
  const [{ t }, { call, Problem, problemText }, charts] = [await load('words'), await load('shared'), await load('charts')];
  await load('app');
  return {
    page,
    charts: charts as { dayStarts: () => number[] },
    t: t as (key: string, ...values: unknown[]) => string,
    problem: (code: string) => problemText(new Problem(code, { seconds: 100 })) as string,
    call: call as (name: string) => Promise<unknown>,
    /** From now on, the server says this. The page only learns that when it asks the next time. */
    answer: (next: Overview | null) => void (now = next),
    sign: () => page.documentElement.querySelector('.state')?.textContent ?? '',
    setClock: (by: number) => void (ahead = by),
    slowDown: (by: number) => void (takes = by),
    /** Whether the emergency stop gets through. */
    letStop: (does: boolean) => void (stops = does),
    /** From now on, this comes back for one command. Without a text, the server answers again. */
    instead: (command: string, status = 200, text = '') => void (text ? instead.set(`/api/${command}`, { status, text }) : instead.delete(`/api/${command}`)),
    /** What the page says beside the menu and in the card. */
    says: async (next: Overview | null) => {
      now = next;
      page.happen('visibilitychange');
      await Bun.sleep(5);
      const [state, card] = [page.documentElement.querySelector('.state'), page.content.querySelector('section')];
      /** Beside the ring, line by line. */
      const lines = card?.querySelector('.situation')?.querySelectorAll('p, summary').map((node) => node.textContent);
      return { state: state?.textContent ?? '', lines: lines ?? [], sign: card?.querySelector('.sign')?.textContent, card: card?.textContent ?? '', all: page.text };
    },
  };
}

function edit(file: string, from: string, to: string): void {
  const code = readFileSync(file, 'utf8');
  expect(code.split(from)).toHaveLength(2);
  writeFileSync(file, code.replace(from, to));
}

const german = await open('de-DE');
afterAll(() => german.page.leave());

const pause = (code: PauseCode, found: number | null = null, limit: number | null = null, error: App['scan']['error'] = null) => ({ code, found, limit, error });

/** A countdown, or that it is over: the test may run just before midnight. Or a whole day, if this one has 25 hours. */
const SOON = expect.stringMatching(/^(\d\d:\d\d:\d\d|Gleich|1\sTag)$/);

test('each state says what goes on, or why nothing does', async () => {
  const at = new Date(new Date().setHours(23, 59, 0, 0)).getTime();
  const film: SearchView['now'] = { scope: 'movie', title: 'Kaltes Wasser', season: null, episodes: [], reason: 'missing' };
  const season: SearchView['now'] = { scope: 'season', title: 'Küche 7', season: 2, episodes: [1, 2, 3, 4], reason: 'missing' };
  const [next, none, again] = ['Nächste Suche', 'Keine neue Suche', 'Nächster Versuch: 23:59'];
  const space = 'Wartet, weil nach allen Downloads, die noch kommen, nur 12 GB frei bleiben. Nötig sind 50 GB. Grenze ändern';
  const [lately, tooNew] = ['Was noch offen ist, wurde erst vor Kurzem gesucht, egal von wem. Höhere Limits ändern daran nichts.', '3 Filme sind noch zu neu und bleiben vorerst Radarr überlassen.'];
  const [inDays, onDay] = [(days: string) => expect.stringMatching(new RegExp(`^(${days})\\sTage(\\s\\d+\\sStd\\.)?$`)), expect.stringMatching(/^\w\w\., \d+\. .+ \d\d:\d\d$/)];
  const cases: [Partial<SearchView>, string, unknown[], Parameters<typeof withPlan>[1]?][] = [
    [{ active: false, state: 'off' }, 'Probelauf', ['Suche ist aus', 'Nur Vorschau', 'Was heißt das?', 'Du siehst nur, was gesucht würde. Erst wenn du die Suche hier einschaltest, löst Retrievarr Suchen aus.']],
    [{}, 'Wartet', [next, 'Gleich'], { due: 1 }],
    [{ next: at }, 'Wartet', [next, SOON, '23:59'], { due: 1 }],
    // The limits would allow it earlier, but nothing is due until then.
    [{ next: at }, 'Wartet', [next, inDays('39|40'), onDay, 'Warum?', lately]],
    // Something is due, but the limits are in the way for longer.
    [{ next: at + 60 * DAY }, 'Wartet', [next, inDays('59|60|61'), onDay, 'Warum?', lately]],
    [{ state: 'searching', now: film }, 'Sucht', ['Sucht gerade', 'Kaltes Wasser']],
    [{ state: 'searching', now: season }, 'Sucht', ['Sucht gerade', 'Küche 7', 'Staffel 2, eine Suche für 4 Folgen']],
    // What an app has begun, it brings to an end, and meanwhile something else may already be in the way.
    [{ active: false, state: 'searching', now: film }, 'Sucht', ['Sucht gerade', 'Kaltes Wasser']],
    [{ state: 'searching', now: film, pause: pause('no_space', 12, 50) }, 'Sucht', ['Sucht gerade', 'Kaltes Wasser', space]],
    [{ state: 'idle', next: at }, 'Wartet', [next, inDays('39|40'), onDay, 'Warum?', lately]],
    // Its turn has come during the rest. That ends in a moment.
    [{ state: 'idle', next: at }, 'Wartet', [next, SOON, '23:59'], { due: 1 }],
    [{ pause: pause('own_error') }, 'Pausiert', [none, 'Fehler in Retrievarr', 'Wartet, weil in Retrievarr selbst etwas schiefging. Was genau, steht im Log.', again]],
    [{ pause: pause('files_lost', 25) }, 'Pausiert', [none, 'Wartet auf dich', 'Wartet auf dich, weil in Radarr viele Dateien auf einmal fehlen.']],
    [{ pause: pause('not_checked', null, null, 'timeout') }, 'Pausiert', [none, 'Prüfung nicht möglich', 'Wartet, weil sich Radarr zurzeit nicht prüfen lässt. Die App hat nicht rechtzeitig geantwortet.', again]],
    [{ pause: pause('no_answer', null, null, 'key_rejected') }, 'Pausiert', [none, 'Keine richtige Antwort', expect.stringMatching(/^Wartet, weil Radarr nicht richtig geantwortet hat\. Der API-Key wurde abgelehnt\. /), again]],
    [{ pause: pause('refused', null, null, 'unexpected_answer') }, 'Pausiert', [none, 'Suche abgelehnt', expect.stringMatching(/^Wartet, weil Radarr eine Suche abgelehnt hat\. /), again]],
    // These two pass by themselves, so the reason is only there for those who ask.
    [{ pause: pause('busy') }, 'Pausiert', [none, 'Andere Suche läuft', again, 'Warum?', 'Wartet, weil in Radarr schon eine andere Suche läuft.']],
    [{ pause: pause('queue_full', 1, 1) }, 'Pausiert', ['Warteschlange voll', '1 von 1', again, 'Warum?', 'Wartet, weil in Radarr noch 1 Download aussteht. Weiter geht es, sobald es weniger als 1 sind. Kommt dort nichts voran, sieh in Radarr unter „Aktivität“ nach. Grenze ändern']],
    [{ pause: pause('queue_full', 140, 20) }, 'Pausiert', ['Warteschlange voll', '140 Downloads', again, 'Warum?', expect.stringMatching(/^Wartet, weil in Radarr noch 140 Downloads ausstehen\. Weiter geht es, sobald es weniger als 20 sind\./)]],
    [{ pause: pause('no_indexer') }, 'Pausiert', [none, 'Kein Indexer bereit', 'Wartet, weil laut Radarr kein Indexer für automatische Suchen bereit ist.', again]],
    [{ pause: pause('no_client') }, 'Pausiert', [none, 'Download-Client gestört', 'Wartet, weil Radarr ein Problem mit dem Download-Client meldet.', again]],
    [{ pause: pause('no_folder') }, 'Pausiert', [none, 'Ordner nicht erreichbar', 'Wartet, weil Radarr nicht an den Ordner der Bibliothek kommt.', again]],
    [{ pause: pause('no_space', 12, 50) }, 'Pausiert', ['Zu wenig Platz', '12 GB frei', space, again]],
    [{ pause: pause('no_space', null, 50) }, 'Pausiert', ['Zu wenig Platz', 'Platz unbekannt', 'Wartet, weil Radarr nicht weiß, wie viel Platz auf dem Laufwerk frei ist. Mit der Grenze 0 wird das nicht geprüft. Grenze ändern', again]],
  ];
  /** How the ring looks and which colour the card has: nothing, full, turning or on its way. */
  const look = () => {
    const [card, ring] = [german.page.content.querySelector('section'), german.page.content.querySelector('.ring')];
    const kind = ring?.classList.contains('spinning') ? 'spinning' : !ring?.querySelector('.value') ? 'empty' : ring.getAttribute('data-until') ? 'counting' : 'full';
    return `${card?.getAttribute('class')} ${kind}`;
  };
  const looks = { Probelauf: 'card is-off empty', Sucht: 'card is-searching spinning', Pausiert: 'card is-paused full', Notstopp: 'card is-stopped empty' };
  for (const [search, sign, lines, plan = {}] of cases) {
    const shown = await german.says(withPlan({ ...(search.pause && !search.now ? { state: 'paused', next: at } : {}), ...search }, plan));
    expect<unknown[]>([shown.sign, shown.lines]).toEqual([sign, lines]);
    // Since when the limits are in the way is only known after a search.
    expect([lines, look()]).toEqual([lines, looks[sign as 'Sucht'] ?? `card is-waiting ${plan.due ? 'empty' : 'counting'}`]);
  }
  expect(cases.map(([{ pause }]) => pause?.code).filter(Boolean)).toEqual(expect.arrayContaining([...PAUSES]));
  // The stop comes before every other reason.
  for (const [search] of cases.filter(([{ state }]) => state !== 'searching' && state !== 'off')) {
    const shown = await german.says(overview(search, { stopped: true }));
    expect([shown.sign, shown.lines, look()]).toEqual(['Notstopp', ['Angehalten', 'Keine Suchen'], looks.Notstopp]);
    // Whoever has to act on something does not have to click first.
    expect(shown.all).toContain('bis du auf „Fortsetzen“ klickst.');
  }
  // What is left when nothing waits, and what is too new for that. Nobody has searched for it lately.
  const nothing = { waiting: 0, nextDue: null, dueAgain: null };
  const linesOf = async (plan: Parameters<typeof withPlan>[1], fresh = 0) => (await german.says(withPlan({ state: 'idle', next: at }, plan, { fresh }))).lines;
  expect(await linesOf(nothing)).toEqual([next, 'Nichts fällig']);
  expect(await linesOf(nothing, 3)).toEqual([next, 'Nichts fällig', 'Warum?', tooNew]);
  expect(await linesOf({ ...nothing, dueAgain: Date.now() + 5 * DAY }, 3)).toEqual([next, inDays('4|5'), onDay, 'Warum?', tooNew]);
  // The first of those that wait is not always what comes next.
  expect(await linesOf({ dueAgain: Date.now() + 5 * DAY }, 3)).toEqual([next, inDays('4|5'), onDay, 'Warum?', `${lately} ${tooNew}`]);
});

test('nothing is said twice in one card', async () => {
  const at = Date.now() + 600_000;
  const scan = { state: 'failed', error: 'timeout', checkedAt: Date.now() } as const;
  const failed = app({ state: 'paused', next: at, pause: pause('not_checked', null, null, 'timeout') }, { scan });
  const { card } = await german.says(overview({}, { connections: [failed] }));
  expect(card.split('Die App hat nicht rechtzeitig geantwortet.')).toHaveLength(2);
  const { card: lost, lines } = await german.says(overview({ state: 'paused', pause: pause('files_lost', 25), lost: 25 }));
  expect(lost).toContain('25 Dateien sind in Radarr kurz nacheinander verschwunden.');
  expect(lines).toEqual(['Keine neue Suche', 'Wartet auf dich']);
});

test('the card also says what is left out, and how much of the limits is used up', async () => {
  const { page } = german;
  const { card } = await german.says(overview({ skipped: pause('no_space', 12, 50), used: { hour: 1, day: 50 } }));
  expect(card).toContain('Ein Teil bleibt zurzeit außen vor, weil nach allen Downloads, die noch kommen, nur 12 GB frei bleiben. Nötig sind 50 GB. Grenze ändern');
  const limits = () => page.content.querySelectorAll('.limit');
  expect(limits().map((node) => [node.getAttribute('aria-label'), node.textContent, node.classList.contains('full')])).toEqual([
    ['In der letzten Stunde 1 von 5 Suchen', 'Stunde1 / 5', false],
    ['In den letzten 24 Stunden 50 von 50 Suchen', '24 Std.50 / 50', true],
  ]);
  expect(limits()[0]?.querySelectorAll('i').map((box) => box.classList.contains('on'))).toEqual([true, false, false, false, false]);
  // Someone has lowered the limits: more was searched than is allowed now.
  await german.says(overview({ used: { hour: 9, day: 25 } }, { perHour: 3 }));
  expect(limits()[0]?.querySelectorAll('.on')).toHaveLength(3);
  expect(limits()[1]?.querySelector('i')?.styles.get('width')).toBe('50%');
  await german.says(overview({ used: { hour: 0, day: 75 } }));
  expect(limits()[1]?.querySelector('i')?.styles.get('width')).toBe('100%');

  expect((await german.says(overview({ skipped: pause('no_folder') }))).card).toContain('Ein Teil bleibt zurzeit außen vor, weil Radarr nicht an seinen Ordner kommt.');
  const lost = await german.says(overview({ active: false, state: 'off', lost: 25 }));
  // Also in the dry run: whoever switches the searches on later should know.
  expect(lost.all).toContain('25 Dateien sind in Radarr kurz nacheinander verschwunden.');
});

describe('the calendar', () => {
  const { page, says } = german;
  const box = () => page.content.querySelector('.calendar')!;
  const days = () => box().querySelector('.time')!.children;
  const heights = (index: number) => Object.fromEntries(days()[index]!.querySelectorAll('i').map((node) => [node.getAttribute('class'), node.styles.get('height')]));
  const shows = (own: App['calendar'], search: Partial<SearchView> = {}, plan: Partial<NonNullable<App['plan']>> = {}) => {
    const one = app(search);
    return says(overview({}, { connections: [{ ...one, plan: { ...one.plan!, ...plan }, calendar: own }] }));
  };

  test('shows two weeks back and two weeks ahead, and names every day', async () => {
    await shows(calendar({ [-14]: { searches: 10, grabbed: 1 }, [-1]: { searches: 1 }, 0: { searches: 5, grabbed: 2, planned: 15 }, 1: { planned: 20 }, 14: { planned: 1 } }, 33), {}, { loading: 2 });
    expect(days()).toHaveLength(29);
    expect(box().querySelector('.caption')?.children.map((node) => [node.tagName, node.textContent])).toEqual([['span', 'Letzte 14 Tage: 16 Suchen, 3 Downloads'], ['a', '36 geplant, 33 später, 2 in der Warteschlange']]);
    expect(box().querySelector('.time')?.getAttribute('aria-label')).toBe('Letzte 14 Tage: 16 Suchen, 3 Downloads. 36 geplant, 33 später, 2 in der Warteschlange. Heute: 5 gesucht, 15 geplant.');
    expect(box().querySelector('a')?.getAttribute('href')).toBe('#/plan?app=c-1');
    expect(box().querySelector('.axis')?.children.map((node) => node.textContent)).toEqual(['vor 14 Tagen', 'heute', 'in 14 Tagen']);
    // The highest day fills the picture, and today is made of both.
    expect([0, 13, 14, 15, 28, 5].map(heights)).toEqual([{ done: '50%' }, { done: '5%' }, { todo: '75%', done: '25%' }, { todo: '100%' }, { todo: '5%' }, {}]);
    const name = (distance: number) => new Intl.DateTimeFormat('de', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(new Date().setHours(12)).setDate(new Date().getDate() + distance));
    expect([0, 13, 14, 15, 28].map((index) => days()[index]?.querySelector('b')?.textContent)).toEqual([
      `${name(-14)}: 10 Suchen, 1 Download`,
      `${name(-1)}: 1 Suche, 0 Downloads`,
      'Heute: 5 gesucht, 15 geplant',
      `${name(1)}: 20 geplant`,
      `${name(14)}: 1 geplant`,
    ]);
  });

  test('says so if there is nothing in it', async () => {
    await shows(calendar());
    expect(box().querySelector('.caption')?.children.map((node) => [node.tagName, node.textContent])).toEqual([['span', 'Letzte 14 Tage: keine Suche'], ['span', '0 geplant']]);
    // Something is still planned for much later.
    await shows(calendar({}, 5));
    expect(box().querySelector('a')?.textContent).toBe('0 geplant, 5 später');
  });

  test('looks different if nothing of the plan is going to happen', async () => {
    const plan = calendar({ 1: { planned: 5 } });
    const isDry = () => box().classList.contains('dry');
    const seen: boolean[] = [];
    for (const [search, stopped] of [[{}, false], [{ active: false, state: 'off' }, false], [{}, true], [{ lost: 25 }, false]] as const) {
      await says(overview({}, { stopped, connections: [app(search, { calendar: plan })] }));
      seen.push(isDry());
    }
    expect(seen).toEqual([false, true, true, true]);
  });

  test('moves on at midnight, also while the page stays open', async () => {
    const names = () => days().map((day) => day.querySelector('b')!.textContent);
    await shows(calendar());
    const before = names();
    try {
      setSystemTime(new Date().setDate(new Date().getDate() + 1));
      await shows(calendar());
      expect(names().slice(0, 13)).toEqual(before.slice(1, 14));
    } finally {
      setSystemTime();
    }
  });

  test('begins with the day that it is on the server', async () => {
    const names = () => days().map((day) => day.querySelector('b')!.textContent);
    await shows(calendar());
    const before = names();
    german.setClock(new Date().setDate(new Date().getDate() + 1) - Date.now());
    try {
      // Only the first answer tells the page what day it is there.
      for (let i = 0; i < 2; i++) await shows(calendar());
      expect(names().slice(0, 13)).toEqual(before.slice(1, 14));
    } finally {
      german.setClock(0);
      for (let i = 0; i < 2; i++) await shows(calendar());
    }
    expect(names()).toEqual(before);
  });

  test('begins every day at midnight, also when the clocks change', () => {
    const zone = process.env.TZ;
    try {
      process.env.TZ = 'Europe/Berlin';
      for (const day of ['2026-03-29T10:00:00Z', '2026-10-25T10:00:00Z', '2026-12-31T22:30:00Z']) {
        setSystemTime(new Date(day));
        const starts = german.charts.dayStarts();
        expect(starts).toHaveLength(30);
        expect(starts.map((start) => new Date(start).getHours())).toEqual(Array(30).fill(0));
        expect(starts.map((start, index) => index === 0 || new Date(start).getDate() !== new Date(starts[index - 1]!).getDate())).toEqual(Array(30).fill(true));
        expect([starts[14]! <= Date.now(), starts[15]! > Date.now()]).toEqual([true, true]);
      }
    } finally {
      setSystemTime();
      // Deleting it would not bring back the one that all tests begin with.
      process.env.TZ = zone ?? 'UTC';
    }
  });
});

test('says how far a library is, and never 100 % while something is left', async () => {
  const goal = async (settled: number, monitored: number, missing = monitored - settled) => {
    const totals = { monitored, settled, locked: 0, upcoming: 0, reasons: { violates: 0, missing, quality: 0, score: 0 }, fresh: 0 };
    await german.says(overview({}, { connections: [app({}, { totals })] }));
    return german.page.content.querySelector('.goal')?.children.map((node) => node.textContent.replaceAll('\u00a0', ' '));
  };
  expect(await goal(128, 266)).toEqual(['48 % am Ziel', '138 von 266 Filmen offen']);
  expect(await goal(999, 1000)).toEqual(['99 % am Ziel', '1 von 1.000 Filmen offen']);
  expect(await goal(1, 1000)).toEqual(['< 1 % am Ziel', '999 von 1.000 Filmen offen']);
  expect(await goal(0, 10)).toEqual(['0 % am Ziel', '10 von 10 Filmen offen']);
  expect(await goal(29, 100)).toEqual(['29 % am Ziel', '71 von 100 Filmen offen']);
  expect(await goal(10, 10)).toEqual(['100 % am Ziel', 'Nichts offen, 10 Filme überwacht']);
  expect(await goal(0, 0)).toEqual(['Nichts offen, 0 Filme überwacht']);
  await german.says(overview({}));
  expect(german.page.content.querySelector('.legend')?.children.map((node) => [node.textContent, node.getAttribute('title')?.replaceAll('\u00a0', ' '), node.querySelector('a')?.getAttribute('href')])).toEqual([
    ['5 Verstößt gegen das Profil', 'Verstößt gegen das Profil: 5 (50 %)', '#/open?app=c-1&reason=violates'],
    ['5 Am Ziel', 'Am Ziel: 5 (50 %)', undefined],
  ]);
});

test('the time that is left counts down by itself, and the ring with it', async () => {
  const { page, says } = german;
  const [now, started] = [Date.now(), Date.now() - 30_000];
  const left = () => page.content.querySelector('.until')?.textContent;
  const part = () => Number(page.content.querySelector('.value')?.getAttribute('stroke-dasharray')?.split(' ')[0]);
  const soon = () => withPlan({ next: now + 30_000, last: started }, { due: 1 });
  await says(soon());
  const [first, before] = [left(), part()];
  expect(first).toMatch(/^00:00:(29|30)$/);
  expect(before).toBeWithin(49.9, 53);
  const card = page.content.querySelector('section');
  const asked = page.asked.length;
  await page.until(() => left() !== first && part() > before);
  expect([page.asked.length, page.content.querySelector('section') === card]).toEqual([asked, true]);
  // Looking again brings nothing new, although time has passed. So nothing is built again. Not at midnight: then the calendar moves on.
  const noon = new Date().setHours(12, 0, 0, 0);
  try {
    setSystemTime(noon);
    const atNoon = () => withPlan({ next: noon + 30_000, last: noon - 30_000 }, { due: 1 });
    const checked = noon - 3 * DAY - 3_600_000;
    const same = () => {
      const next = atNoon();
      next.connections[0]!.scan.checkedAt = checked;
      return next;
    };
    await says(same());
    const built = page.content.querySelector('section');
    for (let i = 1; i <= 3; i++) {
      setSystemTime(noon + i * 5000);
      await says(same());
      expect(page.content.querySelector('section') === built).toBe(true);
    }
    expect(left()).toMatch(/^00:00:1[45]$/);
  } finally {
    setSystemTime();
  }
  // Nobody has seen the last search: the shortest waiting time is as good as any.
  await says(withPlan({}, { dueAgain: Date.now() + 3.5 * DAY }));
  expect(left()).toMatch(/^3\sTage\s1[12]\sStd\.$/);
  expect(part()).toBeWithin(49.9, 50.1);
  // Over, but the server has not said anything new yet.
  await says(withPlan({ next: Date.now() - 10_000, last: started }, { due: 1 }));
  expect([left(), part()]).toEqual(['Gleich', 100]);
});

test('a countdown goes by the clock of the server, and the times of day by the one in this device', async () => {
  const { page, says } = german;
  const left = () => page.content.querySelector('.until')?.textContent;
  const part = () => Number(page.content.querySelector('.value')?.getAttribute('stroke-dasharray')?.split(' ')[0]);
  try {
    for (const minutes of [5, -5]) {
      german.setClock(minutes * 60_000);
      const there = Date.now() + minutes * 60_000;
      await says(withPlan({ next: there + 30_000, last: there - 30_000 }, { due: 1 }));
      const first = left();
      expect([first, Math.round(part() / 10)]).toEqual([expect.stringMatching(/^00:00:(29|30)$/), 5]);
      // Not only right after an answer.
      await page.until(() => left() !== first);
      expect(left()).toMatch(/^00:00:2\d$/);
    }
    // This device is a day ahead, or the server is a day behind.
    german.setClock(-DAY);
    const there = Date.now() - DAY;
    // Not at the edge of a minute.
    const next = new Date(there + DAY + 3_600_000).setSeconds(30, 0);
    const { lines, all } = await says(overview({}, { connections: [app({ next }, { plan: { ...app({}).plan!, due: 1 }, scan: { state: 'done', error: null, checkedAt: there - 1000 } })] }));
    const later = new Date(next + DAY);
    const time = `${String(later.getHours()).padStart(2, '0')}:${String(later.getMinutes()).padStart(2, '0')}`;
    expect(lines).toEqual(['Nächste Suche', expect.stringMatching(/^1\sTag(\s1\sStd\.)?$/), expect.stringMatching(new RegExp(`^\\w\\w\\., ${later.getDate()}\\. .+ ${time}$`))]);
    expect(all).toContain('Geprüft gerade eben');
    // What has passed goes by the clock on the wall as well, and fits to what is still to come.
    const wall = new Date().setHours(12, 0, 30, 0);
    setSystemTime(wall);
    german.setClock(2 * 3_600_000);
    const inside = wall + 2 * 3_600_000;
    const failed = app({ state: 'paused', next: inside + 600_000, pause: pause('not_checked', null, null, 'key_rejected') }, { scan: { state: 'failed', error: 'key_rejected', checkedAt: inside - 60_000 } });
    const card = (await says(overview({}, { connections: [failed] }))).card;
    const at = (time: number) => new Date(time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    expect(card).toMatch(new RegExp(`Stand vom [\\d.]+, ${at(wall - 60_000)}\\.`));
    expect(card).toContain(`Nächster Versuch: ${at(wall + 600_000)}`);
    // The clocks fit together again. Not even half a second is left of the difference.
    german.setClock(0);
    german.slowDown(1000);
    const then = Date.now() + 60_000;
    await says(withPlan({ next: then, last: Date.now() }, { due: 1 }));
    expect(left()).toBe(`00:00:${(then - Date.now()) / 1000}`);
    german.slowDown(0);
    setSystemTime();
    // One slow answer does not mean that a clock has changed.
    german.setClock(5 * 60_000);
    await says(overview({}));
    german.slowDown(20_000);
    const soon = Date.now() + 5 * 60_000 + 3_600_000;
    await says(withPlan({ next: soon, last: Date.now() }, { due: 1 }));
    expect(left()).toMatch(/^00:59:(39|40)$/);
  } finally {
    german.slowDown(0);
    german.setClock(0);
    setSystemTime();
    await says(overview({}));
  }
});

test('what someone has opened stays open while the page looks again', async () => {
  const { page, says } = german;
  const twice = (hour: number) => {
    const [one] = overview({ state: 'idle', used: { hour, day: hour } }).connections;
    return overview({}, { connections: ['c-1', 'c-2'].map((id) => ({ ...one!, connection: { ...one!.connection, id } })) });
  };
  const opened = () => page.content.querySelectorAll('details').map((node) => node.open);
  await says(twice(1));
  expect(opened()).toEqual([false, false]);
  page.content.querySelectorAll('details')[1]!.open = true;
  const before = page.content.querySelector('details');
  await says(twice(2));
  expect(page.content.querySelector('details')).not.toBe(before);
  expect(opened()).toEqual([false, true]);
});

test('the focus stays on a link, although the number in it has changed', async () => {
  const { page, says } = german;
  const inQueue = (loading: number) => says(withPlan({}, { loading }));
  await inQueue(1);
  const link = () => page.content.querySelector('.calendar')!.querySelector('a')!;
  const before = link();
  before.focus();
  await inQueue(2);
  expect(link() === before).toBe(false);
  expect(page.focus === link()).toBe(true);
});

test('an error at the switch is gone once the search is off', async () => {
  const { page, says } = german;
  const besides = () => page.content.querySelectorAll('.bad').length;
  await says(overview({}));
  page.find('Suche').click();
  await page.until('antwortet nicht');
  await says(overview({ used: { hour: 1, day: 1 } }));
  expect(besides()).toBe(1);
  // It has worked after all, or someone else has done it. Later, it is switched on again.
  for (const search of [{ active: false, state: 'off' }, {}] as const) {
    await says(overview(search));
    expect(besides()).toBe(0);
  }
});

test('a page that is still open after an update loads itself again, unless someone would lose something', async () => {
  const { page, says } = german;
  const updated = (search: Partial<SearchView> = {}) => overview(search, { version: '9.9.9' });
  const reloads = () => page.left.splice(0);
  await says(overview({}));
  expect(reloads()).toEqual([]);
  await says(updated());
  expect(reloads()).toEqual(['reload']);
  // A question is open.
  await says(overview({ active: false, state: 'off' }));
  page.find('Suche').click();
  await says(updated({ active: false, state: 'off' }));
  expect([page.dialog.textContent.includes('Filme'), reloads()]).toEqual([true, []]);
  page.dialog.querySelectorAll('button').find((node) => node.textContent === 'Abbrechen')!.click();
  await page.until(() => !page.documentElement.querySelector('dialog'));
  // A stop did not get through.
  await says(overview({}));
  german.letStop(false);
  page.find('Notstopp', page.documentElement).click();
  await page.until(() => page.documentElement.textContent.includes('Der Notstopp ist nicht angekommen.'));
  await says(updated());
  expect(reloads()).toEqual([]);
  await says(overview({}, { stopped: true }));
  // Someone has clicked and still waits for the answer, or it says that nothing has come of it.
  await says(overview({}));
  const answer = page.hold('search.off');
  page.find('Suche').click();
  await says(updated());
  expect(reloads()).toEqual([]);
  answer();
  await page.until('antwortet nicht');
  await says(updated());
  expect(reloads()).toEqual([]);
  // It is off now, so nobody has to know that any more.
  for (let i = 0; i < 2; i++) await says(updated({ active: false, state: 'off' }));
  expect(reloads()).toEqual(['reload']);
  // A page with fields.
  page.location.hash = '#/settings';
  await page.until('Einstellungen');
  await says(updated());
  expect(reloads()).toEqual([]);
  page.location.hash = '#/overview';
  await page.until('Filme');
  expect(reloads()).toEqual(['reload']);
  await says(overview({}));
});

test('the settings name the pace that the worker really keeps', () => {
  const { min, max } = LIMITS.perHour;
  for (let perHour = min; perHour <= max; perHour++) {
    const minutes = nextSlot([0], { perHour, perDay: LIMITS.perDay.max }, 0) / 60_000;
    expect(german.t('pace', perHour)).toBe(`${Number.isInteger(minutes) ? '' : 'höchstens '}eine alle ${Math.floor(minutes)} Minuten`);
  }
});

test('the page names the oldest check, and none as long as an app was never checked', async () => {
  const checked = (at: number | null) => app({}, { scan: { state: 'done', error: null, checkedAt: at } });
  const line = async (...dates: (number | null)[]) => {
    await german.says(overview({}, { connections: dates.map(checked) }));
    return german.page.content.querySelector('.checked')?.querySelector('.soft')?.textContent;
  };
  const [now, old] = [Date.now(), Date.now() - 3 * DAY - 3_600_000];
  for (const dates of [[now, old], [old, now]]) expect(await line(...dates)).toBe(german.t('scan_done', old));
  expect(await line(now, null)).toBeUndefined();
});

test('the menu shows how much is open, and how many hints there are', async () => {
  const { page, says } = german;
  const counts = () => page.documentElement.querySelectorAll('a').filter((node) => node.closest('nav')).map((node) => node.getAttribute('data-count'));
  const [one] = overview({}).connections;
  const reasons = { violates: 1000, missing: 200, quality: 30, score: 4 };
  await says(overview({}, { connections: [{ ...one!, hints: 2 }, app({}, { totals: { ...one!.totals!, reasons }, hints: 1 }), app({}, { totals: null, plan: null, calendar: null })] }));
  expect(counts()).toEqual([null, null, null, '1.239', '3', null, null, null]);
  // On a phone, the menu is closed.
  const link = () => page.content.querySelector('.narrow')?.querySelector('a') ?? null;
  expect([link()?.textContent, link()?.getAttribute('href')]).toEqual(['3 Hinweise zu deinen Einstellungen ansehen', '#/hints']);
  // Without an answer, the last numbers are still the best ones.
  await says(null);
  expect(counts()[3]).toBe('1.239');
  const settled = { ...one!.totals!, reasons: { violates: 0, missing: 0, quality: 0, score: 0 } };
  await says(overview({}, { connections: [app({}, { totals: settled })] }));
  expect(counts()).toEqual(Array(8).fill(null));
  expect(link()).toBeNull();
});

describe('beside the menu', () => {
  test('everybody sees whether something is searched, and how to end that', async () => {
    const off = overview({ active: false, state: 'off' });
    expect((await german.says(off)).state).toBe('Probelauf');
    expect((await german.says(overview({}))).state).toBe('Suche ist anNotstopp');
    expect((await german.says(overview({}, { stopped: true }))).state).toBe('Notstopp aktivFortsetzen');
    expect((await german.says({ ...off, connections: [] })).state).toBe('Probelauf');
  });

  test('a stop that is not on the disk is shown as such', async () => {
    const { state } = await german.says(overview({}, { stopped: true, stopStored: false }));
    expect(state).toStartWith('Notstopp aktivEr ließ sich nicht speichern');
    expect((await german.says(overview({}, { stopped: true }))).state).toBe('Notstopp aktivFortsetzen');
  });

  test('the stop is there even if nobody knows what is going on, and says whether it got through', async () => {
    const { page, says } = german;
    const press = async (answer: string) => {
      page.find('Notstopp', page.documentElement).click();
      await page.until(() => page.documentElement.textContent.includes(answer));
    };
    const failed = 'Der Notstopp ist nicht angekommen.';
    german.letStop(false);
    expect((await says(null)).state).toBe('Stand unbekanntNotstopp');
    await press(failed);
    // Whoever has just looked away must still see it, whatever the page has learnt in the meantime.
    for (const next of [null, overview({}), null]) {
      await says(next);
      expect(page.documentElement.textContent).toContain(failed);
    }
    german.letStop(true);
    await press('Der Notstopp ist angekommen.');
    expect(page.documentElement.textContent).not.toContain(failed);
    expect((await says(overview({}))).state).toBe('Suche ist anNotstopp');
    // Someone else can have stopped it as well.
    german.letStop(false);
    await press(failed);
    await says(overview({}, { stopped: true }));
    expect(page.documentElement.textContent).not.toContain(failed);
  });

  test('only Retrievarr itself can say that a stop has got through', async () => {
    const { instead, page, says } = german;
    const failed = 'Der Notstopp ist nicht angekommen.';
    german.letStop(true);
    for (const text of ['<html>Bitte anmelden</html>', '{}', 'null', '[]', '{"changed":"true"}', '{"error":"x"}']) {
      await says(overview({}, { stopped: true }));
      expect(page.documentElement.textContent).not.toContain(failed);
      await says(overview({}));
      instead('search.stop', 200, text);
      page.find('Notstopp', page.documentElement).click();
      await page.until(() => page.documentElement.textContent.includes(failed));
      expect([text, page.documentElement.textContent.includes('Der Notstopp ist angekommen')]).toEqual([text, false]);
    }
    instead('search.stop');
  });

  test('a stop that another device has done in the meantime has not failed', async () => {
    const { page, says } = german;
    for (const [next, sign] of [
      [overview({}, { stopped: true }), 'Notstopp aktivFortsetzen'],
      [overview({ active: false, state: 'off' }), 'Probelauf'],
    ] as const) {
      await says(overview({}));
      german.letStop(false);
      const answer = page.hold('search.stop');
      page.find('Notstopp', page.documentElement).click();
      await says(next);
      answer();
      await Bun.sleep(5);
      expect(german.sign()).toBe(sign);
      expect(page.documentElement.textContent).not.toContain('Der Notstopp ist nicht angekommen.');
    }
  });

  test('whoever is sent to the login by the stop learns there that it did not get through', async () => {
    const { instead, page, says } = german;
    await says(overview({}));
    instead('search.stop', 401, '{"error":"login_required"}');
    page.find('Notstopp', page.documentElement).click();
    await page.until(() => page.left.includes('/login'));
    expect(sessionStorage.getItem('retrievarr-stop-failed')).toBe('yes');
    page.left.length = 0;
    sessionStorage.removeItem('retrievarr-stop-failed');
    page.localStorage.setItem('retrievarr-token', 'x');
    // The same goes for a proxy with a login of its own, whatever its answer looks like.
    for (const text of ['<h1>401 Authorization Required</h1>', '{"message":"Unauthorized"}', '{"error":{"code":401}}']) {
      instead('search.stop', 401, text);
      page.find('Notstopp', page.documentElement).click();
      await page.until(() => page.left.includes('/login'));
      expect([text, sessionStorage.getItem('retrievarr-stop-failed')]).toEqual([text, 'yes']);
      page.left.length = 0;
      sessionStorage.removeItem('retrievarr-stop-failed');
      page.localStorage.setItem('retrievarr-token', 'x');
    }
    instead('search.stop');
  });

  test('an error of a proxy is put into words as well', async () => {
    const { call, instead, problem } = german;
    for (const [status, text, code] of [
      [502, '{"message":"Bad gateway"}', 'offline'],
      [500, '{"error":{"code":500}}', 'internal'],
      [403, '<html></html>', 'internal'],
    ] as const) {
      instead('hints', status, text);
      const error = await call('hints').then(() => null, (error: Error) => error);
      expect([text, error?.message]).toEqual([text, code]);
      expect(problem(code)).not.toContain('undefined');
    }
    instead('hints');
  });

  test('a logout that did not work does not look like one', async () => {
    const { instead, page, says } = german;
    await says(overview({}));
    for (const [status, text, answer] of [
      [409, '{"error":"not_stored"}', 'Retrievarr kann gerade nichts speichern.'],
      [200, '<html>Bitte anmelden</html>', 'Retrievarr antwortet nicht.'],
    ] as const) {
      instead('logout', status, text);
      page.find('Abmelden', page.documentElement).click();
      await page.until(() => page.documentElement.textContent.includes(answer));
      expect([page.left, page.localStorage.getItem('retrievarr-token')]).toEqual([[], 'x']);
    }
    instead('logout');
  });

  test('a slow answer from before does not hide a stop', async () => {
    const { page } = german;
    await german.says(overview({}));
    const old = page.hold('overview');
    page.happen('visibilitychange');
    await Bun.sleep(5);
    // Only that one is late.
    page.hold('overview')();
    expect((await german.says(overview({}, { stopped: true }))).state).toBe('Notstopp aktivFortsetzen');
    old();
    await Bun.sleep(5);
    expect(german.sign()).toBe('Notstopp aktivFortsetzen');
  });
});

test('no request waits for ever, or the button for the stop would stay grey as well', async () => {
  const { fetch } = globalThis;
  let signal: unknown;
  globalThis.fetch = (async (_: string, options: RequestInit) => {
    signal = options.signal;
    throw signal;
  }) as unknown as typeof fetch;
  try {
    await expect(german.call('search.stop')).rejects.toMatchObject({ code: 'offline' });
  } finally {
    globalThis.fetch = fetch;
  }
  expect(signal).toBeInstanceOf(AbortSignal);
});

test('an app that was never read says so, instead of promising a search', async () => {
  const scan = { state: 'failed', error: 'unreachable', checkedAt: null } as const;
  const unread = (search: Partial<SearchView>) => german.says(overview({}, { connections: [app(search, { scan, totals: null, plan: null, calendar: null })] }));
  const toggle = () => german.page.content.querySelector('.switch')!;
  expect((await unread({})).lines).toEqual(['Nächste Suche', 'Wartet auf die erste Prüfung']);
  // It can be switched off at any time, but on only after someone could see what that means.
  expect([toggle().disabled, toggle().getAttribute('aria-label')]).toEqual([false, 'Suche: Filme']);
  await unread({ active: false, state: 'off' });
  expect(toggle().disabled).toBe(true);
});

/** Every key that is put together from a code, with numbers and names as they can occur. */
function everyText({ t, problem }: typeof german): string[] {
  const hints = ['upgrades_off', 'quality_not_allowed', 'propers_first', 'language_mismatch', 'analysis_off', 'no_recycle_bin'];
  return [
    ...PAUSES.flatMap((code) => [t(`pause_${code}`, 'Radarr', 1, 20), t(`pause_${code}`, 'Radarr', 25, 20), t(`short_${code}`)]),
    ...['queue_full', 'no_space'].flatMap((code) => [t(`big_${code}`, 20, 20), t(`big_${code}`, 25, 20), t(`big_${code}`, null, 20)]),
    ...['searching', 'waiting', 'paused', 'stopped', 'off'].map((code) => t(`sign_${code}`)),
    ...['light', 'dark'].map((code) => t(`theme_${code}`)),
    ...SCAN_ERRORS.map((code) => t(`error_${code}`)),
    ...OUTCOMES.map((code) => t(`outcome_${code}`)),
    ...EVENTS.map((code) => t(`event_${code}`)),
    ...REASONS.flatMap((code) => [t(code), t(`some_${code}`, 1), t(`some_${code}`, 2)]),
    ...hints.flatMap((code) => [t(code), t(`${code}_text`, 'Radarr', 2, ['A']), t(`${code}_fix`, 'Radarr')]),
    ...[...REFUSALS, 'login_not_stored', 'stop_failed', 'settings_changed', 'offline', 'worker_gone', 'login_required', 'wrong_credentials', 'busy', 'too_many_attempts', 'wrong_origin'].map(problem),
  ];
}

test('the overview looks again by itself, whatever it shows', async () => {
  german.page.leave();
  const watched = await open('de-DE', 20);
  try {
    const off = overview({ active: false, state: 'off' });
    const none = overview({}, { connections: [] });
    for (const [next, sign] of [
      [off, 'Probelauf'],
      [overview({}), 'Suche ist anNotstopp'],
      [null, 'Stand unbekanntNotstopp'],
      [overview({}, { stopped: true }), 'Notstopp aktivFortsetzen'],
      [null, 'Stand unbekanntNotstopp'],
      // The last connection was deleted, and later someone adds one on another device.
      [none, 'Probelauf'],
      [overview({}), 'Suche ist anNotstopp'],
      [off, 'Probelauf'],
    ] as const) {
      watched.answer(next);
      await watched.page.until(() => watched.sign() === sign && watched.page.text.includes('Filme') === Boolean(next?.connections.length));
    }
  } finally {
    watched.page.leave();
  }
});

test('a page that was opened in the middle of an update loads itself again as soon as that is over', async () => {
  // Nobody knows whether it still came from the old version.
  const watched = await open('de-DE', 20, undefined, null);
  const { page } = watched;
  try {
    await page.until('Noch einmal versuchen');
    expect(page.left).toEqual([]);
    watched.answer(overview({}));
    await page.until(() => page.left.length > 0);
    expect(page.left[0]).toBe('reload');
  } finally {
    page.leave();
  }
});

test('a page that does not understand the new version loads itself again, whatever went wrong before', async () => {
  // Otherwise that one looks as well after a while, and loads itself again.
  german.page.leave();
  const watched = await open('de-DE', 20);
  const { page } = watched;
  // The page says there what it stumbled over.
  const said = spyOn(console, 'error').mockImplementation(() => {});
  try {
    await page.until('Filme');
    page.find('Suche').click();
    await page.until('antwortet nicht');
    const { connections, ...rest } = overview({}, { version: '9.9.9' });
    watched.instead('overview', 200, JSON.stringify({ ...rest, now: Date.now(), connections: connections.map((one) => ({ ...one, search: {} })) }));
    await page.until(() => page.left.length > 0);
    expect([page.text.includes('schiefgegangen'), page.left[0]]).toEqual([true, 'reload']);
    expect(said).toHaveBeenCalled();
  } finally {
    said.mockRestore();
    page.leave();
  }
});

test('what went wrong stays beside its button, although the page looks again by itself', async () => {
  const watched = await open('de-DE', 20, 'retrievarr-stop-failed');
  const { page } = watched;
  try {
    // Before the last login, a stop did not get through. That is still to be done.
    expect(page.documentElement.textContent).toContain('Der Notstopp ist nicht angekommen.');
    expect(sessionStorage.getItem('retrievarr-stop-failed')).toBeNull();
    await page.until('Filme');
    const besides = () => page.content.querySelectorAll('.bad').map((node) => node.textContent);
    const used = (hour: number) => overview({ used: { hour, day: hour } });
    const seen = (hour: number) => page.until(`Stunde${hour} / 5`);
    const failed = 'Der Teil, der mit Radarr und Sonarr spricht, antwortet nicht.';
    // Once while the page stays as it is, and once while it is filled again before the answer arrives.
    for (const hour of [1, 3]) {
      const answer = page.hold('search.off');
      page.find('Suche').click();
      expect(besides()).toEqual([]);
      if (hour === 3) {
        watched.answer(used(hour));
        await seen(hour);
      }
      // At once, and not only with the next look.
      const look = page.hold('overview');
      await Bun.sleep(10);
      answer();
      await page.until(failed);
      look();
      watched.answer(used(hour + 1));
      await seen(hour + 1);
      expect(besides()).toEqual([expect.stringContaining(failed)]);
      // The next look fails completely. Whoever was not watching has to learn it all the same.
      watched.answer(null);
      await page.until('Noch einmal versuchen');
      watched.answer(used(hour + 1));
      await seen(hour + 1);
      expect(besides()).toEqual([expect.stringContaining(failed)]);
    }
    // Pressed again, or on another page and back, it is gone.
    page.location.hash = '#/hints';
    await page.until('Hinweise');
    page.location.hash = '#/overview';
    await seen(4);
    watched.answer(used(5));
    await seen(5);
    expect(besides()).toEqual([]);
  } finally {
    page.leave();
  }
});

test('what went wrong stays in the right card, even if two apps have the same name', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  try {
    const twice = (hour: number) => {
      const [one] = overview({ used: { hour, day: hour } }).connections;
      return overview({}, { connections: ['c-1', 'c-2'].map((id) => ({ ...one!, connection: { ...one!.connection, id } })) });
    };
    const cards = () => page.content.querySelectorAll('section').map((card) => card.querySelector('.bad') !== null);
    watched.answer(twice(1));
    await page.until('Stunde1 / 5');
    watched.instead('search.off', 409, '{"error":"not_stored"}');
    page.content.querySelectorAll('button').filter((node) => node.textContent === 'Suche')[1]?.click();
    await page.until('kann gerade nichts speichern');
    expect(cards()).toEqual([false, true]);
    watched.answer(twice(2));
    await page.until('Stunde2 / 5');
    expect(cards()).toEqual([false, true]);
  } finally {
    page.leave();
  }
});

/** The next part of a list with 160 entries. Checked like a real answer, so that nothing in here is made up. */
const planned = (title: string, mark = 'one', day: number | null = 1) => {
  const search = { scope: 'movie', title, season: null, episodes: [], reason: 'missing', day, due: null, loading: false, lastSearch: null };
  const more = { counts: { violates: 0, missing: 1, quality: 0, score: 0 }, quality: null, cutoff: null, score: null, minScore: 0, targetScore: 0 };
  const rows = Array.from({ length: 50 }, (_, index) => ({ ...search, ...more, position: index + 1 }));
  const answer = { mark, total: 160, pageSize: 50, due: 160, perDay: 50, days: 4, rows };
  return JSON.stringify(COMMANDS.plan.output(answer, 'output'));
};

test('an update does not throw anyone out of a long list', async () => {
  const watched = await open('de-DE');
  const { page } = watched;
  /** The list is divided into days, so its rows alone do not say it. */
  const entries = () => page.text.split('Kaltes Wasser').length - 1;
  const look = async () => {
    page.happen('visibilitychange');
    await Bun.sleep(20);
    return page.left.splice(0);
  };
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    page.find('Weitere anzeigen').click();
    await page.until(() => entries() === 100);
    watched.answer(overview({}, { version: '9.9.9' }));
    expect([await look(), entries()]).toEqual([[], 100]);
    // Back at the overview, nobody loses anything.
    page.location.hash = '#/overview';
    await page.until('Filme');
    expect(page.left).toEqual(['reload']);
  } finally {
    page.leave();
  }
});

test('a list that could not be made longer still looks again by itself', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    watched.instead('plan', 503, '{"error":"worker_gone"}');
    const answer = page.hold('plan');
    page.find('Weitere anzeigen').click();
    // Longer than until the next look, and nobody is looking in the meantime.
    page.look(false);
    await Bun.sleep(60);
    page.look(true);
    answer();
    await page.until('antwortet nicht');
    watched.instead('plan', 200, planned('Warmer Regen'));
    await page.until('Warmer Regen');
  } finally {
    page.leave();
  }
});

test('a list that had to start again says so for a while, and then looks again by itself', async () => {
  // Long enough that the next look falls into this time on a slow computer as well.
  const watched = await open('de-DE', 2500);
  const { page } = watched;
  const note = 'Sie beginnt deshalb von vorn.';
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    watched.instead('plan', 200, planned('Warmer Regen', 'two'));
    page.find('Weitere anzeigen').click();
    await page.until(note);
    watched.instead('plan', 200, planned('Neuer Schnee', 'three'));
    page.happen('visibilitychange');
    await page.until('Neuer Schnee');
    expect(page.text).toContain(note);
    await page.until(() => !page.text.includes(note));
  } finally {
    page.leave();
  }
});

test('the note about that is there even if the new start takes long', async () => {
  const watched = await open('de-DE', 200);
  const { page } = watched;
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    watched.instead('plan', 200, planned('Warmer Regen', 'two'));
    const part = page.hold('plan');
    page.find('Weitere anzeigen').click();
    await Bun.sleep(5);
    part();
    const start = page.hold('plan');
    await Bun.sleep(300);
    start();
    await page.until('Warmer Regen');
    expect(page.text).toContain('Sie beginnt deshalb von vorn.');
  } finally {
    page.leave();
  }
});

test.each([
  ['while the new one is loading', true],
  ['after the new one', false],
])('a part of the old list that arrives %s changes nothing any more', async (_, isEarly) => {
  const watched = await open('de-DE', 500);
  const { page } = watched;
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser', 'one', null));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    page.find('Weitere anzeigen').click();
    await page.until(() => page.content.querySelectorAll('li').length === 100);
    // It fits behind the parts before, or it is from a list that has changed already.
    if (!isEarly) watched.instead('plan', 200, planned('Kaltes Wasser', 'other', null));
    const old = page.hold('plan');
    page.find('Weitere anzeigen').click();
    await Bun.sleep(5);
    // Its answer is still on its way when someone starts all waiting times anew.
    const fresh = page.hold('plan');
    watched.instead('plan', 200, planned('Neuer Schnee', 'two'));
    watched.instead('waits.reset', 200, JSON.stringify({ name: 'Filme' }));
    page.find('Wartezeiten neu beginnen').click();
    page.find('Wartezeiten neu beginnen').click();
    await Bun.sleep(20);
    for (const answer of isEarly ? [old, fresh] : [fresh, old]) {
      answer();
      await Bun.sleep(5);
    }
    await page.until('Neuer Schnee');
    // Someone comes back to the page at once: a note about a new start would be there now.
    watched.instead('plan', 200, planned('Später Frost', 'three'));
    page.happen('visibilitychange');
    await page.until('Später Frost');
    expect(page.text).not.toContain('Sie beginnt deshalb von vorn.');
    // And the list still looks again by itself.
    watched.instead('plan', 200, planned('Warmer Regen', 'four'));
    await page.until('Warmer Regen');
    expect(page.content.querySelectorAll('li')).toHaveLength(50);
  } finally {
    page.leave();
  }
});

test('a list that fails late changes nothing on the page that is open by now', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  try {
    await page.until('Filme');
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan';
    await page.until('Kaltes Wasser');
    page.find('Weitere anzeigen').click();
    await page.until(() => page.content.querySelectorAll('li').length === 100);
    const answer = page.hold('plan');
    page.find('Weitere anzeigen').click();
    page.location.hash = '#/overview';
    await page.until('Stunde0 / 5');
    watched.instead('plan', 503, '{"error":"worker_gone"}');
    answer();
    await Bun.sleep(30);
    watched.answer(overview({ used: { hour: 2, day: 2 } }));
    await page.until('Stunde2 / 5');
  } finally {
    page.leave();
  }
});

test('what went wrong is not lost if its button is gone at that moment, or if someone tries to load the page again', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  try {
    await page.until('Filme');
    const answer = page.hold('search.off');
    page.find('Suche').click();
    // The look that was already on its way fails first, and with it goes the button.
    watched.answer(null);
    await page.until('Noch einmal versuchen');
    answer();
    await Bun.sleep(5);
    page.find('Noch einmal versuchen').click();
    await Bun.sleep(5);
    watched.answer(overview({ used: { hour: 3, day: 3 } }));
    page.find('Noch einmal versuchen').click();
    await page.until('Stunde3 / 5');
    expect(page.content.querySelectorAll('.bad')).toHaveLength(1);
  } finally {
    page.leave();
  }
});

test('the focus stays with the right app, even if two have the same name', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  const twice = (state: 'running' | 'done') => {
    const [one] = overview({}).connections;
    return overview({}, { connections: ['c-1', 'c-2'].map((id) => ({ ...one!, scan: { ...one!.scan, state }, connection: { ...one!.connection, id } })) });
  };
  try {
    watched.answer(twice('running'));
    page.location.hash = '#/connections';
    await page.until('Löschen');
    const buttons = () => page.content.querySelectorAll('button').filter((node) => node.textContent === 'Löschen');
    const isFocused = () => buttons().map((node) => node === page.focus);
    buttons()[1]?.focus();
    expect(isFocused()).toEqual([false, true]);
    const before = buttons()[1];
    watched.answer(twice('done'));
    await page.until(() => buttons()[1] !== before);
    expect(isFocused()).toEqual([false, true]);
  } finally {
    page.leave();
  }
});

test('the same goes for the links between the apps above a list', async () => {
  const watched = await open('de-DE', 20);
  const { page } = watched;
  try {
    const [one] = overview({}).connections;
    watched.answer(overview({}, { connections: ['c-1', 'c-2'].map((id) => ({ ...one!, connection: { ...one!.connection, id } })) }));
    watched.instead('plan', 200, planned('Kaltes Wasser'));
    page.location.hash = '#/plan?app=c-2';
    await page.until('Kaltes Wasser');
    const tabs = () => page.content.querySelector('.tabs')?.querySelectorAll('a') ?? [];
    tabs()[1]?.focus();
    watched.instead('plan', 200, planned('Warmer Regen', 'two'));
    await page.until('Warmer Regen');
    expect(tabs().map((node) => node === page.focus)).toEqual([false, true]);
  } finally {
    page.leave();
  }
});

const found = (title: string, mark = 'one') => {
  const row = { title, season: null, episode: null, episodeTitle: null, reason: 'missing', quality: null, score: null, lastSearch: null, due: null, loading: false, released: null, fresh: false };
  return JSON.stringify(COMMANDS.findings.output({ mark, total: 160, pageSize: 50, rows: Array.from({ length: 50 }, () => row) }, 'output'));
};

test('a late part of a list with another filter does not start the new one again', async () => {
  const watched = await open('de-DE');
  const { page } = watched;
  const rows = () => page.content.querySelector('tbody')?.rows.length;
  try {
    await page.until('Filme');
    watched.instead('findings', 200, found('Kaltes Wasser'));
    page.location.hash = '#/open';
    await page.until('Kaltes Wasser');
    // The next part belongs to a list that has changed. It is still on its way when another reason is chosen.
    watched.instead('findings', 200, found('Kaltes Wasser', 'other'));
    const late = page.hold('findings');
    page.find('Weitere anzeigen').click();
    await Bun.sleep(5);
    const next = page.hold('findings');
    watched.instead('findings', 200, found('Warmer Regen', 'two'));
    page.content.querySelector('#reason')?.enter('missing');
    next();
    await page.until('Warmer Regen');
    page.find('Weitere anzeigen').click();
    await page.until(() => rows() === 100);
    late();
    await Bun.sleep(20);
    expect(rows()).toBe(100);
    expect(page.text).not.toContain('Sie beginnt deshalb von vorn.');
  } finally {
    page.leave();
  }
});

test('every code has its own text in both languages', async () => {
  const texts = { german: everyText(german), english: [] as string[] };
  german.page.leave();
  const english = await open('en-US');
  try {
    texts.english = everyText(english);
    expect([4, 7].map((perHour) => english.t('pace', perHour))).toEqual(['one every 15 minutes', 'at most one every 8 minutes']);
    expect((await english.says(overview({ state: 'paused', pause: pause('no_space', 12, 50) }))).lines).toEqual(['Not enough space', '12 GB free', expect.stringMatching(/^Waits because only 12 GB stay free/)]);
    expect((await english.says(withPlan({}, { dueAgain: Date.now() + 2.5 * DAY }))).lines[1]).toMatch(/^2\sdays\s1[12]\sh$/);
    expect((await english.says(withPlan({}, { dueAgain: Date.now() + DAY + 60_000 }))).lines[1]).toMatch(/^1\sday$/);
  } finally {
    english.page.leave();
  }
  for (const list of Object.values(texts)) {
    // A key without a text comes back as it is, and an unknown problem as "something went wrong".
    for (const text of list) expect(text).not.toMatch(/[a-z]_[a-z]|undefined|null|NaN|\[object|Da ist etwas schiefgegangen|^Something went wrong\./);
  }
  const same = texts.german.filter((text, index) => text === texts.english[index]);
  expect(same).toEqual([]);
});
