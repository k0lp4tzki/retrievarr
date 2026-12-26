/** Every state a search can be in, and every code the server can send, in words. */
import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMANDS, OUTCOMES, PAUSES, REASONS, REFUSALS, SCAN_ERRORS, type OutputOf, type PauseCode, type SearchView } from '../src/shared/protocol.ts';
import { EVENTS } from '../src/web/store.ts';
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
  pause: null,
  skipped: null,
  lost: 0,
  used: { hour: 0, day: 0 },
  lately: { searches: 0, grabbed: 0 },
};
const app = (search: Partial<SearchView>, more: Partial<App> = {}): App => ({
  connection: { id: 'c-1', name: 'Filme', kind: 'radarr', url: 'http://10.0.0.5:7878' },
  scan: { state: 'done', error: null, checkedAt: Date.now() },
  search: { ...quiet, ...search },
  appVersion: '9.9.9',
  recycleBin: true,
  totals: { monitored: 10, settled: 5, locked: 0, upcoming: 0, reasons: { violates: 5, missing: 0, quality: 0, score: 0 }, fresh: 0 },
  plan: { due: 0, loading: 0, waiting: 5, days: 0, nextDue: Date.now() + 40 * DAY },
  ...more,
});
const overview = (search: Partial<SearchView>, more: Partial<Overview> = {}): Overview => ({
  stopped: false,
  stopStored: true,
  perHour: 5,
  perDay: 50,
  connections: [app(search)],
  ...more,
});

