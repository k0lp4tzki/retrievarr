/**
 * The page for the browser. One table lists every address together with who may call it. Whatever is
 * not in the table, or not marked as open, needs a login. There is no other place that decides this.
 */
import { SQLiteError } from 'bun:sqlite';
import { readFileSync } from 'node:fs';
import type { WebConfig } from '../shared/config.ts';
import type { Log } from '../shared/log.ts';
import { COMMANDS, Refused, VERSION, type Command } from '../shared/protocol.ts';
import { bool, Invalid, matching, optional, pick, strict, text, type Check } from '../shared/schema.ts';
import { Auth, MIN_PASSWORD, SESSION_LIFETIME, type Failure, type Opened } from './auth.ts';
import { clientAddress, cookiesNamed, isKnownHost, isOwnPage, reachableAt } from './net.ts';
import { WebStore, type EventName, type Session } from './store.ts';
import { OtherWorkerVersion, WorkerClient, WorkerGone } from './worker-client.ts';

/**
 * open:  everyone
 * setup: everyone who knows the setup code, and only until the account exists
 * page:  needs the cookie. Contains no data, only the program for the browser
 * api:   needs the cookie and the token
 */
export type Access = 'open' | 'setup' | 'page' | 'api';

interface Call {
  readonly address: string;
  readonly session: Session | null;
  readonly input: unknown;
}

export interface Route {
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly access: Access;
  /** Every POST has one. Fields that are not listed are refused. */
  readonly input?: Check<unknown>;
  readonly run: (call: Call) => Response | Promise<Response>;
}

const MAX_BODY = 16_384;

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "connect-src 'self'",
    // Forms are sent by script only. If the script fails, no password ends up in the address bar.
    "form-action 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    // The browser itself refuses to turn text into markup.
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'Cache-Control': 'no-store',
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

const problem = (status: number, error: string, extra: Record<string, unknown> = {}): Response =>
  Response.json({ error, ...extra }, { status });

