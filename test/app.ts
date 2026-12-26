/** Starts the real program for tests: worker, socket, web server and database in a temporary folder. */
import { afterAll } from 'bun:test';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLog } from '../src/shared/log.ts';
import type { OutputOf } from '../src/shared/protocol.ts';
import { startWeb } from '../src/web/server.ts';
import { startWorker } from '../src/worker/main.ts';

export const NAME = 'morgen';
export const PASSWORD = 'ein langer Testsatz 42';

export interface Reply {
  status: number;
  headers: Headers;
  text: string;
  // biome-ignore lint/suspicious/noExplicitAny: answers are inspected freely in tests
  json: any;
}

interface SendOptions {
  body?: unknown;
  headers?: Record<string, string | null>;
}

export interface AppOptions {
  dir?: string;
  publicUrl?: string;
  trustedProxies?: string[];
  /** Milliseconds between two steps of the searches. */
  every?: number;
}

export class App {
  /** Everything that was written to the log or the screen. */
  readonly lines: string[] = [];
  /** Everything that ever went to a browser, including headers. */
  readonly sent: string[] = [];
  readonly dir: string;
  readonly port: number;
  readonly #socketDir = tempDir();
  /** Let go when stopped, because Windows keeps the database locked for as long as someone holds it. */
  #running: { web: ReturnType<typeof startWeb>; worker: ReturnType<typeof startWorker> } | null;

  constructor(readonly options: AppOptions = {}) {
    this.dir = options.dir ?? tempDir();
    const socket = join(this.#socketDir, 'w.sock');
    const write = (line: string) => void this.lines.push(line);
    const worker = startWorker(
      { dataDir: join(this.dir, 'worker'), secretFile: join(this.dir, 'secret', 'master.key'), socket },
      createLog('worker', write),
      options.every,
    );
    const web = startWeb(
      {
        dataDir: join(this.dir, 'web'),
        socket,
        host: '127.0.0.1',
        port: 0,
        publicUrl: options.publicUrl ? new URL(options.publicUrl) : null,
        trustedProxies: options.trustedProxies ?? [],
      },
      createLog('web', write),
      write,
    );
    this.port = web.port;
    this.#running = { web, worker };
  }

  get routes(): ReturnType<typeof startWeb>['routes'] {
    return this.#running?.web.routes ?? [];
  }

  get host(): string {
    return this.options.publicUrl ? new URL(this.options.publicUrl).host : `127.0.0.1:${this.port}`;
  }

  get origin(): string {
    return this.options.publicUrl ?? `http://${this.host}`;
  }

  get setupCode(): string {
    const codes = this.lines.join('\n').match(/setup code: {2}([0-9A-Z-]{19})/g) ?? [];
    return codes.at(-1)?.slice(-19) ?? '';
  }

  /** Stops the program and keeps the data, as after a restart of the server. */
  stop(): void {
    this.#running?.web.stop();
    this.#running?.worker.stop();
    this.#running = null;
  }

  stopWorker(): void {
    this.#running?.worker.stop();
  }
}

const folders: string[] = [];

/** A new empty folder. It disappears after the last test of the file. */
export function tempDir(): string {
  const folder = mkdtempSync(join(tmpdir(), 'rtv-'));
  folders.push(folder);
  return folder;
}

function removeFolder(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch {
    // On Windows, a closed database can stay locked until this process ends. A later run removes it.
  }
}

afterAll(() => {
  Bun.gc(true);
  folders.splice(0).forEach(removeFolder);
  const old = readdirSync(tmpdir()).filter((name) => name.startsWith('rtv-')).map((name) => join(tmpdir(), name));
  const hourAgo = Date.now() - 3_600_000;
  old.filter((folder) => (statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? hourAgo) < hourAgo).forEach(removeFolder);
});

/** Everything below a folder as one text, to look for things that must not be there. */
export function contentOf(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return contentOf(path);
      return entry.isFile() ? readFileSync(path, 'latin1') : '';
    })
    .join('\n');
}

/** A secret and every common way to disguise it. */
export function disguises(secret: string): string[] {
  const bytes = Buffer.from(secret);
  return [
    secret,
    secret.toUpperCase(),
    [...secret].reverse().join(''),
    bytes.toString('hex'),
    bytes.toString('base64').replace(/=+$/, ''),
    bytes.toString('base64url'),
    Buffer.from(secret, 'utf16le').toString('latin1'),
    secret.slice(0, 12),
    secret.slice(-12),
  ];
}

