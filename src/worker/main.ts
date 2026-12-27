import { boot } from '../shared/boot.ts';
import { readWorkerConfig, type WorkerConfig } from '../shared/config.ts';
import { createLog, type Log } from '../shared/log.ts';
import { Connections } from './connections.ts';
import { createHandlers } from './handlers.ts';
import { identify } from './library.ts';
import { Scanner } from './scanner.ts';
import { Searcher } from './searcher.ts';
import { requireFreeSocket, serveCommands } from './server.ts';
import { WorkerStore } from './store.ts';
import { Vault } from './vault.ts';

export function startWorker(config: WorkerConfig, log: Log = createLog('worker'), every?: number): { stop(): void } {
  const vault = Vault.open(config.secretFile);
  const store = new WorkerStore(config.dataDir);
  const connections = new Connections(store, vault, async (target) => {
    await identify(target);
  });
  const scanner = new Scanner(connections, log);
  const searcher = new Searcher({ store, connections, scanner, log }, Date.now, every);
  const server = serveCommands(config.socket, createHandlers({ store, connections, scanner, searcher, log }), log);
  scanner.start();
  searcher.start();
  log('started', { connections: connections.list().length, stopped: searcher.isStopped() });
  return {
    stop() {
      searcher.stop();
      scanner.stop();
      server.stop();
      store.close();
    },
  };
}

/** The way to start it as a program of its own. */
export async function runWorker(config: WorkerConfig): Promise<{ stop(): void }> {
  await requireFreeSocket(config.socket);
  return startWorker(config);
}

if (import.meta.main) await boot(() => runWorker(readWorkerConfig(process.env)));