/** Someone typed the name of the server, or a proxy changed the name. Says what helps, but not which address is set. */
const unknownHost = (): Response =>
  new Response(
    [
      'Unter diesem Namen antwortet Retrievarr nicht.',
      '',
      'Ohne RETRIEVARR_PUBLIC_URL geht nur die IP-Adresse des Servers, mit RETRIEVARR_PUBLIC_URL nur genau die dort eingetragene Adresse.',
      'Steht ein Reverse Proxy davor, muss er den Header "Host" unverändert weitergeben.',
      '',
      '---',
      '',
      'Retrievarr does not answer to this name.',
      '',
      'Without RETRIEVARR_PUBLIC_URL, only the IP address of the server works. With RETRIEVARR_PUBLIC_URL, only exactly the address set there.',
      'A reverse proxy in front of it has to pass on the "Host" header unchanged.',
      '',
    ].join('\n'),
    { status: 421, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );

function failure({ failed, ...rest }: Failure): Response {
  if (failed === 'wrong') return problem(403, 'wrong_credentials');
  if (failed === 'busy') return problem(503, 'busy');
  const response = problem(429, 'too_many_attempts', rest);
  if ('seconds' in rest) response.headers.set('Retry-After', String(rest.seconds));
  return response;
}

const accountName = matching(/^[^\p{C}]{1,40}$/u);
const newPassword = text(200, MIN_PASSWORD);
const setupInput = strict({ code: text(60, 1), name: accountName, password: newPassword });
const loginInput = strict({ name: text(200), password: text(200) });
const passwordInput = strict({ current: text(200), next: newPassword });
const noInput = strict({});

/** Commands that change something appear in the event list. */
const CHANGES: Partial<Record<Command, EventName>> = {
  'connections.create': 'connection_created',
  'connections.update': 'connection_changed',
  'connections.delete': 'connection_deleted',
  'search.on': 'search_on',
  'search.off': 'search_off',
  'search.stop': 'search_stopped',
  'search.resume': 'search_resumed',
  'waits.reset': 'waits_reset',
  'files.accept': 'files_accepted',
  'settings.set': 'settings_changed',
};

/** Each of them ends something that holds the searches back. A stolen login alone is not enough for that. Stopping is always free. */
const CONFIRMED: ReadonlySet<Command> = new Set(['search.on', 'search.resume', 'files.accept']);
const withPassword = (input: Check<unknown>) => strict({ password: text(200), input });

const effectOf = pick({ changed: optional(bool), switchedOff: optional(bool) });

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' } as const;

/** Read once at the start. A request can only name a fixed address, never a file. */
function loadPages() {
  const load = (name: string) => {
    const body = readFileSync(new URL(`./public/${name}`, import.meta.url), 'utf8');
    const type = TYPES[name.split('.').pop() as keyof typeof TYPES];
    return (status = 200) => new Response(body, { status, headers: { 'Content-Type': `${type}; charset=utf-8` } });
  };
  return {
    setup: load('setup.html'),
    login: load('login.html'),
    app: load('app.html'),
    appScript: load('app.js'),
    wordsScript: load('words.js'),
    chartsScript: load('charts.js'),
    loginScript: load('login.js'),
    sharedScript: load('shared.js'),
    themeScript: load('theme.js'),
    style: load('style.css'),
    logo: load('logo.svg'),
  };
}

interface Parts {
  readonly auth: Auth;
  readonly store: WebStore;
  readonly worker: WorkerClient;
  readonly config: Pick<WebConfig, 'publicUrl' | 'trustedProxies'>;
  readonly log: Log;
}

export function createWeb({ auth, store, worker, config, log }: Parts) {
  const pages = loadPages();
  const secure = config.publicUrl?.protocol === 'https:';
  // The prefix makes browsers accept this cookie over HTTPS and from this host only.
  const cookieName = secure ? '__Host-retrievarr' : 'retrievarr';
  const cookie = (value: string, seconds: number): string =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`;

  const entrance = (status = 200) => (auth.needsSetup() ? pages.setup(status) : pages.login(status));

  const signedIn = (result: Failure | Opened): Response => {
    if ('failed' in result) return failure(result);
    const response = Response.json({ token: result.token });
    response.headers.set('Set-Cookie', cookie(result.cookie, SESSION_LIFETIME / 1000));
    return response;
  };

  const signedOut = (): Response => {
    const response = Response.json({});
    response.headers.set('Set-Cookie', cookie('', 0));
    return response;
  };

  const routes: Route[] = [
    { method: 'GET', path: '/health', access: 'open', run: () => new Response('ok') },
    { method: 'GET', path: '/login', access: 'open', run: () => entrance() },
    { method: 'GET', path: '/login.js', access: 'open', run: () => pages.loginScript() },
    { method: 'GET', path: '/shared.js', access: 'open', run: () => pages.sharedScript() },
    { method: 'GET', path: '/theme.js', access: 'open', run: () => pages.themeScript() },
    { method: 'GET', path: '/style.css', access: 'open', run: () => pages.style() },
    { method: 'GET', path: '/logo.svg', access: 'open', run: () => pages.logo() },
    { method: 'GET', path: '/', access: 'page', run: () => pages.app() },
    { method: 'GET', path: '/app.js', access: 'page', run: () => pages.appScript() },
    { method: 'GET', path: '/words.js', access: 'page', run: () => pages.wordsScript() },
    { method: 'GET', path: '/charts.js', access: 'page', run: () => pages.chartsScript() },
    {
      method: 'POST',
      path: '/api/login',
      access: 'open',
      input: loginInput,
      run: async ({ input, address }) => signedIn(await auth.login(loginInput(input, 'input'), address)),
    },
    {
      method: 'POST',
      path: '/api/setup',
      access: 'setup',
      input: setupInput,
      run: async ({ input, address }) => {
        const failed = await auth.setup(setupInput(input, 'input'), address);
        return failed ? failure(failed) : Response.json({});
      },
    },
    {
      method: 'POST',
      path: '/api/session',
      access: 'api',
      input: noInput,
      run: () => Response.json({ name: store.account()?.name ?? '', version: VERSION }),
    },
    {
      method: 'POST',
      path: '/api/logout',
      access: 'api',
      input: noInput,
      run: ({ session, address }) => {
        if (session) auth.logout(session, address);
        return signedOut();
      },
    },
    {
      method: 'POST',
      path: '/api/logout-all',
      access: 'api',
      input: noInput,
      run: ({ address }) => {
        auth.logoutAll(address);
        return signedOut();
      },
    },
    {
      method: 'POST',
      path: '/api/password',
      access: 'api',
      input: passwordInput,
      run: async ({ session, input, address }) => {
        if (!session) throw new HttpError(401, 'login_required');
        return signedIn(await auth.changePassword(session, passwordInput(input, 'input'), address));
      },
    },
    {
      method: 'POST',
      path: '/api/events',
      access: 'api',
      input: noInput,
      run: () => Response.json({ events: store.events(50) }),
    },
    ...(Object.keys(COMMANDS) as Command[]).map(
      (command): Route => ({
        method: 'POST',
        path: `/api/${command}`,
        access: 'api',
        input: CONFIRMED.has(command) ? withPassword(COMMANDS[command].input) : COMMANDS[command].input,
        run: async ({ input: given, session, address }) => {
          let input = given;
          if (CONFIRMED.has(command)) {
            if (!session) throw new HttpError(401, 'login_required');
            const checked = withPassword(COMMANDS[command].input)(given, 'input');
            const failed = await auth.confirm(session, checked.password, address);
            if (failed) return failure(failed);
            input = checked.input;
          }
          let output: unknown;
          try {
            output = await worker.run(command, input as never);
          } catch (error) {
            // Someone may be using this to look around in the network. What was typed is not noted, because
            // a key could have ended up in the wrong field.
            if (error instanceof Refused && error.code === 'no_contact') store.addEvent('contact_failed', address);
            throw error;
          }
          const event = CHANGES[command];
          const { changed = true, switchedOff } = effectOf(output, 'answer');
          if (event && changed) store.addEvent(event, address, nameIn(input) ?? nameIn(output));
          if (switchedOff) store.addEvent('search_off', address, nameIn(input));
          return Response.json(output);
        },
      }),
    ),
  ];

  const table = new Map(routes.map((route) => [`${route.method} ${route.path}`, route]));

  async function answer(request: Request, socketAddress: string): Promise<Response> {
    const { headers, method } = request;
    // Contains the Host header, which can be anything. That is no reason for an error in the log.
    const pathname = URL.parse(request.url)?.pathname;
    if (pathname === undefined) return problem(400, 'invalid_request');
    const route = table.get(`${method} ${pathname}`);
    if (pathname !== '/health' && !isKnownHost(headers.get('host'), config.publicUrl)) return unknownHost();

    const open = route?.access === 'open' || (route?.access === 'setup' && auth.needsSetup());
    const validSession = (): Session | null => {
      const cookieIsEnough = !route || route.access === 'page';
      return auth.sessionFor(cookiesNamed(cookieName, headers.get('cookie')), headers.get('x-retrievarr-token'), cookieIsEnough);
    };
    if (!open && !validSession()) {
      return method === 'GET' && pathname === '/' ? entrance(401) : problem(401, 'login_required');
    }
    if (!route || (route.access === 'setup' && !open)) return problem(404, 'not_found');
    if (method !== 'GET' && !isOwnPage(headers, config.publicUrl)) return problem(403, 'wrong_origin');

    const input = route.input?.(await readJson(request), 'input');
    // Asked again, because someone may have signed out everywhere while a slow request was still arriving.
    const session = validSession();
    if (!open && !session) return problem(401, 'login_required');
    const address = clientAddress(socketAddress, headers.get('x-forwarded-for'), config.trustedProxies);
    return route.run({ address, session, input });
  }

  async function handle(request: Request, socketAddress: string): Promise<Response> {
    let response: Response;
    try {
      response = await answer(request, socketAddress);
    } catch (error) {
      response = explain(error, log);
    }
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
    return response;
  }

  return { routes: routes as readonly Route[], handle };
}

function explain(error: unknown, log: Log): Response {
  if (error instanceof HttpError) return problem(error.status, error.code);
  if (error instanceof Invalid) return problem(400, 'invalid_input', { field: error.at.replace(/^input\.?/, '') });
  if (error instanceof Refused) return problem(409, error.code);
  if (error instanceof WorkerGone) return problem(503, 'worker_gone');
  if (error instanceof OtherWorkerVersion) return problem(503, 'other_version');
  log('request_crashed', { error: String(error) });
  // A full disk, or another program that has locked the data. The one who asks can do something about that.
  return error instanceof SQLiteError ? problem(409, 'not_stored') : problem(500, 'internal');
}

async function readJson(request: Request): Promise<unknown> {
  // Also keeps out HTML forms and file uploads of other websites, which cannot send this type.
  if (!/^application\/json(; ?charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')) {
    throw new HttpError(415, 'json_only');
  }
  // Whoever breaks off requests must not be able to fill the log with that.
  const raw = await request.text().catch(() => {
    throw new HttpError(400, 'invalid_request');
  });
  if (raw.length > MAX_BODY) throw new HttpError(413, 'too_large');
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
}

function nameIn(value: unknown): string | null {
  const name = (value as { name?: unknown } | null)?.name;
  return typeof name === 'string' ? name : null;
}

export function startWeb(config: WebConfig, log: Log, print: (line: string) => void = console.log) {
  const store = new WebStore(config.dataDir, log);
  const auth = new Auth(store);
  const web = createWeb({ auth, store, worker: new WorkerClient(config.socket, log, config.workerUser), config, log });
  const server = Bun.serve({
    hostname: config.host,
    port: config.port,
    maxRequestBodySize: MAX_BODY,
    idleTimeout: 30,
    development: false,
    // Otherwise a second start would share the port without a word, and the page of the demo could be the real one.
    reusePort: false,
    fetch: (request, self) => web.handle(request, self.requestIP(request)?.address ?? 'unknown'),
    error: () => new Response(null, { status: 500 }),
  });
  const port = server.port ?? config.port;
  log('started', { host: config.host, port });
  if (auth.needsSetup()) {
    log('setup_needed', { page: config.publicUrl?.origin ?? reachableAt(config.host, port) });
    // The one deliberate secret in the log: whoever can read it controls the server anyway.
    print(`\n  Einrichtungscode / setup code:  ${auth.newSetupCode()}\n`);
  }
  return {
    port,
    routes: web.routes,
    stop() {
      void server.stop(true);
      store.close();
    },
  };
}
