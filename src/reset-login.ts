/**
 * For a forgotten password. Removes the account and all sessions and prints a new setup code.
 * Connections and settings stay. This works on the server itself only, there is no address for it.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { closeUmask, refuseRoot, StartError } from './shared/guard.ts';
import { readWebConfig } from './shared/config.ts';
import { Auth } from './web/auth.ts';
import { WebStore } from './web/store.ts';

/** Returns what to tell the person at the server. The hint is for the case that there is nothing to reset. */
export function resetLogin(dataDir: string, hint: string): string {
  const store = existsSync(join(dataDir, 'web.db')) ? new WebStore(dataDir) : null;
  // Otherwise a forgotten setting would reset a folder that is empty or was only tried out, while the old
  // password still works. The event is still there after a reset, so a lost code can be replaced.
  const hadLogin = store?.account() || store?.events(1).some(({ event }) => event === 'setup_done');
  const code = store && hadLogin ? new Auth(store).newSetupCode(true) : null;
  store?.close();
  if (!code) {
    throw new StartError(`Nothing was reset. There is no login in ${dataDir}. ${hint}`);
  }
  return `Zurückgesetzt / reset:  ${dataDir}\nEinrichtungscode / setup code:  ${code}`;
}

if (import.meta.main) {
  try {
    refuseRoot();
    closeUmask();
    const { dataDir } = readWebConfig({ ...process.env, RETRIEVARR_SOCKET: 'unused' });
    console.log(resetLogin(dataDir, 'If Retrievarr runs with RETRIEVARR_DATA, set it here as well.'));
  } catch (error) {
    console.error(error instanceof StartError ? error.message : String(error));
    process.exitCode = 1;
  }
}
