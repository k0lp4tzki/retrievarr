import { boot } from '../shared/boot.ts';
import { readWebConfig } from '../shared/config.ts';
import { createLog } from '../shared/log.ts';
import { startWeb } from './server.ts';

await boot(() => startWeb(readWebConfig(process.env), createLog('web')));
