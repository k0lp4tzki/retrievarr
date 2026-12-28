/** Switching searches on and off, the emergency stop and everything else that decides whether an app searches. */
import { Database } from 'bun:sqlite';
import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { FakeArr } from '../dev/fake-arr.ts';
import { addMovie } from '../dev/sample.ts';
import { DEFAULT_SETTINGS } from '../src/shared/protocol.ts';
import { PASSWORD } from './app.ts';
import { openProgram } from './program.ts';

describe('on the page', async () => {
  const { app, page, direct, newArr, connect, checked, go, fillIn, clear, close } = await openProgram({ every: 20 });
  afterEach(clear);
  afterAll(close);

  /** The limits also hold for a new connection. Here, another day has begun with every one. */
  const newDay = () => {
    const db = new Database(join(app.dir, 'worker', 'worker.db'));
    db.run('PRAGMA busy_timeout = 3000');
    db.run('DELETE FROM spent');
    db.close();
  };
  /** An app that is switched on, and has started its first search. */
  const searching = async (arr: FakeArr, name = 'Radarr') => {
    newDay();
    const id = await connect(arr, name);
    await checked();
    await direct('search.on', { password: PASSWORD, input: { connection: id, withoutRecycleBin: true } });
    await page.until(() => arr.commands.length > 0);
    return id;
  };
  const sign = () => page.documentElement.querySelector('.state')?.textContent ?? '';
  const shut = () => page.until(() => !page.documentElement.querySelector('dialog'));

  test('nobody switches the searches on without the password, or without knowing about the recycling bin', async () => {
    const arr = newArr();
    await connect(arr, 'Radarr');
    await checked();
    await go('Übersicht');
    const isOn = () => page.find('Suche', page.content).getAttribute('aria-checked') === 'true';
    expect(page.text).toContain('Nur Vorschau');
    expect([sign(), isOn()]).toEqual(['Probelauf', false]);
    page.find('Suche').click();
    // Not before the password.
    expect(isOn()).toBe(false);
    expect(page.dialog.textContent).toContain('höchstens 5 pro Stunde');
    expect(page.dialog.textContent).toContain('Suchen sind fällig');
    expect(page.dialog.textContent).toContain('kein Papierkorb');
    const asked = () => page.asked.filter((command) => command === 'search.on').length;
    page.input('password').enter(PASSWORD);
    page.find('Einschalten').click();
    expect(asked()).toBe(0);
    page.input('withoutRecycleBin').click();
    page.input('password').enter('falsch falsch falsch');
    page.find('Einschalten').click();
    await page.until(() => page.dialog.textContent.includes('Das Passwort stimmt nicht.'));
    page.input('password').enter(PASSWORD);
    page.find('Einschalten').click();
    await shut();
    // The page looks again by itself, but only every ten seconds.
    await page.until(() => (page.happen('visibilitychange'), page.content.querySelector('.until') !== null));
    expect([sign(), isOn()]).toEqual(['Suche ist anNotstopp', true]);
    expect(arr.commands).toHaveLength(1);
    expect(page.text).toContain('Stunde1 / 5');
    expect(page.content.querySelector('.past')?.textContent).toBe('Letzte 14 Tage: 1 Suche, 0 Downloads');
    page.find('Suche').click();
    await page.until('Nur Vorschau');
    expect([sign(), isOn()]).toEqual(['Probelauf', false]);
  });

  test('the emergency stop works from every page, while its end needs the password', async () => {
    await searching(newArr(), 'Filme');
    await go('Einstellungen');
    page.input('perDay').enter('60');
    // Someone else has saved something in the meantime. So this page would look different by now.
    await direct('settings.set', { ...DEFAULT_SETTINGS, perHour: 4 });
    page.find('Notstopp').click();
    await page.until(() => sign().startsWith('Notstopp aktiv'));
    await page.settled();
    // But someone may be typing here, so the page itself stays as it is.
    expect(page.input('perDay').value).toBe('60');
    expect(page.focus).toBe(page.find('Fortsetzen'));
    expect((await direct('overview')).stopped).toBe(true);
    await go('Übersicht');
    expect(page.text).toContain('AngehaltenKeine Suchen');
    page.find('Fortsetzen').click();
    await page.until(() => page.documentElement.querySelector('dialog'));
    expect(page.dialog.textContent).toContain('wieder Suchen aus für „Filme“');
    page.input('password').enter('falsch falsch falsch');
    page.find('Fortsetzen').click();
    await page.until(() => page.dialog.textContent.includes('Das Passwort stimmt nicht.'));
    expect((await direct('overview')).stopped).toBe(true);
    page.input('password').enter(PASSWORD);
    page.find('Fortsetzen').click();
    await shut();
    await page.until(() => sign() === 'Suche ist anNotstopp');
    expect((await direct('overview')).stopped).toBe(false);
    await direct('settings.set', DEFAULT_SETTINGS);
  });

  test('the plan says why something waits, and offers a way to shorten that', async () => {
    const arr = newArr();
    const { movies } = arr.data;
    const missing = movies.filter(({ hasFile, isAvailable }) => !hasFile && isAvailable);
    arr.queue = missing.slice(0, 2).map(({ id }) => ({ movieId: id, downloadId: `d${id}`, status: 'paused' }));
    const id = await searching(arr);
    await go('Als Nächstes');
    const sections = () => page.content.querySelectorAll('section').map((section) => section.textContent);
    while (!sections().some((text) => text.startsWith('Wartet noch'))) {
      const shown = page.content.querySelectorAll('li').length;
      page.find('Weitere anzeigen').click();
      await page.until(() => page.content.querySelectorAll('li').length > shown);
    }
    const loads = sections().find((text) => text.startsWith('Schon in der Warteschlange')) ?? '';
    expect(loads).toContain('in der Warteschlange von Radarr');
    expect(loads.match(/(?<!Schon )in der Warteschlange(?! von)/g)).toHaveLength(2);
    // Nobody is thrown back to the first page while searches go on.
    const shown = page.content.querySelectorAll('li').length;
    page.happen('visibilitychange');
    await page.settled();
    expect(page.content.querySelectorAll('li').length).toBe(shown);
    page.find('Wartezeiten neu beginnen').click();
    expect(page.dialog.textContent).toContain('sieben Tage');
    page.find('Wartezeiten neu beginnen').click();
    await shut();
    // All dates in the longer list are old ones now, so it starts again.
    await page.until(() => page.content.querySelectorAll('li').length < shown);
    expect((await direct('events')).events[0]).toMatchObject({ event: 'waits_reset', detail: 'Radarr' });
    await go('Offen');
    page.input('search').enter(String(missing[0]?.title));
    await page.until('in der Warteschlange');
    const [first] = (await direct('history', { connection: id, page: 1 })).rows;
    page.input('search').enter(first.title.replace(/ \(\d+\)$/, ''));
    await page.until('wieder ab');
  });

  test('the history lists what was searched, on request only what has started a download', async () => {
    const arr = newArr();
    const id = await searching(arr);
    await page.until(async () => (await direct('history', { connection: id, page: 1 })).rows[0]?.outcome === 'done');
    const [{ title }] = (await direct('history', { connection: id, page: 1 })).rows;
    await go('Verlauf');
    expect(page.text).toContain(title);
    expect(page.text).toContain('Kein Download gestartet');
    page.input('grabbed').click();
    await page.until('Bisher hat hier keine Suche sofort einen Download gestartet.');
    expect(page.text).not.toContain(title);
    expect(page.input('grabbed').checked).toBe(true);
    page.input('grabbed').click();
    await page.until(title);
  });

  test('nothing goes on after many files have vanished, until someone confirms that', async () => {
    const arr = newArr();
    for (let i = 0; i < 25; i++) addMovie(arr.data, `Weg ${i}`);
    await connect(arr, 'Radarr');
    await checked();
    await Bun.sleep(60);
    arr.data.movieFiles = arr.data.movieFiles.slice(0, -25);
    for (const movie of arr.data.movies.slice(-25)) movie.hasFile = false;
    await direct('scan.start');
    await page.until(async () => (await direct('overview')).connections[0].search.lost === 25);
    await go('Übersicht');
    expect(page.text).toContain('25 Dateien sind in Radarr kurz nacheinander verschwunden.');
    page.find('Sie sind wirklich weg').click();
    page.input('password').enter(PASSWORD);
    page.find('Ja, neu suchen').click();
    await shut();
    await page.until(() => !page.text.includes('verschwunden'));
    expect((await direct('overview')).connections[0].search.lost).toBe(0);
  });

  test('a new address switches the searches off, and nobody can overlook that', async () => {
    const arr = newArr();
    await searching(arr);
    const other = newArr();
    await go('Verbindungen');
    page.find('Bearbeiten').click();
    page.input('name').enter('Kino');
    page.find('Speichern').click();
    await shut();
    expect(sign()).toStartWith('Suche ist an');
    page.find('Bearbeiten').click();
    fillIn(other);
    page.find('Speichern').click();
    await page.until(() => page.documentElement.querySelector('dialog')?.textContent.includes('Die Suche ist jetzt aus'));
    page.find('Verstanden').click();
    await shut();
    await page.until(() => sign() === 'Probelauf');
    expect(other.commands).toEqual([]);
  });
});
