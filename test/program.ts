/** The real scripts of the page, run against the real server, by someone who is signed in. */
import { startFakeArr, type FakeArr } from '../dev/fake-arr.ts';
import { demoData } from '../dev/sample.ts';
import { signedIn, type AppOptions } from './app.ts';
import { openPage } from './browser.ts';

/** A script runs only once in each test file. */
export const run = (script: string) => import(new URL(`../src/web/public/${script}.js`, import.meta.url).href);

export async function openProgram(options: AppOptions = {}) {
  const { app, browser } = await signedIn(options);
  // The page takes over the token, as after a real login.
  const login = { token: browser.token };
  const page = openPage(browser, 'app');
  browser.token = null;
  await run('app');
  const arrs: FakeArr[] = [];

  /** A command past the page, as from another device. */
  // biome-ignore lint/suspicious/noExplicitAny: answers are inspected freely in tests
  const direct = async (command: string, input: object = {}): Promise<any> =>
    (await browser.post(`/api/${command}`, input, { 'X-Retrievarr-Token': login.token })).json;

  return {
    app,
    page,
    login,
    direct,
    newArr: (): FakeArr => {
      const arr = startFakeArr('radarr', { data: demoData() });
      arrs.push(arr);
      return arr;
    },
    connect: async (arr: FakeArr, name: string): Promise<string> =>
      (await direct('connections.create', { name, kind: 'radarr', url: arr.url, key: arr.key })).id,
    checked: () =>
      page.until(async () => (await direct('overview')).connections.every((c: { scan: { state: string } }) => c.scan.state === 'done')),
    /** By a click on an entry of the menu. */
    go: async (name: string): Promise<void> => {
      page.find(name, page.documentElement).click();
      // The browser reports a new address a moment later.
      await Bun.sleep(5);
      await page.until(() => !page.content.attributes.has('aria-busy') && page.content.querySelector('h1')?.textContent === name);
    },
    fillIn: (arr: FakeArr): void => {
      page.input('url').enter(arr.url);
      page.input('key').enter(arr.key);
    },
    /** For the next test. */
    clear: async (): Promise<void> => {
      const { connections = [] } = await direct('connections.list');
      for (const { id } of connections) await direct('connections.delete', { id });
      // A window that a failed test has left open would hide everything else.
      page.documentElement.querySelectorAll('dialog').forEach((dialog) => dialog.close());
      for (const arr of arrs.splice(0)) arr.stop();
    },
    close: (): void => {
      page.leave();
      app.stop();
    },
  };
}
