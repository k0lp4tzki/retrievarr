/** Everything on the page that shows something. What starts and stops searches has its own tests. */
import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import type { FakeArr } from '../dev/fake-arr.ts';
import { App, Browser, NAME, PASSWORD, signedIn, tempDir } from './app.ts';
import { openPage, type Tag } from './browser.ts';
import { openProgram, run } from './program.ts';

describe('the program', async () => {
  const { page, login, direct, newArr, connect, checked, go, fillIn, clear, close } = await openProgram();
  afterEach(clear);
  afterAll(close);

  /** Lets every check of this app wait until the returned function is called. */
  const holdLists = (arr: FakeArr) => {
    const { promise, resolve } = Promise.withResolvers<void>();
    arr.listGate = promise;
    return resolve;
  };

  test('shows the first connection and its result without another click', async () => {
    const arr = newArr();
    // Opened by its menu entry, the address already is the one that follows after connecting.
    await go('Übersicht');
    expect(page.location.hash).toBe('#/overview');
    page.find('Verbindung hinzufügen').click();
    fillIn(arr);
    const clicked = Date.now();
    page.find('Verbinden').click();
    await page.until('Nur Vorschau');
    // At once, and not only when the page looks again by itself after ten seconds.
    expect(Date.now() - clicked).toBeLessThan(6000);
    await page.until(/ von \d+ Filmen offen/);
    expect(() => page.dialog).toThrow();
    await go('Verbindungen');
    expect(page.text).toContain('Radarr 9.9.9');
  });

  test('claims no result before there is one, and shows it as soon as it is there', async () => {
    for (const [name, result] of [['Als Nächstes', 'Tag 1'], ['Offen', 'Treffer'], ['Hinweise', 'Betroffen:']] as const) {
      const arr = newArr();
      const release = holdLists(arr);
      const id = await connect(arr, 'Neu');
      await go(name);
      expect(page.text).toContain('Die erste Prüfung läuft noch');
      expect(page.text).not.toContain('Keine Auffälligkeiten');
      release();
      await page.until(result);
      expect(page.text).not.toContain('Die erste Prüfung läuft noch');
      await direct('connections.delete', { id });
    }
  });

  test('says why there is no result if the first check has failed', async () => {
    const arr = newArr();
    const release = holdLists(arr);
    await connect(arr, 'Kaputt');
    arr.behaviour = 'garbage';
    release();
    for (const name of ['Als Nächstes', 'Offen', 'Hinweise']) {
      await go(name);
      await page.until('Unerwartete Antwort');
    }
  });

  test('a running check moves neither the focus nor anything else, unless something is new', async () => {
    const [first, second] = [newArr(), newArr()];
    await connect(first, 'Eins');
    await checked();
    const release = holdLists(second);
    await connect(second, 'Zwei');
    await go('Übersicht');
    const cards = () => page.content.querySelectorAll('section');
    const planOf = () => cards()[0]?.querySelector('.caption')?.querySelector('a') as Tag;
    const link = planOf();
    link.focus();
    const asked = () => page.asked.filter((command) => command === 'overview').length;
    const before = asked();
    await page.until(() => asked() >= before + 2);
    expect(page.focus).toBe(link);
    release();
    await page.until(() => cards()[1]?.textContent.includes('am Ziel'));
    expect(page.focus).not.toBe(link);
    expect(page.focus).toBe(planOf());
  });

  test('a late answer changes nothing on the page that was opened in the meantime', async () => {
    const arr = newArr();
    await connect(arr, 'Radarr');
    await checked();
    await go('Übersicht');
    // One page is still loading when the next one is opened.
    const release = page.hold('findings');
    page.find('Offen').click();
    await page.until(() => page.location.hash.startsWith('#/open') && page.asked.at(-1) === 'findings');
    await go('Einstellungen');
    release();
    await Bun.sleep(100);
    expect(page.location.hash).toBe('#/settings');

    // A refresh is on its way when the next page is opened.
    const finish = holdLists(arr);
    await direct('scan.start');
    await go('Übersicht');
    const answer = page.hold('overview');
    const before = page.asked.length;
    await page.until(() => page.asked.length > before);
    page.find('Offen').click();
    await Bun.sleep(5);
    answer();
    await page.until('Treffer');
    page.input('search').enter('Silent');
    await Bun.sleep(1700);
    expect(page.input('search').value).toBe('Silent');
    finish();

    // A search starts with a short delay. By then, another page is open.
    page.input('search').enter('Harbor');
    await go('Konto');
    await Bun.sleep(400);
    expect(page.location.hash).toBe('#/account');
  });

  test('the next part of a list always fits behind the ones before', async () => {
    const arr = newArr();
    const id = await connect(arr, 'Radarr');
    await checked();
    await go('Offen');
    const titles = () => page.content.querySelectorAll('tr').slice(1).map((row) => row.querySelector('th')?.textContent);
    expect(titles()).toHaveLength(50);
    page.find('Weitere anzeigen').click();
    await page.until(() => titles().length === 100);
    const seen = titles();
    expect(new Set(seen).size).toBe(100);

    // Another check in the meantime has found that five of them are done.
    arr.data.movies = arr.data.movies.filter(({ title }) => !seen.slice(0, 5).some((name) => name?.startsWith(`${title}`)));
    await direct('scan.start');
    await checked();
    page.find('Weitere anzeigen').click();
    await page.until('Die Liste hat sich inzwischen geändert');
    expect(titles()).toEqual(seen.slice(5, 55));
    expect(page.text).toContain(`${(await direct('findings', { connection: id, page: 1 })).total} Treffer`);
    page.find('Weitere anzeigen').click();
    await page.until(() => titles().length === 100);
    expect(titles().slice(0, 95)).toEqual(seen.slice(5));

    // The plan also follows the settings, and someone can change them on another device.
    await go('Als Nächstes');
    const positions = () => page.content.querySelectorAll('.position').map((node) => Number(node.textContent));
    page.find('Weitere anzeigen').click();
    await page.until(() => positions().length === 100);
    const { settings } = await direct('settings.get');
    await direct('settings.set', { ...settings, perDay: 10 });
    page.find('Weitere anzeigen').click();
    await page.until('Die Liste hat sich inzwischen geändert');
    expect(positions()).toEqual(Array.from({ length: 50 }, (_, index) => index + 1));
    expect(page.text).toContain('Tag 5');
    await direct('settings.set', settings);

    // The page is just looking again by itself when someone asks for more of the list.
    await go('Als Nächstes');
    const [late, before] = [page.hold('plan'), page.asked.length];
    page.happen('visibilitychange');
    await page.until(() => page.asked.slice(before).includes('plan'));
    page.hold('plan')();
    page.find('Weitere anzeigen').click();
    await page.until(() => positions().length === 100);
    late();
    await Bun.sleep(20);
    expect(positions()).toHaveLength(100);
  });

  test('nothing looks saved that is not', async () => {
    await go('Einstellungen');
    page.input('perDay').enter('60');
    for (const change of [() => page.input('perHour').enter('4'), () => page.find('Voreinstellung einsetzen').click()]) {
      page.find('Speichern').click();
      await page.until('Gespeichert.');
      change();
      expect(page.text).not.toContain('Gespeichert.');
    }
    expect((await direct('settings.get')).settings).toMatchObject({ perDay: 60, perHour: 4 });
    page.find('Speichern').click();
    await page.until('Gespeichert.');
    const { settings, defaults } = await direct('settings.get');
    expect(settings).toEqual(defaults);
  });

  test('the settings follow at once what someone enters', async () => {
    await go('Einstellungen');
    const besides = (name: string) => page.input(name).parentElement?.querySelector('output')?.textContent;
    expect(besides('perHour')).toBe('eine alle 12 Minuten');
    // What cannot be saved gets no answer that looks as if it could.
    for (const [perHour, pace] of [['4', 'eine alle 15 Minuten'], ['7', 'höchstens eine alle 8 Minuten'], ['', ''], ['0', ''], ['21', ''], ['2.5', ''], ['20', 'eine alle 3 Minuten']]) {
      page.input('perHour').enter(perHour as string);
      expect(besides('perHour')).toBe(pace as string);
    }
    // What stays the same is not written again. Otherwise a screen reader could read it out with every key.
    const texts = () => ['perHour', 'violates', 'missing', 'quality', 'score'].map((name) => page.input(name).parentElement?.querySelector('output')?.childNodes[0]);
    const before = texts();
    page.input('perDay').enter('60');
    expect(texts().every((text, index) => text !== undefined && text === before[index])).toBe(true);
    // The four shares are 4, 3, 2 and 1.
    expect(besides('violates')).toBe(new Intl.NumberFormat('de', { style: 'percent' }).format(0.4));
    page.input('violates').enter('0');
    expect([besides('violates'), besides('missing')]).toEqual([0, 0.5].map((part) => new Intl.NumberFormat('de', { style: 'percent' }).format(part)));
    page.find('Voreinstellung einsetzen').click();
    expect([besides('perHour'), besides('missing')]).toEqual(['eine alle 12 Minuten', new Intl.NumberFormat('de', { style: 'percent' }).format(0.3)]);
  });

  test('an old settings page does not undo what was changed elsewhere', async () => {
    await go('Einstellungen');
    const { settings } = await direct('settings.get');
    await direct('settings.set', { ...settings, perDay: 5 });
    page.input('minFree').enter('80');
    page.find('Speichern').click();
    await page.until('inzwischen an anderer Stelle geändert');
    expect((await direct('settings.get')).settings).toMatchObject({ perDay: 5, minFree: settings.minFree });
    // Opened again, it knows the new ones, and can be saved more than once.
    page.find('Einstellungen').click();
    await page.until(() => page.input('perDay').value === '5');
    for (const minFree of [81, 82]) {
      page.input('minFree').enter(String(minFree));
      page.find('Speichern').click();
      await page.until('Gespeichert.');
      expect((await direct('settings.get')).settings).toMatchObject({ perDay: 5, minFree });
    }
    await direct('settings.set', settings);
  });

  test('while something is being sent, its window stays, and closing it by force means cancel', async () => {
    const arr = newArr();
    await go('Hinweise');
    page.find('Verbindung hinzufügen').click();
    expect(page.dialog.dispatchEvent({ type: 'cancel' })).toBe(true);
    fillIn(arr);
    const answer = page.hold('connections.create');
    page.find('Verbinden').click();
    const { dialog } = page;
    expect(page.find('Abbrechen').disabled).toBe(true);
    expect(dialog.dispatchEvent({ type: 'cancel' })).toBe(false);
    expect(dialog.getAttribute('closedby')).toBe('none');
    dialog.close();
    await go('Konto');
    answer();
    await page.until(() => page.asked.includes('connections.delete'));
    await Bun.sleep(50);
    expect((await direct('connections.list')).connections).toEqual([]);
    expect(page.location.hash).toBe('#/account');
  });

  test('the entry of the open page loads it again and closes the menu', async () => {
    await go('Verbindungen');
    const menu = page.find('Menü');
    menu.click();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    const id = await connect(newArr(), 'Von woanders');
    page.find('Verbindungen').click();
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    await page.until('Von woanders');
    await direct('connections.delete', { id });
    // The same after a while in the background.
    page.happen('visibilitychange');
    await page.until(() => !page.text.includes('Von woanders'));
  });

  test('explains every hint and every kind of open item in words', async () => {
    await connect(newArr(), 'Radarr');
    await checked();
    const { hints } = await direct('hints');
    await go('Hinweise');
    const shown = page.content.querySelectorAll('article').map((hint) => hint.querySelector('h3')?.textContent ?? '');
    expect(shown).toHaveLength(hints.length);
    for (const title of shown) expect(title).not.toMatch(/_/);
    await go('Übersicht');
    const [{ totals }] = (await direct('overview')).connections;
    const line = (name: string) => page.content.querySelectorAll('li').find((part) => part.textContent.endsWith(name))?.textContent;
    expect(line('Verstößt gegen das Profil')).toBe(`${totals.reasons.violates} Verstößt gegen das Profil`);
    expect(line('Kein Upgrade möglich')).toBe(`${totals.locked} Kein Upgrade möglich`);
    expect(line('Am Ziel')).toBe(`${totals.settled} Am Ziel`);
    // The plan also names what the apps are still left to themselves with.
    await go('Als Nächstes');
    expect(totals.fresh).toBe(1);
    expect(page.text).toContain('1 Film ist noch zu neu und bleibt vorerst Radarr überlassen.');
    expect(page.text).not.toMatch(/undefined|NaN|\[object/);
  });

  test('a new password signs this device in again and all copies of its login out', async () => {
    const next = 'ein neuer langer Satz 43';
    const change = async (current: string, answer: string) => {
      for (const [field, value] of Object.entries({ current, next, repeat: next })) page.input(field).enter(value);
      page.find('Speichern').click();
      await page.until(answer);
    };
    await go('Konto');
    await change('falsch falsch falsch', 'Das bisherige Passwort stimmt nicht');
    await change(PASSWORD, 'Alle anderen Geräte wurden abgemeldet');
    expect(await direct('session')).toEqual({ error: 'login_required' });
    login.token = page.localStorage.getItem('retrievarr-token');
    await go('Übersicht');
    await go('Konto');
    expect(page.text).toContain('Passwort zur Bestätigung falsch eingegeben');
    expect(page.left).toEqual([]);
  });

  test('a late refusal does not sign out a newer login of another tab', async () => {
    await go('Einstellungen');
    const [valid, answer] = [login.token, page.hold('overview')];
    const before = page.asked.length;
    page.localStorage.setItem('retrievarr-token', 'x'.repeat(43));
    page.find('Übersicht').click();
    await page.until(() => page.asked.length > before);
    page.localStorage.setItem('retrievarr-token', valid ?? '');
    answer();
    await page.until(() => page.left.length > 0);
    // The login page finds a valid login and leads back at once.
    expect(page.left).toEqual(['/login']);
    expect(page.localStorage.getItem('retrievarr-token')).toBe(valid);
    page.left.length = 0;
  });

  test('ends with the logout, on the server too', async () => {
    page.find('Abmelden').click();
    await page.until(() => page.left.at(-1) === '/login');
    expect(page.localStorage.getItem('retrievarr-token')).toBeNull();
    expect(await direct('session')).toEqual({ error: 'login_required' });
  });
});

test('the login says so if the emergency stop did not get through because the last one had expired', async () => {
  const app = new App();
  const page = openPage(new Browser(app), 'login');
  sessionStorage.setItem('retrievarr-stop-failed', 'yes');
  const scripts = tempDir();
  cpSync(new URL('../src/web/public', import.meta.url), scripts, { recursive: true });
  await import(join(scripts, 'login.js'));
  expect(page.text).toContain('Der Notstopp ist nicht angekommen, weil deine Anmeldung abgelaufen war.');
  // The program shows it as well after the login, and takes the mark away.
  expect(sessionStorage.getItem('retrievarr-stop-failed')).toBe('yes');
  page.leave();
  app.stop();
});

test('the login does not praise the emergency stop if nobody can get to it', async () => {
  for (const [kind, button, text] of [
    ['login', 'Anmelden', 'Soll nichts mehr gesucht werden, beende Retrievarr ganz, in Docker den Container „retrievarr-worker“.'],
    ['setup', 'Konto anlegen', 'Soll nichts mehr gesucht werden, beende Retrievarr ganz, in Docker den Container „retrievarr-worker“.'],
  ] as const) {
    // The disk is full, so there can be no new session.
    const send = async () => ({ status: 409, headers: new Headers(), text: '{"error":"not_stored"}', json: null });
    const page = openPage({ send, token: null, cookie: null } as unknown as Browser, kind);
    try {
      const scripts = tempDir();
      cpSync(new URL('../src/web/public', import.meta.url), scripts, { recursive: true });
      await import(join(scripts, 'login.js'));
      for (const field of page.content.querySelectorAll('input')) field.enter('zwölf Zeichen und mehr');
      page.find(button).click();
      await page.until(text);
      expect(page.text).not.toContain('Notstopp');
    } finally {
      page.leave();
    }
  }
});

test('half a login ends at the login form instead of going back and forth', async () => {
  const { app, browser } = await signedIn();
  const other = new Browser(app);
  await other.login();
  const wrong = 'x'.repeat(43);
  for (const [cookie, token] of [[browser.cookie, null], [browser.cookie, wrong], [null, browser.token], [browser.cookie, other.token]]) {
    const visitor = Object.assign(new Browser(app), { cookie, token });
    // A script runs only once, so each page gets its own copy of all of them.
    let kept: string | null = null;
    const way: string[] = [];
    for (let address = '/'; address && way.length < 6; ) {
      const name = (await visitor.send('GET', address)).text.includes('/app.js') ? 'app' : 'login';
      way.push(name);
      const page = openPage(visitor, name);
      if (kept) sessionStorage.setItem('retrievarr-returned', kept);
      const scripts = tempDir();
      cpSync(new URL('../src/web/public', import.meta.url), scripts, { recursive: true });
      await import(join(scripts, `${name}.js`));
      if (name === 'app') await page.until(() => page.left.length > 0);
      address = page.left[0] ?? '';
      visitor.token = page.localStorage.getItem('retrievarr-token');
      kept = sessionStorage.getItem('retrievarr-returned');
      if (!address) expect(page.text).toContain('Anmelden');
      page.leave();
    }
    expect(way).toEqual(cookie ? ['app', 'login'] : ['login']);
  }
  app.stop();
});

test('the first page creates the account and signs in', async () => {
  const app = new App();
  const browser = new Browser(app);
  const page = openPage(browser, 'setup');
  await run('login');
  const press = async (code: string, repeat: string, answer: string) => {
    for (const [field, value] of Object.entries({ code, name: NAME, password: PASSWORD, repeat })) page.input(field).enter(value);
    page.find('Konto anlegen').click();
    await page.until(answer);
  };
  await press(app.setupCode, `${PASSWORD}!`, 'nicht gleich');
  await press('AAAA-AAAA-AAAA-AAAA', PASSWORD, 'Einrichtungscode stimmt nicht');
  page.input('code').enter(app.setupCode);
  const button: Tag = page.find('Konto anlegen');
  button.click();
  expect(button.disabled).toBe(true);
  await page.until(() => page.left.at(-1) === '/');
  browser.token = page.localStorage.getItem('retrievarr-token');
  page.leave();
  expect((await browser.post('/api/session')).json).toMatchObject({ name: NAME });
  app.stop();
});
