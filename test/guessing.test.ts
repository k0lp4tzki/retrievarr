/** Huntarr finding 8, and what happens when someone tries out passwords. */
import { describe, expect, spyOn, test } from 'bun:test';
import { Throttle } from '../src/shared/throttle.ts';
import { clientAddress, throttleKey } from '../src/web/net.ts';
import { Browser, NAME, PASSWORD, signedIn } from './app.ts';

describe('guessing', () => {
  test('stops after five attempts per address, even with the right password and forged headers', async () => {
    const { app } = await signedIn();
    const guesser = new Browser(app);
    for (let i = 0; i < 5; i++) {
      const forged = { 'X-Forwarded-For': `10.0.0.${i}`, 'X-Real-IP': `10.0.0.${i}` };
      expect((await guesser.login('falsch falsch falsch', NAME, forged)).status).toBe(403);
    }
    const blocked = await guesser.login(PASSWORD, NAME, { 'X-Forwarded-For': '10.9.9.9' });
    expect(blocked.status).toBe(429);
    expect(blocked.json.error).toBe('too_many_attempts');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(800);
    app.stop();
  });

  test('a flood at the same moment gets no extra attempts', async () => {
    const { app } = await signedIn();
    const guesser = new Browser(app);
    const checks = spyOn(Bun.password, 'verify');
    const replies = await Promise.all(Array.from({ length: 60 }, () => guesser.login('falsch falsch falsch')));
    expect(replies.filter((reply) => reply.status === 403).length).toBeLessThanOrEqual(5);
    expect(replies.filter((reply) => reply.status === 429).length).toBeGreaterThanOrEqual(55);
    // Each check takes 64 MB and a moment, so what is refused must not cost one.
    expect(checks.mock.calls.length).toBeLessThanOrEqual(5);
    checks.mockRestore();
    app.stop();
  });

  test('gets no extra attempts by breaking off before the answer', async () => {
    const { app, browser } = await signedIn();
    const body = JSON.stringify({ name: NAME, password: 'falsch falsch falsch' });
    const request =
      `POST /api/login HTTP/1.1\r\nHost: ${app.host}\r\nOrigin: ${app.origin}\r\n` +
      `Content-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`;
    const failed = async () => (await browser.events()).login_failed ?? 0;
    // On a busy computer, one can be broken off before it has arrived. That was no attempt.
    for (let i = 0; i < 20 && (await failed()) < 5; i++) {
      const before = await failed();
      const socket = await Bun.connect({ hostname: '127.0.0.1', port: app.port, socket: { data() {} } });
      socket.write(request);
      socket.flush();
      await Bun.sleep(20);
      socket.terminate();
      for (let j = 0; j < 50 && (await failed()) === before; j++) await Bun.sleep(20);
    }
    expect(await browser.events()).toMatchObject({ login_failed: 5, login_blocked: 1 });
    expect((await new Browser(app).login(PASSWORD)).status).toBe(429);
    app.stop();
  });

  test('of the old password in a hijacked session stops after five attempts', async () => {
    const { app, browser } = await signedIn();
    const guess = (current: string) => browser.post('/api/password', { current, next: 'ein neuer langer Satz 43' });
    for (let i = 0; i < 5; i++) expect((await guess(`falsch falsch ${i}`)).status).toBe(403);
    expect((await guess(PASSWORD)).status).toBe(429);
    // Not a failed login: whoever tries this is signed in already, and the owner has to be able to see that.
    expect(await browser.events()).toEqual({ setup_done: 1, login_ok: 1, password_failed: 5 });
    app.stop();
  });

  test('cannot fill the memory with made-up addresses', () => {
    const throttle = new Throttle(5, 900_000, 100);
    for (let i = 0; i < 5; i++) throttle.take('attacker', 1);
    for (let i = 0; i < 99; i++) throttle.take(`other ${i}`, 1);
    expect(throttle.take('attacker', 2)).toBeGreaterThan(0);
    for (let i = 0; i < 5000; i++) throttle.take(`more ${i}`, 1);
    expect(throttle.take('attacker', 2)).toBe(0);
  });

  test('counts a whole IPv6 household as one sender', () => {
    expect(throttleKey('2001:db8:1:2:aaaa::1')).toBe(throttleKey('2001:db8:1:2:bbbb:1:2:3'));
    expect(throttleKey('2001:db8:1:2::1')).not.toBe(throttleKey('2001:db8:1:3::1'));
    expect(throttleKey('10.0.0.1')).toBe('10.0.0.1');
    expect(throttleKey('::1')).toBe('0:0:0:0::/64');
  });
});

describe('X-Forwarded-For', () => {
  const header = '6.6.6.6, 203.0.113.9, 10.0.0.2';

  test('is ignored unless the sender is an entered proxy', () => {
    expect(clientAddress('10.0.0.5', header, [])).toBe('10.0.0.5');
    expect(clientAddress('10.0.0.5', header, ['10.0.0.2'])).toBe('10.0.0.5');
    expect(clientAddress('::ffff:10.0.0.5', null, ['10.0.0.5'])).toBe('10.0.0.5');
  });

  test('counts from the right, so that the client cannot choose its own address', () => {
    expect(clientAddress('10.0.0.1', header, ['10.0.0.1', '10.0.0.2'])).toBe('203.0.113.9');
    expect(clientAddress('10.0.0.1', header, ['10.0.0.1'])).toBe('10.0.0.2');
    expect(clientAddress('10.0.0.1', 'nonsense', ['10.0.0.1'])).toBe('10.0.0.1');
    expect(clientAddress('10.0.0.1', null, ['10.0.0.1'])).toBe('10.0.0.1');
  });

  test('from a proxy separates the visitors, but still grants no access', async () => {
    const { app } = await signedIn({ trustedProxies: ['127.0.0.1'] });
    const visitor = new Browser(app);
    for (let i = 0; i < 5; i++) await visitor.login('falsch falsch falsch', NAME, { 'X-Forwarded-For': '203.0.113.1' });
    expect((await visitor.login(PASSWORD, NAME, { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(429);
    expect((await visitor.login(PASSWORD, NAME, { 'X-Forwarded-For': '203.0.113.2' })).status).toBe(200);
    const { status } = await new Browser(app).post('/api/overview', {}, { 'X-Forwarded-For': '127.0.0.1' });
    expect(status).toBe(401);
    app.stop();
  });
});
