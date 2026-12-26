import { boot } from '../shared/boot.ts';
import { readWorkerConfig, type WorkerConfig } from '../shared/config.ts';
import { createLog, type Log } from '../shared/log.ts';
import { Connections } from './connections.ts';
import { createHandlers } from './handlers.ts';
import { identify } from './library.ts';
import { Scanner } from './scanner.ts';
import { Searcher } from './searcher.ts';
import { serveCommands } from './server.ts';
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

if (import.meta.main) boot(() => startWorker(readWorkerConfig(process.env)));
