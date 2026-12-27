/**
 * Takes commands from the web process through a socket file. There is no network port. Input and
 * output are checked against the command list, so nothing outside the list can get in or out.
 */
import { SQLiteError } from 'bun:sqlite';
import { chmodSync, existsSync, lstatSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { privateDir, requireFolderOf, StartError, system } from '../shared/guard.ts';
import type { Log } from '../shared/log.ts';
import { COMMANDS, FOR_EVERY_VERSION, OTHER_VERSION, Refused, VERSION, VERSION_HEADER, type Command, type Refusal } from '../shared/protocol.ts';
import { Invalid, oneOf, strict } from '../shared/schema.ts';
import type { Handlers } from './handlers.ts';

const envelope = strict({ command: oneOf(Object.keys(COMMANDS) as Command[]), input: (value: unknown) => value });

/** `leave` ends the worker, because nobody could stop its searches any more. */
export function serveCommands(socket: string, handlers: Handlers, log: Log, every = 60_000, leave: () => void = () => process.exit(1)): { stop(): void } {
  const refusal = (code: Refusal) => Response.json({ refused: code }, { status: 409 });
  const listen = () => {
    const server = Bun.serve({
      unix: socket,
      maxRequestBodySize: 16_384,
      development: false,
      fetch: async (request) => {
        if (request.method !== 'POST') return new Response(null, { status: 405 });
        try {
          const isSame = request.headers.get(VERSION_HEADER) === VERSION;
          return Response.json(await execute(handlers, await request.json(), isSame));
        } catch (error) {
          if (error instanceof OtherVersion) return new Response(null, { status: OTHER_VERSION });
          if (error instanceof Refused) return refusal(error.code);
          if (error instanceof Invalid) return Response.json({ invalid: error.at }, { status: 400 });
          log('command_crashed', { error: String(error) });
          // A full disk, or another program that has locked the data. The one who asks can do something about that.
          return error instanceof SQLiteError ? refusal('not_stored') : new Response(null, { status: 500 });
        }
      },
      error: () => new Response(null, { status: 500 }),
    });
    if (process.platform !== 'win32') chmodSync(socket, 0o660);
    return server;
  };

  requireFolderOf(dirname(socket));
  clearOldSocket(socket);
  let server = listen();
  let own = system.identity(socket);
  // Whoever tidies up the folder for temporary files can take this one away as well. Then the searches would
  // go on, but no page and no emergency stop could reach them any more.
  const timer = setInterval(() => {
    const folder = dirname(socket);
    try {
      if (!existsSync(folder)) privateDir(folder);
      requireFolderOf(folder);
      if (existsSync(socket)) {
        const found = system.identity(socket);
        if (own === null || found === null || found === own) return;
        // A second worker. The emergency stop now reaches only that one. This one is not stopped in the usual
        // way, because Bun would then delete the file, which is the way to the other one.
        clearInterval(timer);
        log('socket_taken');
        leave();
        return;
      }
      void server.stop(true);
      server = listen();
      own = system.identity(socket);
      log('socket_renewed');
    } catch (error) {
      log('socket_lost', { error: String(error) });
    }
  }, every);
  return {
    stop() {
      clearInterval(timer);
      void server.stop(true);
    },
  };
}

class OtherVersion extends Error {}

export async function execute(handlers: Handlers, message: unknown, isSameVersion: boolean): Promise<unknown> {
  const { command, input } = envelope(message, 'message');
  if (!isSameVersion && command !== FOR_EVERY_VERSION) throw new OtherVersion();
  const { input: checkInput, output: checkOutput } = COMMANDS[command];
  const handle = handlers[command] as (input: unknown) => unknown;
  const answer = await handle(checkInput(input, 'input'));
  try {
    return checkOutput(answer, command);
  } catch (error) {
    // A mistake in here and not in the request. For the log, the name of the field is enough.
    throw new Error(`unfit answer, ${String(error)}`);
  }
}

/** Whether a socket is left over from a crash. Bun has different names for that: the first one on Linux, the others on Windows. */
export const nobodyListens = (error: unknown): boolean => /\b(ECONNREFUSED|ConnectionRefused|FailedToOpenSocket)\b/.test(`${(error as { code?: unknown } | null)?.code} ${error}`);

/**
 * Two workers with one socket would both search, and the emergency stop would reach only the later one. So
 * whoever finds that someone still answers there does not even start.
 */
export async function requireFreeSocket(path: string, patience = 3000): Promise<void> {
  if (!existsSync(path)) return;
  try {
    await fetch('http://worker/', { unix: path, signal: AbortSignal.timeout(patience) });
  } catch (error) {
    // Any other error means that someone took the call.
    if (nobodyListens(error)) return;
  }
  throw new StartError(`Another worker is running already, with the same socket ${path}. End that one first. Two installations need two sockets.`);
}

/** A socket left over from a crash is removed. Anything else at that path is not touched. */
function clearOldSocket(path: string): void {
  if (!existsSync(path)) return;
  if (!lstatSync(path).isSocket()) throw new StartError(`${path} already exists and is not a socket.`);
  rmSync(path);
}