/** The scripts of the page in one language, with a server that says whatever it is told to. */
async function open(language: string, wait = 10_000, kept?: string) {
  let now: Overview | null = overview({});
  let stops = false;
  /** What is answered instead, for example by a proxy that wants a login of its own. */
  const instead = new Map<string, { status: number; text: string }>();
  const answers: Record<string, () => unknown> = {
    // Checked like a real answer, so that nothing in here is made up.
    '/api/overview': () => now && COMMANDS.overview.output(now, 'output'),
    '/api/hints': () => ({ hints: [] }),
    '/api/search.stop': () => stops && { changed: true },
  };
  const send = async (_: string, path: string) => {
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
  const [{ t }, { call, Problem, problemText }] = [await load('words'), await load('shared')];
  await load('app');
  return {
    page,
    t: t as (key: string, ...values: unknown[]) => string,
    problem: (code: string) => problemText(new Problem(code, { seconds: 100 })) as string,
    call: call as (name: string) => Promise<unknown>,
    /** From now on, the server says this. The page only learns that when it asks the next time. */
    answer: (next: Overview | null) => void (now = next),
    sign: () => page.documentElement.querySelector('.state')?.textContent ?? '',
    /** Whether the emergency stop gets through. */
    letStop: (does: boolean) => void (stops = does),
    /** From now on, this comes back for one command. Without a text, the server answers again. */
    instead: (command: string, status = 200, text = '') => void (text ? instead.set(`/api/${command}`, { status, text }) : instead.delete(`/api/${command}`)),
    /** What the page says beside the menu and in the card. */
    says: async (next: Overview | null) => {
      now = next;
      page.happen('visibilitychange');
      await Bun.sleep(5);
      const [state, card] = [page.documentElement.querySelector('.state'), page.content.querySelector('.search')];
      return { state: state?.textContent ?? '', card: card?.textContent ?? '', all: page.text };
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

test('each state is one sentence that says what goes on, or why nothing does', async () => {
  const at = new Date(new Date().setHours(23, 59, 0, 0)).getTime();
  const film: SearchView['now'] = { scope: 'movie', title: 'Kaltes Wasser', season: null, episodes: [], reason: 'missing' };
  const season: SearchView['now'] = { scope: 'season', title: 'Küche 7', season: 2, episodes: [1, 2, 3, 4], reason: 'missing' };
  const cases: [Partial<SearchView>, string][] = [
    [{ active: false, state: 'off' }, 'Probelauf. Es wird nichts gesucht.'],
    [{}, 'Die nächste Suche startet gleich.'],
    [{ next: at }, 'Nächste Suche: 23:59.'],
    [{ state: 'searching', now: film }, 'Sucht gerade: Kaltes Wasser.'],
    [{ state: 'searching', now: season }, 'Sucht gerade: Küche 7, Staffel 2, eine Suche für 4 Folgen.'],
    [{ active: false, state: 'searching', now: film }, 'Sucht gerade: Kaltes Wasser.'],
    [{ state: 'idle', next: at }, 'Gerade ist keine Suche fällig. Die nächste wird fällig: '],
    [{ pause: pause('own_error') }, 'Wartet, weil in Retrievarr selbst etwas schiefging. Was genau, steht im Log. Nächster Versuch: 23:59.'],
    [{ pause: pause('files_lost', 25), lost: 25 }, 'Wartet auf dich, weil in Radarr viele Dateien auf einmal fehlen.'],
    [{ pause: pause('not_checked', null, null, 'timeout') }, 'Wartet, weil sich Radarr zurzeit nicht prüfen lässt. Die App hat nicht rechtzeitig geantwortet. Nächster Versuch: 23:59.'],
    [{ pause: pause('no_answer', null, null, 'key_rejected') }, 'Wartet, weil Radarr nicht richtig geantwortet hat. Der API-Key wurde abgelehnt. '],
    [{ pause: pause('refused', null, null, 'unexpected_answer') }, 'Wartet, weil Radarr eine Suche abgelehnt hat. '],
    [{ pause: pause('busy') }, 'Wartet, weil in Radarr schon eine andere Suche läuft. Nächster Versuch: 23:59.'],
    [{ pause: pause('queue_full', 1, 1) }, 'Wartet, weil in Radarr noch 1 Download aussteht. Weiter geht es, sobald es weniger als 1 sind. Kommt dort nichts voran, sieh in Radarr unter „Aktivität“ nach. Nächster Versuch: 23:59. Grenze ändern'],
    [{ pause: pause('queue_full', 140, 20) }, 'Wartet, weil in Radarr noch 140 Downloads ausstehen. Weiter geht es, sobald es weniger als 20 sind.'],
    [{ pause: pause('no_indexer') }, 'Wartet, weil laut Radarr kein Indexer für automatische Suchen bereit ist.'],
    [{ pause: pause('no_client') }, 'Wartet, weil Radarr ein Problem mit dem Download-Client meldet.'],
    [{ pause: pause('no_folder') }, 'Wartet, weil Radarr nicht an den Ordner der Bibliothek kommt.'],
    [{ pause: pause('no_space', 12, 50) }, 'Wartet, weil nach allen Downloads, die noch kommen, nur 12 GB frei bleiben. Nötig sind 50 GB.'],
    [{ pause: pause('no_space', null, 50) }, 'Wartet, weil Radarr nicht weiß, wie viel Platz auf dem Laufwerk frei ist. Mit der Grenze 0 wird das nicht geprüft.'],
  ];
  for (const [search, sentence] of cases) {
    const { card } = await german.says(overview({ ...(search.pause ? { state: 'paused', next: at } : {}), ...search }));
    expect(card).toStartWith(sentence);
  }
  expect(cases.map(([{ pause }]) => pause?.code).filter(Boolean)).toEqual(expect.arrayContaining([...PAUSES]));
  // The stop comes before every other reason.
  for (const [search] of cases.filter(([{ state }]) => state !== 'searching' && state !== 'off')) {
    expect((await german.says(overview(search, { stopped: true }))).card).toStartWith('Angehalten durch den Notstopp.');
  }
});

test('the card also says what is left out, what counts and what it has brought', async () => {
  const { card } = await german.says(
    overview({ skipped: pause('no_space', 12, 50), used: { hour: 1, day: 7 }, lately: { searches: 1200, grabbed: 1 } }),
  );
  expect(card).toContain('Ein Teil bleibt zurzeit außen vor, weil nach allen Downloads, die noch kommen, nur 12 GB frei bleiben. Nötig sind 50 GB. Grenze ändern');
  expect(card).toContain('In der letzten Stunde 1 von 5 Suchen, in den letzten 24 Stunden 7 von 50.');
  expect(card).toContain('In den letzten 30 Tagen 1.200 Suchen, dabei 1 Download gestartet.');
  expect((await german.says(overview({ skipped: pause('no_folder') }))).card).toContain('Ein Teil bleibt zurzeit außen vor, weil Radarr nicht an seinen Ordner kommt.');
  const lost = await german.says(overview({ active: false, state: 'off', lost: 25 }));
  // Also in the dry run: whoever switches the searches on later should know.
  expect(lost.all).toContain('25 Dateien sind in Radarr kurz nacheinander verschwunden.');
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
  const { card } = await german.says(overview({}, { connections: [app({}, { scan, totals: null, plan: null })] }));
  expect(card).toStartWith('Wartet auf die erste Prüfung.');
});

/** Every key that is put together from a code, with numbers and names as they can occur. */
function everyText({ t, problem }: typeof german): string[] {
  const hints = ['upgrades_off', 'quality_not_allowed', 'propers_first', 'language_mismatch', 'analysis_off', 'no_recycle_bin'];
  return [
    ...PAUSES.flatMap((code) => [t(`pause_${code}`, 'Radarr', 1, 20), t(`pause_${code}`, 'Radarr', 25, 20)]),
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
    const seen = (hour: number) => page.until(`In der letzten Stunde ${hour} von 5`);
    const failed = 'Der Teil, der mit Radarr und Sonarr spricht, antwortet nicht.';
    // Once while the page stays as it is, and once while it is filled again before the answer arrives.
    for (const hour of [1, 3]) {
      const answer = page.hold('search.off');
      page.find('Suche ausschalten').click();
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
    await page.until('In der letzten Stunde 1 von 5');
    watched.instead('search.off', 409, '{"error":"not_stored"}');
    page.content.querySelectorAll('button').filter((node) => node.textContent === 'Suche ausschalten')[1]?.click();
    await page.until('kann gerade nichts speichern');
    expect(cards()).toEqual([false, true]);
    watched.answer(twice(2));
    await page.until('In der letzten Stunde 2 von 5');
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
    await page.until('In der letzten Stunde 0 von 5');
    watched.instead('plan', 503, '{"error":"worker_gone"}');
    answer();
    await Bun.sleep(30);
    watched.answer(overview({ used: { hour: 2, day: 2 } }));
    await page.until('In der letzten Stunde 2 von 5');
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
    page.find('Suche ausschalten').click();
    // The look that was already on its way fails first, and with it goes the button.
    watched.answer(null);
    await page.until('Noch einmal versuchen');
    answer();
    await Bun.sleep(5);
    page.find('Noch einmal versuchen').click();
    await Bun.sleep(5);
    watched.answer(overview({ used: { hour: 3, day: 3 } }));
    page.find('Noch einmal versuchen').click();
    await page.until('In der letzten Stunde 3 von 5');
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
    expect((await english.says(overview({ state: 'paused', pause: pause('no_space', 12, 50) }))).card).toStartWith('Waits because only 12 GB stay free');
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
