/**
 * Takes commands from the web process through a socket file. There is no network port. Input and
 * output are checked against the command list, so nothing outside the list can get in or out.
 */
import { SQLiteError } from 'bun:sqlite';
import { chmodSync, existsSync, lstatSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { privateDir, requireOwnFolder, StartError } from '../shared/guard.ts';
import type { Log } from '../shared/log.ts';
import { COMMANDS, Refused, type Command, type Refusal } from '../shared/protocol.ts';
import { Invalid, oneOf, strict } from '../shared/schema.ts';
import type { Handlers } from './handlers.ts';

const envelope = strict({ command: oneOf(Object.keys(COMMANDS) as Command[]), input: (value: unknown) => value });

export function serveCommands(socket: string, handlers: Handlers, log: Log, every = 60_000): { stop(): void } {
  const refusal = (code: Refusal) => Response.json({ refused: code }, { status: 409 });
  const listen = () => {
    const server = Bun.serve({
      unix: socket,
      maxRequestBodySize: 16_384,
      development: false,
      fetch: async (request) => {
        if (request.method !== 'POST') return new Response(null, { status: 405 });
        try {
          return Response.json(await execute(handlers, await request.json()));
        } catch (error) {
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

  clearOldSocket(socket);
  let server = listen();
  // Whoever tidies up the folder for temporary files can take this one away as well. Then the searches would
  // go on, but no page and no emergency stop could reach them any more.
  const timer = setInterval(() => {
    const folder = dirname(socket);
    try {
      if (!existsSync(folder)) privateDir(folder);
      requireOwnFolder(folder);
      if (existsSync(socket)) return;
      void server.stop(true);
      server = listen();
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

export async function execute(handlers: Handlers, message: unknown): Promise<unknown> {
  const { command, input } = envelope(message, 'message');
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

/** A socket left over from a crash is removed. Anything else at that path is not touched. */
function clearOldSocket(path: string): void {
  if (!existsSync(path)) return;
  if (!lstatSync(path).isSocket()) throw new StartError(`${path} already exists and is not a socket.`);
  rmSync(path);
}
