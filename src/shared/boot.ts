/** Common start of both processes: checks first, then the program, and an orderly end. */
import { closeUmask, keepRequestsPrivate, refuseRoot, StartError } from './guard.ts';
import { redact } from './log.ts';

export function boot(start: () => { stop(): void }): void {
  try {
    refuseRoot();
    closeUmask();
    keepRequestsPrivate();
    const running = start();
    const stop = () => {
      running.stop();
      process.exit(0);
    };
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);
  } catch (error) {
    const text = error instanceof StartError ? error.message : `Start failed: ${String(error)}`;
    console.error(redact(text));
    process.exit(1);
  }
}
