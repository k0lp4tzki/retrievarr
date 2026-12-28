/** Light, dark, or as the system has it. */
import { expect, test } from 'bun:test';
import { cpSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { signedIn, tempDir, type Browser } from './app.ts';
import { openPage } from './browser.ts';

const read = (name: string) => readFileSync(new URL(`../src/web/public/${name}`, import.meta.url), 'utf8');

/** A page with the script for the colours, and with the program if it is wanted. */
async function open(browser: Browser, kept: string | null, scripts: readonly string[]) {
  const page = openPage(browser, 'app');
  if (kept) page.localStorage.setItem('retrievarr-theme', kept);
  const folder = tempDir();
  cpSync(new URL('../src/web/public', import.meta.url), folder, { recursive: true });
  for (const name of scripts) await import(join(folder, name));
  return { page, theme: () => page.documentElement.getAttribute('data-theme') };
}
const nobody = { token: null, cookie: null } as unknown as Browser;

test('without a choice, the page follows the system', async () => {
  const { page, theme } = await open(nobody, null, ['theme.js']);
  const seen = [theme()];
  for (const on of [true, false]) {
    page.darken(on);
    seen.push(theme());
  }
  expect(seen).toEqual(['light', 'dark', 'light']);
  page.leave();
});

test('a choice counts more than the system, and nonsense counts as none', async () => {
  for (const [kept, expected] of [['light', ['light', 'light']], ['dark', ['dark', 'dark']], ['pink', ['light', 'dark']]] as const) {
    const { page, theme } = await open(nobody, kept, ['theme.js']);
    const before = theme();
    page.darken(true);
    expect([kept, before, theme()]).toEqual([kept, ...expected]);
    page.leave();
  }
});

test('the choice is made beside the menu, and stays', async () => {
  const { app, browser } = await signedIn();
  const { page, theme } = await open(browser, null, ['theme.js', 'app.js']);
  try {
    const pressed = () => page.documentElement.querySelector('.theme')?.children.filter((node) => node.getAttribute('aria-pressed') === 'true').map((node) => node.textContent);
    expect([theme(), pressed()]).toEqual(['light', ['System']]);
    for (const [name, kept, shown] of [['Dunkel', 'dark', 'dark'], ['Hell', 'light', 'light'], ['System', null, 'light']] as const) {
      page.find(name, page.documentElement).click();
      expect([theme(), pressed(), page.localStorage.getItem('retrievarr-theme')]).toEqual([shown, [name], kept]);
    }
    page.darken(true);
    expect(theme()).toBe('dark');
    // Chosen in another tab.
    page.localStorage.setItem('retrievarr-theme', 'light');
    page.happen('storage');
    expect([theme(), pressed()]).toEqual(['light', ['Hell']]);
  } finally {
    page.leave();
    app.stop();
  }
});

test('every page decides about its colours before it is drawn', () => {
  for (const name of ['app.html', 'login.html', 'setup.html']) {
    // Neither a module nor deferred: those only run after the first paint.
    const [head = ''] = read(name).split('</head>');
    expect([name, head.includes('<script src="/theme.js"></script>')]).toEqual([name, true]);
  }
  expect(read('theme.js')).not.toMatch(/^\s*(import|export)\b/m);
});

test('light and dark know the same colours', () => {
  const style = read('style.css');
  const colours = (selector: string) => {
    const [, block = ''] = style.split(`${selector} {\n`);
    return [...(block.split('\n}')[0] ?? '').matchAll(/^ {2}(--[\w-]+): #/gm)].map(([, name]) => name).sort();
  };
  const light = colours(':root');
  expect(light.length).toBeGreaterThan(15);
  expect(colours(":root[data-theme='dark']")).toEqual(light);
  // Asking the system as well would let two answers fight.
  expect(style).not.toContain('prefers-color-scheme');
});