/** What a browser needs to know about a running program. */
export type Site = Pick<App, 'host' | 'origin' | 'port' | 'sent' | 'setupCode'>;

export class Browser {
  cookie: string | null = null;
  token: string | null = null;

  constructor(readonly app: Site) {}

  async send(method: string, path: string, { body, headers = {} }: SendOptions = {}): Promise<Reply> {
    const all: Record<string, string | null> = {
      Host: this.app.host,
      ...(method === 'GET' ? {} : { Origin: this.app.origin, 'Content-Type': 'application/json' }),
      ...(this.cookie ? { Cookie: this.cookie } : {}),
      ...(this.token ? { 'X-Retrievarr-Token': this.token } : {}),
      ...headers,
    };
    const response = await fetch(`http://127.0.0.1:${this.app.port}${path}`, {
      method,
      headers: Object.fromEntries(Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== null)),
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      redirect: 'manual',
    });
    const text = await response.text();
    this.app.sent.push(`${response.status}\n${JSON.stringify([...response.headers])}\n${text}`);
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Pages and scripts are not JSON.
    }
    return { status: response.status, headers: response.headers, text, json };
  }

  post(path: string, body: unknown = {}, headers: Record<string, string | null> = {}): Promise<Reply> {
    return this.send('POST', path, { body, headers });
  }

  setup(changes: Record<string, unknown> = {}): Promise<Reply> {
    return this.post('/api/setup', { code: this.app.setupCode, name: NAME, password: PASSWORD, ...changes });
  }

  async login(password = PASSWORD, name = NAME, headers: Record<string, string> = {}): Promise<Reply> {
    return this.#keep(await this.post('/api/login', { name, password }, headers));
  }

  /** A command that needs the password once more. */
  confirmed(command: string, input: unknown, password = PASSWORD): Promise<Reply> {
    return this.post(`/api/${command}`, { password, input });
  }

  async changePassword(current: string, next: string, headers: Record<string, string> = {}): Promise<Reply> {
    return this.#keep(await this.post('/api/password', { current, next }, headers));
  }

  /** Both halves of a new session. */
  #keep(reply: Reply): Reply {
    if (reply.status === 200) {
      this.token = reply.json.token;
      this.cookie = reply.headers.get('set-cookie')?.split(';', 1)[0] ?? null;
    }
    return reply;
  }

  /** How often each kind of event is in the list. */
  async events(): Promise<Record<string, number>> {
    const { events } = (await this.post('/api/events')).json;
    const counts: Record<string, number> = {};
    for (const { event } of events) counts[event] = (counts[event] ?? 0) + 1;
    return counts;
  }

  /** Waits until every connection has been read or has failed. */
  async settled(): Promise<OutputOf<'overview'>['connections']> {
    for (let i = 0; i < 400; i++) {
      const { json } = await this.post('/api/overview');
      const busy = json.connections.some((c: { scan: { state: string } }) => /waiting|running/.test(c.scan.state));
      if (!busy) return json.connections;
      await Bun.sleep(25);
    }
    throw new Error('the check did not finish');
  }
}

/** A started program with an account and a signed-in browser. */
export async function signedIn(options: AppOptions = {}): Promise<{ app: App; browser: Browser }> {
  const app = new App(options);
  const browser = new Browser(app);
  await browser.setup();
  await browser.login();
  return { app, browser };
}

/**
 * Sends the bytes as they are. A normal client would tidy up paths such as /login/../api. The second
 * part of a request follows once `meanwhile` is done.
 */
export function raw(port: number, request: string, meanwhile?: () => Promise<string>): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    let text = '';
    const done = () => resolve({ status: Number(/^HTTP\/1\.1 (\d{3})/.exec(text)?.[1] ?? 0), text });
    Bun.connect({
      hostname: '127.0.0.1',
      port,
      socket: {
        open: (socket) => {
          socket.write(request);
          meanwhile?.().then((rest) => socket.write(rest), reject);
        },
        data: (_, data) => void (text += data.toString()),
        close: done,
        error: done,
      },
    }).catch(reject);
  });
}
