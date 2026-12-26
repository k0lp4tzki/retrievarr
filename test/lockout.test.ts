/** Limits against guessing must not become a way to keep the owner out. */
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { Throttle } from '../src/shared/throttle.ts';
import { Auth } from '../src/web/auth.ts';
import { WebStore } from '../src/web/store.ts';
import { App, Browser, NAME, PASSWORD, signedIn, tempDir } from './app.ts';

describe('a limit', () => {
  test('for all strangers together does not lock out who signed in from there before', async () => {
    const { app } = await signedIn({ trustedProxies: ['127.0.0.1'] });
    const from = (address: string) => ({ 'X-Forwarded-For': address });
    const owner = new Browser(app);
    const wrong = 'falsch falsch falsch';
    expect((await owner.login(PASSWORD, NAME, from('2001:db8::50'))).status).toBe(200);

    const strangers = Array.from({ length: 6 }, (_, i) => `203.0.113.${i}`);
    for (const stranger of strangers) {
      const replies = await Promise.all(Array.from({ length: 5 }, () => new Browser(app).login(wrong, NAME, from(stranger))));
      expect(replies.map((reply) => reply.status)).toEqual([403, 403, 403, 403, 403]);
    }
    expect((await new Browser(app).login(PASSWORD, NAME, from('203.0.113.200'))).status).toBe(429);
    // Neither does it help to sit in the same household: that is one and the same sender for strangers only.
    for (let i = 0; i < 6; i++) await new Browser(app).login(wrong, NAME, from('2001:db8::66'));

    const next = 'ein neuer langer Satz 43';
    expect((await owner.changePassword(PASSWORD, next, from('203.0.113.0'))).status).toBe(200);
    expect((await new Browser(app).login(next, NAME, from('2001:db8::50'))).status).toBe(200);
    // Known addresses are limited, too, and the login of the owner gave the strangers no new attempts.
    for (let i = 0; i < 5; i++) await new Browser(app).login(wrong, NAME, from('2001:db8::50'));
    expect((await new Browser(app).login(next, NAME, from('2001:db8::50'))).status).toBe(429);
    expect((await new Browser(app).login(next, NAME, from('203.0.113.201'))).status).toBe(429);
    // One entry for each lock, although several attempts arrived at the same moment.
    expect(await owner.events()).toMatchObject({ login_failed: 35, login_blocked: 7, strangers_blocked: 1 });
    app.stop();
    // Checking a password is slow on purpose, and this takes about fifty of them.
  }, 120_000);

  test('for setup codes never holds up the right one', async () => {
    const app = new App();
    const browser = new Browser(app);
    const wrong = () => browser.setup({ code: 'AAAA-AAAA-AAAA-AAAA' });
    for (let i = 0; i < 5; i++) expect((await wrong()).status).toBe(403);
    for (let i = 0; i < 30; i++) expect((await wrong()).status).toBe(429);
    expect((await browser.setup()).status).toBe(200);
    await browser.login();
    expect(await browser.events()).toEqual({ setup_failed: 5, setup_done: 1, login_ok: 1 });
    app.stop();
  });

  describe('counts only what was checked', () => {
    let now = Date.now();
    async function account(address: string) {
      const store = new WebStore(tempDir());
      const auth = new Auth(store, () => now);
      await auth.setup({ code: auth.newSetupCode(), name: NAME, password: PASSWORD }, address);
      const login = (from: string, password = PASSWORD) => auth.login({ name: NAME, password }, from);
      /** Counts like a wrong password, but takes no time. */
      const wrong = (from: string) => auth.setup({ code: 'x', name: NAME, password: PASSWORD }, from);
      return { store, login, wrong };
    }

    test('so thousands of refused attempts from elsewhere do not wipe out a lock', async () => {
      const { store, login, wrong } = await account('2001:db8::50');
      for (let i = 0; i < 5; i++) expect(await wrong('2001:db8::50')).toEqual({ failed: 'wrong' });
      for (let i = 0; i < 11_000; i++) await wrong(`2001:db8:${(i >> 8).toString(16)}:${(i & 255).toString(16)}::1`);
      expect(await login('2001:db8::50')).toMatchObject({ failed: 'wait' });
      store.close();
    });

    test('so waiting as told is enough, however often someone tried in between', async () => {
      const { store, login, wrong } = await account('10.0.0.1');
      for (let i = 0; i < 30; i++) await wrong(`203.0.113.${i}`);
      now += 13 * 60_000;
      for (let i = 0; i < 10; i++) expect(await login('10.0.0.2')).toEqual({ failed: 'wait', seconds: 120 });
      now += 120_000;
      expect(await login('10.0.0.2')).toHaveProperty('token');
      store.close();
    });

    test('so a crowd at the door does not use up the attempts of the owner', async () => {
      const { store, login } = await account('10.0.0.1');
      const crowd = Array.from({ length: 8 }, (_, i) => login(`203.0.113.${i}`, 'falsch falsch falsch'));
      for (let i = 0; i < 10; i++) expect(await login('10.0.0.1')).toEqual({ failed: 'busy' });
      await Promise.all(crowd);
      expect(await login('10.0.0.1')).toHaveProperty('token');
      store.close();
    });
  });

  test('lasts minutes, even if the clock was wrong and is set right', () => {
    const throttle = new Throttle(5, 900_000);
    const [wrong, right] = [2_000_000_000_000, 1_900_000_000_000];
    for (let i = 0; i < 5; i++) expect(throttle.take('someone', wrong)).toBe(0);
    // A small correction gives no new attempts.
    expect(throttle.take('someone', wrong - 60_000)).toBeGreaterThan(900);
    expect(throttle.take('someone', right)).toBe(0);
  });

  test('does not hold up the login after a reset, however often the old password was tried', async () => {
    const { app } = await signedIn({ trustedProxies: ['127.0.0.1'] });
    for (const address of ['203.0.113.9', '2001:db8::50']) {
      const from = { 'X-Forwarded-For': address };
      const owner = new Browser(app);
      // Twice, because the second time the address is known already.
      for (const round of [1, 2]) {
        const password = `der ${round}. neue Testsatz 42`;
        for (let i = 0; i < 5; i++) await owner.login('vergessen vergessen', NAME, from);
        expect((await owner.login(PASSWORD, NAME, from)).status).toBe(429);
        const store = new WebStore(join(app.dir, 'web'));
        const code = new Auth(store).newSetupCode(true);
        store.close();
        expect((await owner.post('/api/setup', { code, name: NAME, password }, from)).status).toBe(200);
        expect((await owner.login(password, NAME, from)).status).toBe(200);
      }
    }
    app.stop();
  });

  test('knows an address by a login or the setup only, and not forever', () => {
    const store = new WebStore(tempDir());
    store.addEvent('login_ok', '10.0.0.1', null, 1000);
    store.addEvent('login_failed', '10.0.0.2', null, 1000);
    store.addEvent('setup_done', '10.0.0.3', null, 1000);
    expect(store.signedInFrom('10.0.0.1', 999)).toBe(true);
    expect(store.signedInFrom('10.0.0.1', 1000)).toBe(false);
    expect(store.signedInFrom('10.0.0.2', 999)).toBe(false);
    expect(store.signedInFrom('10.0.0.3', 999)).toBe(true);
    expect(store.signedInFrom('10.0.0.3', 1000)).toBe(false);
    expect(store.signedInFrom('10.0.0.11', 999)).toBe(false);
    // Someone else may have known the old password, so a reset forgets the addresses.
    store.resetAccount('x');
    expect(store.signedInFrom('10.0.0.1', 999)).toBe(false);
    store.addEvent('setup_done', '10.0.0.4', null, 1000);
    expect(store.signedInFrom('10.0.0.4', 999)).toBe(true);
    expect(store.signedInFrom('10.0.0.3', 999)).toBe(false);
    store.close();
  });
});
