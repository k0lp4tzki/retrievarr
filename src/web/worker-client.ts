/** Sends commands to the worker. This process has no other way to Radarr, Sonarr or their keys. */
import { dirname } from 'node:path';
import { requireOwnFolder } from '../shared/guard.ts';
import type { Log } from '../shared/log.ts';
import { COMMANDS, REFUSALS, Refused, type Command, type InputOf, type OutputOf } from '../shared/protocol.ts';
import { oneOf, pick } from '../shared/schema.ts';

export class WorkerGone extends Error {
  constructor() {
    super('the worker does not answer');
    this.name = 'WorkerGone';
  }
}

const refusal = pick({ refused: oneOf(REFUSALS) });

export class WorkerClient {
  /** Noted once only: an open page asks every few seconds. */
  #isGone = false;

  constructor(
    private readonly socket: string,
    private readonly log: Log = () => {},
  ) {}

  async run<C extends Command>(command: C, input: InputOf<C>): Promise<OutputOf<C>> {
    let status: number;
    let answer: unknown;
    try {
      // A new API key is among what is sent. After someone has tidied up the folder for temporary files, another
      // user could put a socket of their own there.
      requireOwnFolder(dirname(this.socket));
      const response = await fetch('http://worker/', {
        unix: this.socket,
        method: 'POST',
        body: JSON.stringify({ command, input }),
        signal: AbortSignal.timeout(20_000),
      });
      status = response.status;
      answer = status === 500 ? null : await response.json();
    } catch (error) {
      if (!this.#isGone) this.log('worker_gone', { error: String(error) });
      this.#isGone = true;
      throw new WorkerGone();
    }
    if (this.#isGone) this.log('worker_back');
    this.#isGone = false;
    if (status === 409) throw new Refused(refusal(answer, 'refusal').refused);
    if (status !== 200) throw new WorkerGone();
    return COMMANDS[command].output(answer, 'answer') as OutputOf<C>;
  }
}
