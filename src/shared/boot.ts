/** Common start of both processes: checks first, then the program, and an orderly end. */
import { closeUmask, keepRequestsPrivate, refuseRoot, StartError } from './guard.ts';
import { redact } from './log.ts';

export async function boot(start: () => { stop(): void } | Promise<{ stop(): void }>): Promise<void> {
  try {
    refuseRoot();
    closeUmask();
    keepRequestsPrivate();
    let running: { stop(): void } | undefined;
    const stop = () => {
      running?.stop();
      process.exit(0);
    };
    // Before the start, which may take a moment: in a container, a signal that nobody listens to is lost.
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);
    running = await start();
  } catch (error) {
    const text = error instanceof StartError ? error.message : `Start failed: ${String(error)}`;
    console.error(redact(text));
    process.exit(1);
  }
}
