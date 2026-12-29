/**
 * Checks the tests themselves. Each entry removes one protection in a copy of the project. If the
 * tests still pass, they would not notice a real mistake at that place either, and this script fails.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const PROJECT = resolve(import.meta.dir, '..');
/** Leaves two processors to the rest of the computer. */
const PARALLEL = Math.max(2, availableParallelism() - 2);

interface Mistake {
  what: string;
  /** The test file. For slow ones, a part of the name of the test that has to notice it follows. */
  test: string;
  file: string;
  /** Pairs of the original text and what replaces it. */
  changes: string[];
}

const m = (what: string, test: string, file: string, ...changes: string[]): Mistake => ({ what, test, file, changes });
const SERVER = 'src/web/server.ts';
const AUTH = 'src/web/auth.ts';
const STORE = 'src/web/store.ts';
const ARR = 'src/worker/arr.ts';
const LINKS = 'src/worker/connections.ts';
const SCANNER = 'src/worker/scanner.ts';
const LIBRARY = 'src/worker/library.ts';
const PLAN = 'src/worker/plan.ts';
const SEARCHER = 'src/worker/searcher.ts';
const CONDITION = 'src/worker/condition.ts';
const MEMORY = 'src/worker/store.ts';
const COMMANDS = 'src/worker/handlers.ts';
const PAGE = 'src/web/public/app.js';
const SHARED = 'src/web/public/shared.js';
const WORDS = 'src/web/public/words.js';
const BUN = '.github/actions/bun/action.yml';
const BOX = 'src/container.ts';
const SOCKET = 'src/worker/server.ts';
const CLIENT = 'src/web/worker-client.ts';
const GUARD = 'src/shared/guard.ts';

/** Windows ends the two processes in any case, and no program can send these signals there. */
const NOT_ON_WINDOWS: Mistake[] = [
  m('a program that was killed leaves its two processes behind', 'start: start with one command', 'src/start.ts', ", BUN_FEATURE_FLAG_NO_ORPHANS: '1'", ''),
  m('a closed terminal leaves temporary files behind', 'start: end together and tidy up', 'src/start.ts', "['SIGINT', 'SIGHUP']", "['SIGINT']"),
  m('a pipe in place of the secret holds up the start', 'secrets: does not wait at a pipe', 'src/worker/vault.ts', 'constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)', 'constants.O_RDONLY'),
];

const MISTAKES: Mistake[] = [
  ...(process.platform === 'win32' ? [] : NOT_ON_WINDOWS),
  // Access
  m('all commands open to everyone', 'routes', SERVER, "        path: `/api/${command}`,\n        access: 'api',", "        path: `/api/${command}`,\n        access: 'open',"),
  m('event list open to everyone', 'routes', SERVER, "path: '/api/events',\n      access: 'api',", "path: '/api/events',\n      access: 'open',"),
  m('cookie alone is enough', 'routes', SERVER, "const cookieIsEnough = !route || route.access === 'page';", 'const cookieIsEnough = true;'),
  m('token without cookie is enough', 'routes', AUTH, 'return token !== null && sameHash(sha256(token), session.tokenHash);', 'return true;'),
  m('every address containing "login" is open', 'routes', SERVER, "const open = route?.access === 'open'", "const open = /login|setup|ping/.test(request.url) || route?.access === 'open'"),
  m('forwarded requests count as local', 'routes', SERVER, "const open = route?.access === 'open'", "const open = headers.get('x-forwarded-for') === '127.0.0.1' || route?.access === 'open'"),
  m('malformed requests fill the log', 'routes', SERVER, 'URL.parse(request.url)?.pathname', 'new URL(request.url).pathname'),
  m('planted cookies lock the user out', 'sessions: planted cookies', AUTH, 'for (const cookie of cookies) {', 'for (const cookie of cookies.slice(0, 5)) {'),
  m('commands are open until there is an account', 'routes: before there is an account', SERVER, "(route?.access === 'setup' && auth.needsSetup())", 'auth.needsSetup()'),
  m('files are served by name', 'routes', SERVER, "    if (!route || (route.access === 'setup' && !open)) return problem(404, 'not_found');", "    if (!route) return new Response(Bun.file(`${import.meta.dir}/public${pathname}`));"),
  // First account and passwords
  m('setup stays open', 'login: works once', SERVER, "(route?.access === 'setup' && auth.needsSetup())", "route?.access === 'setup'"),
  m('setup code is not checked', 'login: works once', AUTH, 'if (!expected || !sameHash(sha256(foldCode(input.code)), expected))', 'if (!expected)'),
  m('a second setup replaces the account', 'login: at the same moment', STORE, 'ON CONFLICT DO NOTHING', 'ON CONFLICT (id) DO UPDATE SET name = $name, password = $password', 'WHERE EXISTS (SELECT 1 FROM setup WHERE codeHash = $codeHash)', 'WHERE $codeHash IS NOT NULL'),
  m('cheap password hash', 'login: Argon2id', AUTH, 'memoryCost: 65_536, timeCost: 3', 'memoryCost: 1024, timeCost: 1'),
  m('unknown names are answered faster', 'login: does not reveal', AUTH, "    const stored = account?.password ?? (await this.#decoy);\n    const right = await this.#costly(() => checkPassword(input.password, stored));", "    if (!account || !sameName(input.name, account.name)) return this.#wrong('login_failed', address);\n    const stored = account.password;\n    const right = await this.#costly(() => checkPassword(input.password, stored));"),
  m('password change without the old password', 'sessions: needs the old one', AUTH, "    if (!right) return this.#wrong('password_failed', address);\n", ''),
  // Guessing
  m('no limit per address', 'guessing: stops after five', AUTH, '#bySender = new Throttle(5, 15 * MINUTE)', '#bySender = new Throttle(5000, 15 * MINUTE)'),
  m('no limit for all strangers together', 'lockout: all strangers together', AUTH, 'new Throttle(30, 15 * MINUTE)', 'new Throttle(3000, 15 * MINUTE)'),
  m('no limit for the old password', 'guessing: of the old password', AUTH, '#bySession = new Throttle(5, 15 * MINUTE)', '#bySession = new Throttle(5000, 15 * MINUTE)'),
  m('strangers can lock out the owner', 'lockout: all strangers together', AUTH, 'if (this.store.signedInFrom(address, this.now() - KNOWN_FOR))', 'if (false)'),
  m('strangers can block a password change', 'lockout: all strangers together', AUTH, 'const limits = [{ throttle: this.#bySession, key: session.cookieHash }];', 'const limits = this.#limitsFor(address);'),
  m('addresses stay known forever', 'lockout: a login or the setup only', STORE, 'address = ? AND at > ?', 'address = ? AND ? > 0'),
  m('a login before a reset still counts', 'lockout: a login or the setup only', STORE, "\n           AND id > IFNULL((SELECT MAX(id) FROM events WHERE event = 'login_reset'), 0)", ''),
  m('refused attempts count as well', 'lockout: counts only what was checked', AUTH, "    const seconds = Math.max(...limits.map(({ throttle, key }) => throttle.wait(key, now)));\n    if (seconds > 0) return { failed: 'wait', seconds };\n    for (const { throttle, key } of limits) throttle.take(key, now);\n", "    for (const { throttle, key } of limits) {\n      const seconds = throttle.take(key, now);\n      if (seconds > 0) return { failed: 'wait', seconds };\n    }\n"),
  m('a crowd at the door uses up the attempts of the owner', 'lockout: a crowd at the door', AUTH, "    if (this.#waiting >= MAX_WAITING) return { failed: 'busy' };\n", ''),
  m('wrong setup codes are limited per address only', 'lockout: waiting as told', AUTH, 'this.#take(this.#limitsFor(address)) ??', 'this.#take([{ throttle: this.#bySender, key: throttleKey(address) }]) ??'),
  m('a clock set right locks for years', 'lockout: lasts minutes', 'src/shared/throttle.ts', 'Math.abs(now - at) < this.windowMs', 'at > now - this.windowMs'),
  m('the list has an entry about the lock for every attempt', 'lockout: all strangers together', AUTH, 'if (senderIsOut) ', 'if (limits.some(({ throttle, key }) => throttle.isUsedUp(key))) '),
  m('a lock for all strangers goes unnoticed', 'lockout: all strangers together', AUTH, "      if (strangersAreOut) this.store.addEvent('strangers_blocked', null);\n", ''),
  m('guesses at the old password look like failed logins', 'guessing: of the old password', AUTH, "    if (!right) return this.#wrong('password_failed', address);", "    if (!right) return this.#wrong('login_failed', address);"),
  m('a login of the owner gives strangers new attempts', 'lockout: all strangers together', AUTH, "    if (this.store.signedInFrom(address, this.now() - KNOWN_FOR)) return [{ throttle: this.#bySender, key: address }];\n", "    if (this.store.signedInFrom(address, this.now() - KNOWN_FOR)) {\n      this.#byAccount.clear('strangers');\n      return [{ throttle: this.#bySender, key: address }];\n    }\n"),
  m('wrong setup codes block the right one', 'lockout: never holds up the right one', AUTH, '    const expected = this.store.setupCodeHash();\n', '    const all = [{ throttle: this.#bySender, key: throttleKey(address) }];\n    const blocked = this.#take(all);\n    if (blocked) return blocked;\n    const expected = this.store.setupCodeHash();\n'),
  m('old attempts hold up the login after a reset', 'lockout: the login after a reset', AUTH, '    for (const key of [address, throttleKey(address)]) this.#bySender.clear(key);\n', ''),
  m('strangers can hold up the login after a reset', 'lockout: a login or the setup only', STORE, "event IN ('login_ok', 'setup_done')", "event = 'login_ok'"),
  m('attempts count too late', 'guessing: a flood at the same moment', 'src/shared/throttle.ts', 'this.#attempts.set(key, [...recent, now]);', 'setTimeout(() => this.#attempts.set(key, [...recent, now]), 200);'),
  m('refused attempts still cost a password check', 'guessing: a flood at the same moment', AUTH, "    if (blocked) return blocked;\n    // Asked at once", "    if (blocked) return Bun.password.verify('x', await this.#decoy).then(() => blocked);\n    // Asked at once"),
  m('a guess does not count if the sender breaks off', 'guessing: breaking off before the answer', SERVER, "    // Asked again, because", "    await Bun.sleep(500);\n    if (request.signal.aborted) throw new HttpError(400, 'invalid_request');\n    // Asked again, because"),
  m('X-Forwarded-For is always believed', 'guessing: is ignored unless', 'src/web/net.ts', 'while (proxies.includes(address)) {', 'while (hops.length > 0) {'),
  m('X-Forwarded-For is read from the left', 'guessing: counts from the right', 'src/web/net.ts', 'hops.pop()', 'hops.shift()'),
  // Sessions
  m('scripts can read the cookie', 'sessions: closed to scripts', SERVER, 'Path=/; HttpOnly; SameSite=Strict', 'Path=/; SameSite=Strict'),
  m('sessions are stored readably', 'sessions: stored readably', AUTH, "createHash('sha256').update(text).digest('hex')", "Buffer.from(text).toString('hex')"),
  m('logout ends nothing on the server', 'sessions: logout everywhere', AUTH, "    this.store.removeSession(session.cookieHash);\n    this.store.addEvent('logout', address);", "    this.store.addEvent('logout', address);"),
  m('a new password leaves other sessions open', 'sessions: needs the old one', STORE, "      this.removeSessions();\n      return this.addSession(session, password);\n", "      return this.addSession(session, password);\n"),
  m("a new password is stored although the old sessions stay", "unwritable: neither signing out", STORE, "    return this.#db.transaction(() => {\n      const { changes } = this.#db.query('UPDATE account SET password = ? WHERE password = ?').run(password, checked);\n      if (changes === 0) return false;\n      this.removeSessions();\n      return this.addSession(session, password);\n    })();\n", "    const { changes } = this.#db.query('UPDATE account SET password = ? WHERE password = ?').run(password, checked);\n    if (changes === 0) return false;\n    this.removeSessions();\n    return this.addSession(session, password);\n"),
  m("a full disk looks like a mistake in the program", "unwritable: neither signing out", SERVER, "error instanceof SQLiteError ? problem(409, 'not_stored') : ", ""),
  m("with a full disk, whoever is using the page is signed out after a day", "unwritable: whoever is using", AUTH, "        if (!isOver) this.#unstored.set(session.cookieHash, now);\n", ""),
  m("locked data holds up every request", "unwritable: another program that has locked", AUTH, "        if (!isOver) this.#unstored.set(session.cookieHash, now);\n", ""),
  m('an old cookie next to the right one signs out', 'sessions: planted cookies', AUTH, 'if (!session || !(cookieIsEnough || holdsToken(session, token))) continue;', 'if (!session) continue;\n      if (!cookieIsEnough && !holdsToken(session, token)) return null;'),
  m('broken-off requests fill the log', 'sessions: events also go to the log', SERVER, "await request.text().catch(() => {\n    throw new HttpError(400, 'invalid_request');\n  });", 'await request.text();'),
  m('sessions last forever', 'sessions: after a week in any case', AUTH, 'now - session.createdAt > SESSION_LIFETIME || ', ''),
  m('unused sessions stay open', 'sessions: after a week in any case', AUTH, ' || now - seenAt > SESSION_IDLE', ''),
  m('a reset in the wrong folder claims success', 'sessions: a reset in the wrong folder', 'src/reset-login.ts', 'store && hadLogin ?', 'store ?'),
  m('a flood pushes out other events', 'sessions: a flood of one kind', STORE, 'DELETE FROM events WHERE event = $event\n', "DELETE FROM events WHERE $event <> ''\n", 'SELECT id FROM events WHERE event = $event ORDER BY', "SELECT id FROM events WHERE $event <> '' ORDER BY"),
  m('failed connections go unnoticed', 'secrets: always gives the same answer', SERVER, "if (error instanceof Refused && error.code === 'no_contact') store.addEvent('contact_failed', address);", ''),
  m('a failed attempt notes what was typed', 'secrets: always gives the same answer', SERVER, "store.addEvent('contact_failed', address);", "store.addEvent('contact_failed', address, nameIn(input));"),
  m('the own key is accepted as a name', 'secrets: in every other field', LINKS, 'if (isKey || parts.some((part) => typed.includes(part.toLowerCase())))', 'if (isKey)'),
  m('a part of the own key is accepted as a name', 'secrets: in every other field', LINKS, 'const PART = 12;', 'const PART = 13;'),
  m('a stored key can be found out bit by bit', 'secrets: bit by bit', LINKS, 'stored ? [stored] : []', 'stored ? partsOf(stored) : []'),
  m('a stored key is accepted as a name', 'secrets: look unusual', LINKS, 'stored ? [stored] : []', '[]'),
  m('other keys are accepted as a name', 'secrets: in every other field', LINKS, '/[0-9a-f]{20}/i.test(name) || ', ''),
  m('a key as the address is looked up in the network', 'secrets: in every other field', LINKS, ' || addresses.some((text) => /(^|\\/)[0-9a-f]{32}\\.*([:/]|$)/i.test(text))', ''),
  m('a blank hides a key in the address', 'secrets: in every other field', LINKS, "const addresses = [url, cleanAddress(url) ?? ''];", 'const addresses = [url];'),
  m('events only stand in the list', 'sessions: events also go to the log', STORE, '    this.log(event, { address, ...(detail === null ? {} : { detail }) });\n', ''),
  m('a slow request outlives the logout', 'races', SERVER, "    if (!open && !session) return problem(401, 'login_required');\n", ''),
  m('a login outlives the old password', 'races', STORE, 'WHERE EXISTS (SELECT 1 FROM account WHERE password = $checked)', 'WHERE $checked IS NOT NULL'),
  m('a password change outlives a newer one', 'races', STORE, 'SET password = ? WHERE password = ?', 'SET password = ? WHERE ? IS NOT NULL'),
  m('an outdated setup code still works', 'races', STORE, 'WHERE EXISTS (SELECT 1 FROM setup WHERE codeHash = $codeHash)', 'WHERE $codeHash IS NOT NULL'),
  m('a deleted connection comes back', 'races', 'src/worker/store.ts', "'UPDATE connections SET name = $name, url = $url, sealedKey = $sealedKey WHERE id = $id AND sealedKey = $before'", '"INSERT INTO connections (id, name, kind, url, sealedKey) SELECT $id, $name, \'radarr\', $url, $sealedKey WHERE $before <> \'\' ON CONFLICT (id) DO UPDATE SET name = $name, url = $url, sealedKey = $sealedKey"'),
  m('a slow change overwrites a newer one', 'races', 'src/worker/store.ts', 'WHERE id = $id AND sealedKey = $before', 'WHERE id = $id AND length($before) > 0'),
  m('more connections than allowed', 'races', LINKS, "    // An answer can take ten seconds. Others may have been added in the meantime.\n    refuse();\n", ''),
  // Other websites
  m('foreign websites can send commands', 'websites', SERVER, "if (method !== 'GET' && !isOwnPage(headers, config.publicUrl))", 'if (false)'),
  m('foreign domains are answered', 'websites', SERVER, "if (pathname !== '/health' && !isKnownHost(headers.get('host'), config.publicUrl))", 'if (false)'),
  m('the answer to a foreign name shows the right one', 'websites', SERVER, "return unknownHost();", "return new Response(`Use ${config.publicUrl?.host} RETRIEVARR_PUBLIC_URL IP-Adresse IP address Host`, { status: 421, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });"),
  m('foreign websites can read answers', 'websites', SERVER, "  'X-Content-Type-Options': 'nosniff',", "  'X-Content-Type-Options': 'nosniff',\n  'Access-Control-Allow-Origin': '*',"),
  m('inline scripts are allowed', 'websites', SERVER, `"script-src 'self'"`, `"script-src 'self' 'unsafe-inline'"`),
  m('forms and uploads are accepted', 'websites', SERVER, "    throw new HttpError(415, 'json_only');", '    // accepted'),
  m('unknown fields are accepted', 'websites', 'src/shared/schema.ts', '    for (const key of Object.keys(v)) if (!Object.hasOwn(shape, key)) fail(`${at}.(unknown field)`);', '    // accepted'),
  // API keys
  m('an answer contains a key', 'secrets', LINKS, 'map(({ id, name, kind, url }) => ({ id, name, kind, url }))', "map((c) => ({ id: c.id, name: this.vault.unseal(c.sealedKey, owner(c)) ?? '', kind: c.kind, url: c.url }))"),
  m('the web process prints what was typed', 'start: both processes', SERVER, '            output = await worker.run(command, input as never);\n', '            output = await worker.run(command, input as never);\n            console.log(input);\n'),
  m('a deleted connection stays in a side file', 'secrets: gone from the files at once', 'src/worker/store.ts', 'PRAGMA journal_mode = DELETE', 'PRAGMA journal_mode = WAL'),
  m('a deleted connection stays in the database', 'secrets: gone from the files at once', 'src/worker/store.ts', 'PRAGMA secure_delete = ON', 'PRAGMA secure_delete = OFF', "      this.#db.run('VACUUM');\n", ''),
  m('a key stays because another program is reading the file', 'secrets: while another program is reading', 'src/worker/store.ts', "    this.#db.run('PRAGMA busy_timeout = 3000');\n", ''),
  m('a secret of zero bytes is accepted', 'secrets: refuses a weak secret', 'src/worker/vault.ts', " || secret.includes('\\0')", ''),
  m('a folder is taken for the secret', 'secrets: refuses a weak secret', 'src/worker/vault.ts', 'if (!fstatSync(opened).isFile())', 'if (!fstatSync(opened))'),
  m('keys are stored readably', 'secrets', 'src/worker/vault.ts', "    const iv = randomBytes(12);", "    if (text) return `v0.${text}`;\n    const iv = randomBytes(12);"),
  m('keys are not bound to the address', 'secrets: changing the address in the database', 'src/worker/vault.ts', '    cipher.setAAD(Buffer.from(belongsTo));\n', '', '      decipher.setAAD(Buffer.from(belongsTo));\n', ''),
  m('a new address keeps the old key', 'secrets: cannot redirect a stored key', LINKS, "    if (moved && !input.key) throw new Refused('key_required');\n", ''),
  m('redirects are followed', 'secrets: answers with a redirect', ARR, "redirect: 'manual'", "redirect: 'follow'"),
  m('a variable of the system turns off the check of certificates', 'arr: only with a valid certificate', ARR, '      tls: { rejectUnauthorized: true },\n', ''),
  m('failures reveal what runs at an address', 'secrets: always gives the same answer', LINKS, "    } catch {\n      throw new Refused('no_contact');", "    } catch (error) {\n      throw new Refused((error as { code: string }).code === 'key_rejected' ? 'key_required' : 'no_contact');"),
  m('unlimited attempts to find open ports', 'secrets', LINKS, 'const MAX_FAILURES = 10;', 'const MAX_FAILURES = 10_000;'),
  m('own successes allow further attempts', 'secrets', LINKS, "this.#failures.release('contact');", "this.#failures.clear('contact');"),
  m('paths from the library are passed on', 'secrets', LIBRARY, 'const movieShape = pick({\n  id,', 'const movieShape = pick({\n  id,\n  path: label,', "      title: movie.year ? `${movie.title} (${movie.year})` : movie.title,", '      title: `${movie.title} ${movie.path}`,'),
  // Radarr and Sonarr
  m('writing to the apps', 'arr', ARR, "method: 'GET',", "method: 'POST',"),
  m('one more readable path', 'arr', ARR, "  command: 'command/#',", "  command: 'command/#',\n  host: 'config/host',"),
  m('no time limit', 'arr', ARR, 'true },\n      signal,', 'true },'),
  m('no size limit', 'arr', ARR, "    if (size > limit) throw new ArrError('too_large');\n", ''),
  m('one endless item fills the memory', 'arr', ARR, "      if (item.length > longest) throw new ArrError('too_large');\n", ''),
  m('items are only looked at in the end', 'arr', ARR, '    for await (const item of itemsOf(chunks, limits.item)) take(shape(parseJson(item), what));', '    const all: string[] = [];\n    for await (const item of itemsOf(chunks, limits.item)) all.push(item);\n    for (const item of all) take(shape(parseJson(item), what));'),
  m('a bracket within a text cuts an item', 'arr', ARR, 'else if (byte === QUOTE) quoted = false;', 'else quoted = false;'),
  m('a list may end early', 'arr', ARR, "  if (!ended) throw new ArrError('unexpected_answer');\n", ''),
  m('compressed answers are unpacked', 'arr', ARR, 'decompress: false', 'decompress: true'),
  m('a deleted connection is still being read', 'arr', SCANNER, '    this.#states.get(id)?.running?.abort();\n', ''),
  m('a failed check goes on in the background', 'arr', SCANNER, '    run.abort();\n', ''),
  m('a check may take forever', 'arr', SCANNER, 'AbortSignal.any([run.signal, AbortSignal.timeout(this.longest)])', 'run.signal'),
  m('the time for a check starts anew with every answer', 'arr: of an app that answers just quickly enough', SCANNER, 'ended: AbortSignal.any([run.signal, AbortSignal.timeout(this.longest)])', 'get ended() { return AbortSignal.any([run.signal, AbortSignal.timeout(longest)]); }', '    const started = performance.now();\n    let library', '    const { longest } = this;\n    const started = performance.now();\n    let library'),
  m('an app that hangs holds up the check of the others', 'arr: does not hold up the page', SCANNER, '  scanAll(): void {\n    for (const { id } of this.connections.list()) void this.scan(id);', '  async scanAll() {\n    for (const { id } of this.connections.list()) await this.scan(id);'),
  m('a huge library breaks a page', 'arr', 'src/shared/schema.ts', 'Array.isArray(v) ? v.slice(0, max)', 'Array.isArray(v) && v.length <= max ? v'),
  m('an accepted name breaks every page', 'robust', 'src/shared/protocol.ts', 'pick({ id: connectionId, name: connectionName,', 'pick({ id: connectionId, name: text(40),'),
  m('an unfit answer looks like a wrong request', 'robust', 'src/worker/server.ts', 'throw new Error(`unfit answer, ${String(error)}`);', 'throw error;'),
  m('one broken library hides all others', 'robust', 'src/worker/handlers.ts', "    try {\n      return work();\n    } catch (error) {", "    if (work) return work();\n    try {\n      return work();\n    } catch (error) {"),
  m('special addresses are allowed', 'arr', 'src/shared/address.ts', "return blocked.check(ip, family === 6 ? 'ipv6' : 'ipv4');", 'return false;'),
  m('names are not looked up', 'arr', 'src/shared/address.ts', 'const ips = isIP(host) ? [host] : await resolve(host);', "const ips = isIP(host) ? [host] : ['10.0.0.1'];"),
  // Start
  m('root is accepted', 'start', 'src/shared/guard.ts', 'if (uid === 0)', 'if (uid === -1)'),
  m('open files count as fine', 'start', 'src/shared/guard.ts', "(file.mode & 0o077) === 0 ? 'fine' : 'open'", "'fine'"),
  m('unknown settings are ignored', 'start', 'src/shared/config.ts', "if (name.toUpperCase().startsWith('RETRIEVARR_') && ", 'if (false && '),
  m('a setting in small letters is ignored', 'start: stops at an unknown setting', 'src/shared/config.ts', "name.toUpperCase().startsWith('RETRIEVARR_')", "name.startsWith('RETRIEVARR_')"),
  m('a short form of a path becomes a folder in the project', 'start: takes complete paths only', 'src/shared/config.ts', 'if (!isAbsolute(path)) throw', 'if (false) throw'),
  m('the secret may lie next to the keys', 'start', 'src/shared/config.ts', 'if (contains(dataBase(env), file))', 'if (false)'),
  m('the secret may end up in the project folder', 'start: into the project folder only if', 'src/shared/config.ts', 'if (!env.RETRIEVARR_SECRET_FILE?.trim() && contains(PROJECT, file))', 'if (false)'),
  m('a link leads the secret into the data folder', 'start: is not fooled by links', 'src/shared/config.ts', 'relative(realPlace(folder), realPlace(file))', 'relative(folder, file)'),
  m('a folder like ..secret counts as outside', 'start: is not fooled by links', 'src/shared/config.ts', '!way.startsWith(`..${sep}`)', "!way.startsWith('..')"),
  m('others can open the login data', 'start: closes every folder', STORE, '    privateFile(file);\n', ''),
  m('others can open the connections', 'start: closes every folder', 'src/worker/store.ts', '    privateFile(file);\n', ''),
  m('others can read the secret', 'start: closes every folder', 'src/worker/vault.ts', '      privateFile(file, opened);\n', ''),
  m('the secret is judged by its name', 'secrets: judges and reads', 'src/worker/vault.ts', 'privateFile(file, opened);', 'privateFile(file);'),
  m('the secret is read by its name', 'secrets: judges and reads', 'src/worker/vault.ts', "readFileSync(opened, 'utf8')", "readFileSync(file, 'utf8')"),
  m('others can open the folder of the secret', 'start: closes every folder', 'src/worker/vault.ts', '      privateDir(dirname(file));\n', '      mkdirSync(dirname(file));\n', "import { closeSync, constants, fstatSync, openSync, readFileSync, writeFileSync } from 'node:fs';", "import { closeSync, constants, fstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';"),
  m('open files are only reported', 'start: does not start if that is impossible', 'src/shared/guard.ts', "    throw new StartError(`Other users can read ${path}, and this cannot be changed.`);", '    console.log(path);'),
  m('the secret lies in the project folder by default', 'start', 'src/shared/config.ts', "join(home, '.retrievarr', 'master.key')", "join(PROJECT, 'secret', 'master.key')"),
  m('a proxy of the system sees every key', 'start: forgets settings of the system', 'src/shared/guard.ts', '/^(https?|all)_proxy$/i.test(name)', "name === ''"),
  m('Bun prints every request with its key', 'start: forgets settings of the system', 'src/shared/guard.ts', "  env.BUN_CONFIG_VERBOSE_FETCH = '0';\n", ''),
  m('a locked folder stays behind with its secrets', 'start: the end waits', 'src/start.ts', 'let left = 40;', 'let left = 1;'),
  m('open to the network by default', 'start', 'src/shared/config.ts', "value?.trim() || '127.0.0.1'", "value?.trim() || '0.0.0.0'"),
  m('keys from variables reach the program', 'start', 'src/start.ts', '(KNOWN as readonly string[]).includes(name);', "(KNOWN as readonly string[]).includes(name) || /^(RADARR|SONARR)/.test(name);"),
  m('the web process learns where the secret is', 'start', 'src/start.ts', 'isForBoth(name) && !isForWorker(name)', 'isForBoth(name)'),
  m('own certificates that are missing go unnoticed', 'start: own certificates', 'src/shared/config.ts', '  refuseUselessCertificates(env.NODE_EXTRA_CA_CERTS);\n', ''),
  m('own certificates do not reach the worker', 'start: gives each process only', 'src/start.ts', ", 'NODE_EXTRA_CA_CERTS']", ']'),
  m('two programs share one port', 'start: start with one command', SERVER, 'reusePort: false,', 'reusePort: true,'),
  m('a demo deletes the files of another one that is still running', 'start: of the demo', 'dev/demo.ts', '>= Date.now() - DAY) continue;', '< 0) continue;'),
  m('a demo leaves the files of older ones behind', 'start: of the demo', 'dev/demo.ts', '    rmSync(path, { recursive: true, force: true });\n', ''),
  m('half a secret stays in the log', 'start: hides a secret that is cut off', 'src/shared/log.ts', 'redact(value).slice(0, 300)', 'value.slice(0, 300)'),
  m('the log does not hide secrets', 'start', 'src/shared/log.ts', "out = out.replaceAll(secret, '[hidden]')", 'out = out'),
  m('a typed key can blank out the log', 'start: always names the event', 'src/shared/log.ts', 'write(`${new Date().toISOString()} ${process} ${event}${rest}`);', 'write(redact(`${new Date().toISOString()} ${process} ${event}${rest}`));'),
  // Source rules
  m('Bun reports crashes to its makers', 'source', 'bunfig.toml', 'telemetry = false', 'telemetry = true'),
  m('a new dependency', 'source', 'package.json', '  "devDependencies": {', '  "dependencies": { "left-pad": "1.3.0" },\n  "devDependencies": {'),
  m('one more connection to the outside', 'source', PLAN, 'const DAY = 24 * HOUR;', "const DAY = 24 * HOUR;\nvoid (() => fetch('/x'));"),
  m('the web process opens keys itself', 'source', SERVER, "import { Auth,", "import '../worker/vault.ts';\nimport { Auth,"),
  m('titles become markup', 'source', 'src/web/public/shared.js', 'node.append(child instanceof Node ? child : String(child));', 'child instanceof Node ? node.append(child) : (node.innerHTML += child);'),
  m('a key in the repository', 'source', 'src/shared/config.ts', 'export const DEFAULT_PORT', `// ${'0f'.repeat(16)}\nexport const DEFAULT_PORT`),
  // Sorting and plan
  m('weights are ignored', 'plan', PLAN, '    after[reason] += weights[reason];\n    after[turn] -= weights[reason];', '    after[reason] += 1;\n    after[turn] -= 1;'),
  m('new releases are searched at once', 'plan', 'src/worker/plan.ts', 'entry.released > now - freshDays * DAY', 'false'),
  m('no upper limit for searches', 'plan', 'src/shared/protocol.ts', 'perHour: { min: 1, max: 20 }', 'perHour: { min: 1, max: 2000 }'),
  m('specials and anime are searched as a season', 'plan', 'src/worker/plan.ts', ' && entries.every((e) => e.bundled)', ''),
  m('a PROPER in the way is not mentioned', 'plan', 'src/worker/hints.ts', '  if (library.prefersPropers) {', '  if (false) {'),
  m('rule violations go unnoticed', 'library', LIBRARY, "  if (file.score < profile.minScore) return 'violates';\n", ''),
  m('locked profiles are searched', 'library', LIBRARY, '  if (!profile.upgrades) return true;\n', ''),
  m('a quality that is not allowed is searched forever', 'library', LIBRARY, 'return !file.belowCutoff && !profile.allowed.has(file.qualityId) && file.score < profile.targetScore;', 'return false;'),
  m('locked items count as finished', 'flow', 'src/worker/handlers.ts', 'open.length - upcoming - locked,', 'open.length - upcoming,'),
  m('unreleased movies count as missing', 'library', LIBRARY, '      available: isOut(movie, now),', '      available: movie.isAvailable,'),
  m('old versions with incomplete answers are accepted', 'library', LIBRARY, "  if (isTooOld(target.kind, version)) throw new ArrError('too_old');\n", ''),
  m('a track without a language goes unnoticed', 'library', 'src/worker/languages.ts', "named.length < tracks ? [...codes, 'und'] : codes", 'codes'),
  m('two languages of one track count as two tracks', 'library: leaves out for lack of a language', 'src/worker/languages.ts', 'named.length < tracks', 'codes.length < tracks'),
  m('an unknown language counts as one that does not fit', 'library: nothing is claimed', 'src/worker/languages.ts', '!KNOWN.has(code)', "code === 'und'"),
  m('texts that nobody needs fill the memory', 'library: leaves out for lack of a language', LIBRARY, "unheard?.length ? audio.join(', ') : null", "audio.join(', ')"),
  m('a cut-off text keeps the long one in memory', 'robust: does not stay in memory', 'src/shared/schema.ts', 'new TextDecoder().decode(new TextEncoder().encode(v.slice(0, max)))', 'v.slice(0, max)'),
  m('episodes stay in memory as they were sent', 'robust: with what nobody needs', LIBRARY, 'found.push(withReason(item));', 'found.push(Object.assign(withReason(item), { episode }));'),
  m('every open list has a limit of its own', 'robust: one limit for all', LIBRARY, 'if (++total.items > MAX_ITEMS)', 'if (found.length > MAX_ITEMS)'),
  m('some titles grow to eighteen times their length', 'robust: no title grows', 'src/worker/handlers.ts', "normalize('NFD')", "normalize('NFKD')"),
  m('titles made for that hold up the plan', 'robust: take very long to compare', 'src/worker/plan.ts', 'compare(a.title, b.title) ||', "a.title.localeCompare(b.title, 'en') ||"),
  m('titles made for that hold up the open items', 'robust: take very long to compare', 'src/worker/handlers.ts', 'compare(a.entry.title, b.entry.title) ||', "a.entry.title.localeCompare(b.entry.title, 'en') ||"),
  m('seasons of similar titles get mixed up', 'robust: in the order of a dictionary', 'src/worker/handlers.ts', '          compare(a.entry.title, b.entry.title) ||\n', ''),
  m('one unusual score hides the whole app', 'library: every score that fits', 'src/shared/protocol.ts', 'int(-(2 ** 31), 2 ** 31 - 1)', 'int(-1e9, 1e9)'),
  m('large collections do not fit', 'robust: room for the largest collections', ARR, 'bytes: 400_000_000', 'bytes: 100_000_000'),
  // Searches are the only thing that is ever sent
  m('a search goes out without asking first', 'searcher: for a wrong number or without permission', ARR, "if ('body' in call) call.permit();", ''),
  m('the number of a movie is not checked', 'searcher: for a wrong number or without permission', ARR, "[itemId(order.id, 'movie')]", '[order.id]'),
  m('Sonarr is told to search a movie', 'searcher: for a wrong number or without permission', ARR, "if (kind === 'radarr' && order.scope === 'movie')", "if (order.scope === 'movie')"),
  m('a request that was ended still goes out', 'searcher: needs an app that still wants to talk', ARR, "  if (signal.aborted) throw new ArrError('timeout');\n  // Nothing", '  // Nothing'),
  m('one more task of the apps', 'source', ARR, "name: 'SeasonSearch'", "name: 'SeriesSearch'"),
  m('one more way to change something in the apps', 'source', ARR, "{ method: 'GET', headers }", "{ method: 'PUT', headers }"),
  // Switched on by nobody but the user
  m('searches are on from the start', 'searcher: never sends anything', MEMORY, "return this.#db.query('SELECT 1 FROM lanes WHERE connection = ? AND active = 1').get(connection) !== null;", 'return connection.length > 0;'),
  m('any password will do to switch searches on', 'switches: nothing is searched until', SERVER, '            if (failed) return failure(failed);\n', ''),
  m('the emergency stop ends without the password', 'switches: works for all apps', SERVER, "['search.on', 'search.resume', 'files.accept']", "['search.on', 'files.accept']"),
  m('vanished files are accepted without the password', 'switches: waiting times can be started anew', SERVER, "['search.on', 'search.resume', 'files.accept']", "['search.on', 'search.resume']"),
  m('a missing recycling bin goes unnoticed', 'switches: whoever has no recycle bin', COMMANDS, "      if (!library.recycleBin && !withoutRecycleBin) throw new Refused('no_recycle_bin');\n", ''),
  m('what was never read can be switched on', 'switches: what was never read', COMMANDS, "      if (!library) throw new Refused('not_checked');\n      if (!library.recycleBin", '      if (library && !library.recycleBin'),
  m('searches stay on behind a new address', 'searcher: that moves to another address', MEMORY, 'if (changes > 0 && url !== before.url) {', 'if (false) {'),
  m('nobody is told that a new address has switched them off', 'switches: behind a new address', COMMANDS, 'const switchedOff = wasActive && !store.isActive(saved.id);', 'const switchedOff = false;'),
  m('settings that nobody understands count as the usual ones', 'trouble: that nobody understands any more', MEMORY, 'return NOTHING;', 'return DEFAULT_SETTINGS;'),
  m('the settings of version 0.1 are not understood', 'trouble: from version 0.1', MEMORY, 'settings({ maxQueue, minFree, ...JSON.parse(row.json) }', 'settings({ ...JSON.parse(row.json) }'),
  // The emergency stop
  m('a stop only counts for the next step', 'searcher: lets nothing through any more', SEARCHER, '    for (const lane of this.#lanes.values()) lane.step?.abort();\n    const error = this.#storeStop();', '    const error = null;', 'if (isExamined && !this.#stopped && ', 'if (isExamined && '),
  m('a stop that cannot be stored does not count', 'searcher: counts even if it cannot be written', SEARCHER, 'return this.#stopped || this.parts.store.isStopped();', 'return this.parts.store.isStopped();'),
  m('a stop is not stored later on', 'searcher: counts even if it cannot be written', SEARCHER, '    if (this.#stopped) this.#storeStop();\n', ''),
  m('nobody learns that a stop could not be stored', 'searcher: counts even if it cannot be written', SEARCHER, 'return this.#stopIsStored || !this.#stopped;', 'return true;'),
  m("with a full disk, nobody gets through to the stop", "unwritable: the emergency stop gets through", AUTH, "      } catch {\n        // The disk may be full. Its date", "      } catch (error) {\n        if (error) throw error;\n        // The disk may be full. Its date"),
  m("with a full disk, a stop counts as failed", "unwritable: the emergency stop gets through", STORE, "      this.log('event_not_stored', { event, error: String(error) });\n", "      this.log('event_not_stored', { event, error: String(error) });\n      throw error;\n"),
  m("a session that is over counts if it cannot be deleted", "unwritable: a session that is over", AUTH, "      if (!isOver) return session;\n", "      return session;\n"),
  m("a full disk looks like a worker that is gone", "unwritable: whatever else fails", 'src/worker/server.ts', "error instanceof SQLiteError ? refusal('not_stored') : ", ""),
  m("a login is reset although nobody will ever see that", "unwritable: a forgotten password", STORE, "this.#note('login_reset', null, null, Date.now());", "this.addEvent('login_reset', null);"),
  m("a socket that was tidied away stays away", "unwritable: is opened again", 'src/worker/server.ts', "      if (existsSync(socket)) {\n", "      if (!false) {\n"),
  m("a folder that was tidied away stays away", "unwritable: is opened again", 'src/worker/server.ts', "      if (!existsSync(folder)) privateDir(folder);\n", ""),
  m("the worker opens its socket in a folder of someone else", "unwritable: is never taken", 'src/worker/server.ts', "      requireFolderOf(folder);\n", ""),
  m("the socket is used through a link of someone else", "unwritable: is never taken", 'src/shared/guard.ts', " || system.owner(path) !== owner", ""),
  m("new keys are sent through a folder of someone else", "unwritable: is never taken", 'src/web/worker-client.ts', "      requireFolderOf(dirname(this.socket), this.workerUser);\n", ""),
  m("nobody notices that the worker is gone", "unwritable: is mentioned in the log", 'src/web/worker-client.ts', "      if (!this.#isGone) this.log('worker_gone', { error: String(error) });\n", ""),
  m("a worker that is gone fills the log", "unwritable: is mentioned in the log", 'src/web/worker-client.ts', "      this.#isGone = true;\n", ""),
  m("marking text in the window holds up both processes", "start: is the only one that writes", 'src/start.ts', "stdio: ['ignore', 'pipe', 'pipe'],", "stdio: ['ignore', 'inherit', 'inherit'],"),
  m("a full window holds up both processes after a while", "start: goes on to take the lines", 'src/start.ts', "    isMissing = isFull;\n", "    isMissing = isFull;\n    await last;\n"),
  m("lines that nobody takes use up the memory", "start: goes on to take the lines", 'src/start.ts', "const isFull = waiting > MAX_WAITING;", "const isFull = waiting < 0;"),
  m("nobody learns that lines are missing", "start: goes on to take the lines", 'src/start.ts', "    else if (!isMissing) add(LEFT_OUT);\n", ""),
  m("the log looks complete until the next line", "start: says that lines are missing", 'src/start.ts', "    if (!isFull) add(chunk);\n", "    if (!isFull && isMissing) add(LEFT_OUT);\n    if (!isFull) add(chunk);\n", "    else if (!isMissing) add(LEFT_OUT);\n", ""),
  m("every missing line is mentioned", "start: says that lines are missing", 'src/start.ts', "else if (!isMissing) add", "else add"),
  m("one failed line ends the log", "start: goes on to take the lines", 'src/start.ts', "      .catch(() => {})\n", ""),
  m('searches go on although the end of the stop was not stored', 'searcher: stays if its end cannot be written', SEARCHER, '    this.parts.store.setStopped(false);\n    this.#stopped = false;', '    this.#stopped = false;\n    this.parts.store.setStopped(false);'),
  m('a restart ends the stop', 'searcher: survives a restart and ends only', MEMORY, "return this.#db.query('SELECT 1 FROM emergencyStop').get() !== null;", 'return false;'),
  m('a stop in another program comes too late', 'searcher: is asked about once more', MEMORY, 'if (this.isStopped() || !this.isActive(connection) || this.running(connection)) return null;', 'if (!this.isActive(connection) || this.running(connection)) return null;'),
  m('after a stop, a search seems to run for ever', 'searcher: still lets the page see', SEARCHER, '    if (running) return this.#follow(id, lane, target, running);\n\n    if (this.isStopped() || !store.isActive(id)) return null;', '    if (this.isStopped() || !store.isActive(id)) return null;\n    if (running) return this.#follow(id, lane, target, running);'),
  // Limits
  m('no limit per hour', 'plan: hold for every hour', PLAN, 'Math.max(freeIn(HOUR, perHour), freeIn(DAY, perDay), pause)', 'Math.max(freeIn(DAY, perDay), pause)'),
  m('no limit per day', 'plan: hold for every hour', PLAN, 'Math.max(freeIn(HOUR, perHour), freeIn(DAY, perDay), pause)', 'Math.max(freeIn(HOUR, perHour), pause)'),
  m('all searches of an hour go out at once', 'plan: spread the searches', PLAN, 'Math.max(freeIn(HOUR, perHour), freeIn(DAY, perDay), pause)', 'Math.max(freeIn(HOUR, perHour), freeIn(DAY, perDay))'),
  m('a clock that is set back gives a new budget', 'plan: are not lifted by a clock', PLAN, 'Math.abs(now - at) < span)', 'now - at < span && at <= now)'),
  m('a restart gives a new budget', 'searcher: survive a restart', MEMORY, 'SELECT at, met FROM searches WHERE connection = $connection AND at > $before', 'SELECT at, met FROM searches WHERE connection = $connection AND at > $before AND 0'),
  m('a connection that is added again gets a new budget', 'searcher: cannot be started anew', MEMORY, 'kind = (SELECT kind FROM connections WHERE id = $connection)', "kind = 'none'"),
  m('two programs with the same data share no limits', 'searcher: are asked about once more', MEMORY, '        if (nextSlot(this.searchTimes(connection, now), this.settings(), now) > now) return null;\n', ''),
  m('two programs with the same data search at the same time', 'searcher: are asked about once more', MEMORY, ' || this.running(connection)) return null;', ') return null;'),
  m('two programs with the same data search for the same thing', 'searcher: are asked about once more', MEMORY, '        if (attempts.some(isRecent)) return null;\n', ''),
  m('switched off in another program comes too late', 'searcher: are asked about once more', MEMORY, ' || !this.isActive(connection) ||', ' ||'),
  m('all apps share one budget', 'searcher: count separately', MEMORY, 'SELECT at, met FROM searches WHERE connection = $connection AND at > $before', "SELECT at, met FROM searches WHERE $connection <> '' AND at > $before"),
  m('a clock that jumps gives more searches', 'trouble: that jumps to and fro', SEARCHER, 'return Math.max(nextSlot(store.searchTimes(id, now), settings, now), now + wait);', 'return wait < 0 ? nextSlot(store.searchTimes(id, now), settings, now) : now;'),
  m('a wrong clock from before is taken for the present one', 'trouble: that was wrong once', MEMORY, "  `UPDATE ${table} SET met = NULL WHERE met IS NOT NULL AND at <= $soon`,\n", ''),
  m('a clock that is set back twice stops all searches', 'trouble: that is set back twice', MEMORY, 'AND IFNULL(met, $soon + 1) > $soon', 'AND met IS NULL'),
  m('searches in the future do not count', 'trouble: that is far behind', MEMORY, 'CASE WHEN at > $soon THEN IFNULL(met, $now) ELSE at END', 'CASE WHEN $now > $soon THEN met ELSE at END'),
  m('searches in the future count for ever', 'trouble: that is set back does not end', MEMORY, 'THEN IFNULL(met, $now) ELSE', 'THEN $now ELSE'),
  // Waiting times
  m('the waiting time never grows', 'plan: grow from 7 days', PLAN, 'const inARow = attempt?.cause === causeOf(entry) ? Math.max(attempt.count, 1) : 1;', 'const inARow = 1;'),
  m('a new problem keeps the long waiting time', 'plan: start again with another profile', PLAN, 'attempt?.cause === causeOf(entry) ? Math.max(attempt.count, 1) : 1', 'Math.max(attempt?.count ?? 1, 1)'),
  m('a new file that is as bad starts the counting again', 'plan: go on growing if a new file', PLAN, 'causeOf = ({ profile, reason }: Pick<Entry, \'profile\' | \'reason\'>): string => `${profile.rules} ${reason}`', 'causeOf = ({ profile, reason, file }: any): string => `${profile.rules} ${reason} ${file?.id}`'),
  m('searches by others do not count', 'plan: also count for a search by the app', PLAN, 'latest(entry.lastSearch, attempt && startOf(attempt, now))', 'latest(attempt && startOf(attempt, now))'),
  m('what has just been loaded is searched at once', 'plan: count as well from when', PLAN, 'Math.max(searched, latest(queued?.get(entry.id))) + SHORTEST_WAIT', 'searched + SHORTEST_WAIT'),
  m('a season does not wait for its episodes', 'plan: a season is due with the first', PLAN, 'due: largest([smallest(entries, (e) => e.due), largest(entries, (e) => e.rested)], (date) => date)', 'due: smallest(entries, (e) => e.due)'),
  m("a short season is only searched by single episodes", "plan: of which nothing is there", PLAN, "isWhole ? 2 : settings.seasonFrom", "settings.seasonFrom"),
  m("two open episodes are enough for a season that is almost complete", "plan: of which nothing is there", PLAN, "isWhole ? 2 : settings.seasonFrom", "2"),
  m("a season is searched that Sonarr turns down as a whole", "plan: two are enough only if", PLAN, " && open.every((entry) => entry.packed)", ""),
  m("nobody notices that an episode of a season is not monitored", "library: a season with an episode", LIBRARY, "    if (!episode.monitored) return void partial.add(episode.seasonNumber);\n", "    if (!episode.monitored) return;\n"),
  m("a movie whose file vanishes while reading is forgotten", "library: a file that vanishes while", LIBRARY, "    if (movie.hasFile && !file) unread.push(movie.id);\n", ""),
  m("an episode whose file vanishes while reading is forgotten", "library: a season with an episode", LIBRARY, "return void unread.push(episode.id);", "return;"),
  m("files that vanish while reading are not counted later", "searcher: are not forgotten if they vanish", SEARCHER, "const there = [...withFile(library), ...library.unread.filter((item) => before.has(item) || lately.has(item))];", "const there = withFile(library);"),
  m("files that vanish again while reading are not counted later", "searcher: still count if they are back", SEARCHER, "before.has(item) || lately.has(item)", "before.has(item)"),
  m("files that vanished during the check count as accepted", "searcher: during the check that someone", SEARCHER, "[...store.files(id)].filter((item) => !counted.has(item))", "withFile(library)"),
  m("files that a search has found missing count as accepted", "searcher: since the last check", SEARCHER, "[...store.files(id)].filter((item) => !counted.has(item))", "[...withFile(library), ...library.unread]"),
  m("files that arrive while a loss is open are not counted later", "searcher: count as well if they have only arrived", SEARCHER, "[...there, ...vanished.keys(), ...before]", "[...vanished.keys(), ...before]"),
  m("the files of an open loss fill the disk", "searcher: do not fill the disk while a loss is open", MEMORY, "[...items].slice(0, KEEP_ITEMS)", "[...items]"),
  m("while a loss is open, old files push out the ones that are there", "searcher: do not fill the disk while a loss is open", SEARCHER, "[...there, ...vanished.keys(), ...before]", "[...before, ...there, ...vanished.keys()]"),
  m("a check in the middle of a loss splits it into two harmless ones", "searcher: are counted over a whole day", SEARCHER, "const LOST_WITHIN = DAY;", "const LOST_WITHIN = 0;"),
  m("a restart in the middle of a loss forgets its first half", "searcher: are counted over a whole day", MEMORY, "row ? (JSON.parse(row.vanished) as [number, number][]) : []", "[]"),
  m("after a day, a loss that nobody has looked at is forgotten", "searcher: are counted over a whole day", SEARCHER, "new Set([...there, ...vanished.keys(), ...before])", "new Set([...there, ...before])"),
  m("files that vanish over weeks end the searches", "searcher: day by day are nothing special", SEARCHER, "Math.abs(now - at) < LOST_WITHIN", "at <= now"),
  m("a click that comes too late forgets what has vanished since", "searcher: are not forgotten by a click", SEARCHER, "if (lost > 0) store.saveFiles", "store.saveFiles"),
  m("files that vanish between two checks are searched", "searcher: are noticed right before", SEARCHER, "entry.reason === 'missing' && before.has(entry.id))) {\n        await", "entry.reason === 'missing' && before.has(-1))) {\n        await"),
  m("a season is searched although its files have just vanished", "searcher: are noticed for a season", SEARCHER, "entry.reason === 'missing' && before.has(entry.id))) {\n        await", "entry.reason === 'missing' && before.has(-1))) {\n        await"),
  m("a check that failed looks like no reason to wait", "searcher: are noticed right before", SEARCHER, "return state === 'failed' ? pauseFor('not_checked', { error }) : null;\n      }\n    }", "return null;\n      }\n    }"),
  m("a search goes out although files are missing", "searcher: are asked about once more in the very step", MEMORY, "        if (this.lost(connection) > 0) return null;\n", ""),
  m("the log can hold up a search after the last look at the stop", "searcher: has nothing between it", SEARCHER, "queueMicrotask(() => log('search_started', started));", "log('search_started', started);"),
  m("another language in the profile keeps the long waiting time", "library: counting begins anew", LIBRARY, "  language: maybe(pick({ name: clip(60) })),\n", ""),
  m("a smaller step between two scores keeps the long waiting time", "library: counting begins anew", LIBRARY, "  minUpgradeFormatScore: maybe(score),\n", ""),
  m('to start the waiting times anew means to search at once', 'searcher: started anew do not mean', MEMORY, 'SET count = 0 WHERE connection = ?', 'SET count = 0, at = 0 WHERE connection = ?'),
  m('to start the waiting times anew changes nothing', 'searcher: can be started anew, and then', MEMORY, 'SET count = 0 WHERE connection = ?', 'SET count = count WHERE connection = ?'),
  m('every search has the same reason', 'searcher: takes turns', SEARCHER, 'credit: spend(store.credit(id), open, store.settings().weights, search.reason),', 'credit: store.credit(id),'),
  // Right before a search
  m('nothing is read again before its search', 'searcher: right before a search', SEARCHER, 'if (justRead.has(name)) return', 'return'),
  m('a movie that is no longer monitored is searched', 'searcher: right before a search', LIBRARY, 'if (movie?.monitored) fresh', 'if (movie) fresh'),
  m('a series that is no longer monitored is searched', 'searcher: and in Sonarr, series and episode', LIBRARY, 'if (series?.monitored) fresh', 'if (series) fresh'),
  m('a library that was read long ago is good enough', 'searcher: or was not read for a day', SEARCHER, ' || Math.abs(this.now() - checkedAt) > OLDEST_CHECK', ''),
  // What an app is loading
  m('what is being loaded is searched', 'searcher: is left alone', PLAN, "    if (search.loading) return 'loading';\n", ''),
  m('a season is searched while one of its episodes is being loaded', 'plan: and not while one of them', PLAN, 'loading.has(id) || (reason', '(reason'),
  m('a season is searched although a reason in it is switched off', 'plan: and not if one of them has a reason', PLAN, '(reason !== null && weights[reason] === 0) || ', ''),
  m('a season search replaces files that nobody wants to replace', 'plan: and not over a file', PLAN, ' || (file !== null && keepsFiles)', ''),
  m('a download of unknown episodes is overlooked', 'searcher: can be any episode', CONDITION, ', ...possible.map((entry) => entry.id)]', ']'),
  m('after a restart, nobody knows what was being loaded', 'searcher: is known again after a restart', SEARCHER, 'attempts: store.attempts(id), queued: store.queued(id)', 'attempts: store.attempts(id)'),
  m('the queue has no limit', 'searcher: an app that cannot take a search', SEARCHER, "    if (found >= maxQueue) return pauseFor('queue_full', { found, limit: maxQueue });\n", ''),
  m('own downloads that are stuck do not count', 'searcher: takes no more once', CONDITION, 'moving || items.some(isOwn)', 'moving'),
  m('forgotten downloads of others end all searches', 'searcher: an app that cannot take a search', CONDITION, 'moving || items.some(isOwn)', 'true'),
  m('every episode of a season counts as a download', 'condition: counts a season', CONDITION, "const name = downloadId ?? title ?? '';", 'const name = String(entries);'),
  // What stands in the way
  m('a missing download client is overlooked', 'searcher: an app that cannot take a search', CONDITION, "    if (source === 'DownloadClientCheck' && type === 'warning') return 'no_client';\n", ''),
  m('a download client that does not answer is overlooked', 'searcher: an app that cannot take a search', CONDITION, "    if (source === 'DownloadClientStatusCheck' && type === 'error') return 'no_client';\n", ''),
  m('indexers that do not answer are overlooked', 'searcher: an app that cannot take a search', CONDITION, "    if ((source === 'IndexerStatusCheck' || source === 'IndexerLongTermStatusCheck') && type === 'error') return 'no_indexer';\n", ''),
  m('it is overlooked that no indexer may be asked', 'searcher: an app that cannot take a search', CONDITION, "!wikiUrl?.includes('interactive-search')) return 'no_indexer';", 'false) return null;'),
  m('a finding that does not matter ends all searches', 'searcher: an app that cannot take a search', CONDITION, " && !wikiUrl?.includes('interactive-search')", ''),
  m('the search of someone else is overlooked', 'searcher: an app that cannot take a search', CONDITION, "problemIn(health) ?? (searching ? 'busy' : null)", 'problemIn(health)'),
  m('a disk that is missing is overlooked', 'searcher: an app that cannot take a search', SEARCHER, "  if (!root.accessible) return pauseFor('no_folder');\n", ''),
  m('a full disk is overlooked', 'searcher: an app that cannot take a search', SEARCHER, 'return free < minFree ?', 'return free < 0 ?'),
  m('what is still to come needs no space', 'searcher: an app that cannot take a search', SEARCHER, '(root.free - toCome)', '(root.free)'),
  m('unknown space counts as enough', 'searcher: an app that cannot take a search', SEARCHER, "if (root.free === null) return pauseFor('no_space', { limit: minFree });", 'if (root.free === null) return null;'),
  m('one full disk ends the searches for all of them', 'searcher: for one folder is still searched', SEARCHER, 'if (!search) return problem ??', 'if (problem || !search) return problem ??'),
  m('disks are woken up although nobody wants that', 'searcher: is asked about its folders only', SEARCHER, 'minFree > 0 ? await', 'minFree >= 0 ? await'),
  m('disks are woken up before every search', 'searcher: has to look at its disks', SEARCHER, 'if (known && Math.abs(this.now() - known.at) < lasts)', 'if (known && lasts < 0)'),
  m('an app that does not answer is asked again and again', 'searcher: says why if it does not answer', SEARCHER, 'if (lane.step || this.#rest(id)) return;', 'if (lane.step) return;'),
  m('a new check does not end a break', 'searcher: is looked at again as soon as', SEARCHER, 'if (!rest || rest.checkedAt !== this.parts.scanner.view(id).checkedAt) return null;', 'if (!rest) return null;'),
  m('a check during a step counts as seen', 'searcher: if its library was read while', SEARCHER, 'next), pause, checkedAt };', 'next), pause, checkedAt: this.parts.scanner.view(id).checkedAt };'),
  m('a change during a step is forgotten', 'searcher: is looked at again soon if a setting', SEARCHER, 'if (!result || step.signal.aborted || lane.woken) return;', 'if (!result || step.signal.aborted) return;'),
  // Files that vanish
  m('a missing disk makes everything load again', 'searcher: all at once end the searches', SEARCHER, 'if (lost > MAX_LOST) {', 'if (false) {'),
  m("files that vanish at the last moment are overlooked", "searcher: may be the news of a check", SEARCHER, "if (isExamined && ", "if ("),
  m("more vanished files are accepted than anyone has seen", "searcher: are accepted only as many", SEARCHER, "    if (lost > seen) return 'more_lost';\n", ""),
  m("files that have vanished just now are accepted unseen", "searcher: are accepted only as many", SEARCHER, "    this.#examine(id, this.#lane(id));\n    const lost", "    const lost"),
  m("the page does not say how many vanished files it has shown", "switches: waiting times can be started anew", COMMANDS, "searcher.acceptLoss(id, lost)", "searcher.acceptLoss(id, Infinity)"),
  m('vanished files are only noted', 'searcher: all at once end the searches', SEARCHER, "    if (lost > 0) return pauseFor('files_lost', { found: lost });\n", ''),
  m('vanished files go unnoticed in the dry run', 'searcher: are noticed in the dry run', SEARCHER, '      this.#examine(id, lane);\n', '      if (this.parts.store.isActive(id)) this.#examine(id, lane);\n'),
  m('single files that vanish end all searches', 'searcher: one by one are simply missing', SEARCHER, 'const MAX_LOST = 20;', 'const MAX_LOST = 0;'),
  m('a download that was just started takes no space', 'searcher: has to look at its disks', SEARCHER, 'if (grabbed !== 0) lane.folders = null;', ''),
  m('the disk of the outer folder counts for the inner one', 'condition: something lies in the innermost', CONDITION, 'return folders.sort((a, b) => b.path.length - a.path.length);', 'return folders;'),
  m('a list of downloads without end fills the memory', 'condition: may be long', CONDITION, "      if (++entries > MAX_DOWNLOADS) throw new ArrError('too_large');\n", ''),
  m("a folder without end fills the memory", "condition: a folder may name many", CONDITION, "item: 10_000_000", "item: 50_000_000"),
  m("a drive that says nonsense blocks all folders", "condition: a drive that says nonsense", CONDITION, "(typeof value === 'number' && value >= 0 ? value : null)", "{\n  if (typeof value !== 'number' || value < 0) throw new Error('space');\n  return value;\n}"),
  m('a whole check is overwritten by a single item', 'searcher: a whole check that ends', SCANNER, 'if (state?.library !== before) return false;', 'if (!state) return false;'),
  m('the history grows without end', 'trouble: what is kept on disk', MEMORY, 'const KEEP_SEARCHES = 10_000;', 'const KEEP_SEARCHES = 1_000_000;'),
  m("an app that names other downloads every time fills the disk", "trouble: what an app calls queued", MEMORY, "this.#db.query(TRIM_QUEUED).run({ connection, keep: KEEP_ITEMS });", ""),
  m("data that is locked for a moment ends the program", "trouble: the program goes on if", SEARCHER, "        this.parts.log('search_crashed', { error: String(error) });\n      }\n    }, this.every);", "        this.parts.log('search_crashed', { error: String(error) });\n        throw error;\n      }\n    }, this.every);"),
  m("data that is locked for a moment ends the checks", "trouble: the program goes on if", SCANNER, ".catch((error) => this.log('scan_crashed', { error: String(error) }))", ""),
  m('what was searched long ago is kept for ever', 'trouble: what is kept on disk', MEMORY, 'this.#db.query(TRIM_ATTEMPTS).run({ connection, keep: KEEP_ITEMS });', ''),
  m('with a wrong clock, the program forgets what it has searched', 'trouble: that is years ahead for an hour', MEMORY, 'this.#db.query(TRIM_ATTEMPTS).run({ connection, keep: KEEP_ITEMS });', "this.#db.query('DELETE FROM attempts WHERE connection = ? AND at < ?').run(connection, now - 400 * DAY);"),
  m('with a wrong clock, the program forgets what was in the queue', 'trouble: that is years ahead for an hour', MEMORY, 'this.#db.query(TRIM_QUEUED).run({ connection, keep: KEEP_ITEMS });', "this.#db.query('DELETE FROM queued WHERE connection = ? AND at < ?').run(connection, now - 14 * DAY);"),
  // How a search went
  m('nobody learns that no indexer was asked', 'searcher: that no indexer has seen', SEARCHER, "    if (grabbed === 0 && !(await this.#wasAsked(id, app, search, command.started))) return end('no_indexer', 0);\n", ''),
  m('without an indexer, the waiting time grows', 'searcher: that no indexer has seen', SEARCHER, "      if (outcome === 'no_indexer') store.notAsked(id, search.at);\n", ''),
  m('a search that never ends holds up all others', 'searcher: that fails, vanishes or never ends', SEARCHER, ' || Math.abs(this.now() - search.at) > LONGEST_SEARCH', ''),
  m('a search that has failed holds up all others', 'searcher: that fails, vanishes or never ends', SEARCHER, "if (command.status !== 'completed') return end('failed');", "if (command.status !== 'completed') return null;"),
  m('a search whose answer got lost is sent again', 'trouble: whatever an app answers', SEARCHER, 'const refused = isRefusal(error);', 'const refused = true;'),
  m('what was turned down has to wait', 'trouble: one that was turned down', SEARCHER, 'if (refused) store.refused(row, id, search.ids, attempts);', "if (refused) store.end(row, 'refused');"),
  m('a search goes out although it cannot be noted', 'trouble: ends the searches before they are sent', SEARCHER, 'row = store.begin(id, at, noted);', "try { row = store.begin(id, at, noted); } catch { row = 1; }"),
  m('a full disk is blamed on the app', 'trouble: ends the searches before they are sent', SEARCHER, "result = pauseFor('own_error');", "result = pauseFor('no_answer');"),
  m('a search is not noted before it goes out', 'trouble: wherever the program ends', MEMORY, "        for (const attempt of attempts) this.#remember(connection, attempt);\n", '', "outcome TEXT NOT NULL DEFAULT 'running'", "outcome TEXT NOT NULL DEFAULT 'done'"),
  // Connections
  m('the same app is searched twice under two addresses', 'searcher: to an app that is connected already', LINKS, '      this.#refuseSameKey(input.kind, input.key);\n    };', '    };'),
  m('a deleted connection leaves its titles behind', 'searcher: is deleted even if there is no space', MEMORY, 'PRAGMA secure_delete = ON', 'PRAGMA secure_delete = OFF'),
  m("a deleted connection leaves old copies of its titles behind", "searcher: that is deleted leaves nothing", MEMORY, "      this.#db.run('VACUUM');\n", ""),
  m("without space on the disk, no connection can be deleted", "searcher: is deleted even if there is no space", MEMORY, "      // It needs space on the disk. Without it, the connection is deleted all the same.\n", "      throw new Error('no space');\n"),
  // The page
  m('the stop vanishes if nobody knows what is going on', 'states: the stop is there even if', PAGE, '      shown = turn;\n      showState(now);', '      shown = turn;\n      if (now) showState(now);'),
  m('a stop that did not get through looks as if it had', 'states: the stop is there even if', PAGE, "    showStopFailure();\n    if (error", "    if (error"),
  m("an answer from a proxy counts as a stop", "states: only Retrievarr itself", PAGE, "    if (typeof changed !== 'boolean') throw new Problem('offline');\n", ""),
  m("a page of a proxy counts as an answer", "states: a logout that did not work", SHARED, "?? { error: strange };", "?? {};"),
  m("a stop that worked elsewhere looks as if it had failed", "states: a stop that another device", PAGE, "    if (state.classList.contains('stopped') || state.classList.contains('off')) return;\n", ""),
  m("whoever has to sign in does not learn that the stop failed", "states: whoever is sent to the login", PAGE, "sessionStorage.setItem(STOP_FAILED, 'yes');", ""),
  m("the login does not say that the stop failed", "page: the login says so", 'src/web/public/login.js', "sessionStorage.getItem(STOP_FAILED) &&", "false &&"),
  m("after the login, nobody remembers the failed stop", "states: what went wrong stays", PAGE, "if (sessionStorage.getItem(STOP_FAILED)) showStopFailure();\n", ""),
  m("what went wrong vanishes with the next look", "states: what went wrong stays", PAGE, "    if (button && button.getAttribute('aria-checked') !== 'false') button.after(failureText(text));\n    else", "    if (!button)"),
  m("a look that fails takes away what went wrong", "states: what went wrong stays beside", PAGE, "else if (!isBroken) failures", "else failures"),
  m("what went wrong moves to another app of the same name", "states: what went wrong stays in the right card", PAGE, "card?.dataset.app ?? ", ""),
  m("a list that did not get longer never looks again", "states: a list that could not be made longer", PAGE, "      if (turn === turns) grown = page > 1;\n", ""),
  m("a list that fails late freezes the page that is open by now", "states: a list that fails late", PAGE, "if (turn === turns) grown = page > 1;", "grown = page > 1;"),
  m("a late part of an old list keeps the new one from looking again", "states: a part of the old list", PAGE, "if (turn === turns) grown = page > 1;", "grown = page > 1;"),
  m("a late part of an old list starts the new one again", "states: a part of the old list", PAGE, "      if (turn !== turns) return;\n      if (answer", "      if (answer"),
  m("a late part of a list with another filter starts the new one again", "states: a late part of a list with another filter", PAGE, "async () => void (mine === latest && (await load(true))),", "() => load(true),"),
  m("the note about a list that had to start again is over before it can be read", "states: the note about that", PAGE, "at: Number.POSITIVE_INFINITY };\n        await restart().finally(() => (renewal.at = Date.now()));", "at: Date.now() };\n        await restart();"),
  m("the focus moves to the link of another app with the same name", "states: the same goes for the links", PAGE, "node.getAttribute('href') ?? node.textContent]", "node.textContent]"),
  m("a list that had to start again never looks again", "states: a list that had to start again", PAGE, "        page = 1;\n", "        page = 2;\n"),
  m("the note about a list that had to start again vanishes at once", "states: a list that had to start again", PAGE, "Date.now() - renewal.at < LATER", "Date.now() < renewal.at"),
  m("a list that could not be made longer stays as it is after another tab", "states: a list that could not be made longer", PAGE, "if (!isCurrent() || turn !== turns) return;", "if (!isCurrent() || turn !== turns || (slowly && document.visibilityState !== 'visible')) return;"),
  m("what went wrong is lost if its button is gone at that moment", "states: what went wrong is not lost", PAGE, "if (isOnPage && visit === visits) failures.set", "if (main.contains(button)) failures.set"),
  m("trying again takes away what went wrong", "states: what went wrong is not lost", PAGE, "onclick: () => show({ stay: true }) }, t('retry')", "onclick: () => show() }, t('retry')"),
  m("the focus moves to another app of the same name", "states: the focus stays with the right app", PAGE, "{ class: 'card', 'data-app': connection.id }", "{ class: 'card' }"),
  m("a slow answer to a longer list ends all further looks", "states: a list that could not be made longer", PAGE, "if (slowly && grown) again(true);", "if (slowly && grown) return;"),
  m("a longer list keeps its old dates after a new start", "controls: the plan says why", PAGE, "        grown = false;\n      },\n", "      },\n"),
  m("with a login of the proxy, nobody learns that the stop failed", "states: whoever is sent to the login", SHARED, "response.status === 401 ? 'login_required' : known", "known"),
  m("an error of a proxy is shown as undefined", "states: an error of a proxy", SHARED, "typeof answer.error === 'string' ? answer.error : strange", "answer.error"),
  m("the login praises an emergency stop that nobody can reach", "page: the login does not praise", 'src/web/public/login.js', "error.code === 'not_stored'", "error.code === 'never'"),
  m("what went wrong is lost if the page was filled in the meantime", "states: what went wrong stays", PAGE, "button.isConnected ? button : findPlace(main, place)", "button"),
  m("what went wrong stays on every page", "states: what went wrong stays", PAGE, "    failures.clear();\n", ""),
  m("a failed logout looks like a logout", "states: a logout that did not work", PAGE, "  await call('logout');\n", "  await call('logout').catch(() => undefined);\n"),
  m("an overview without connections never looks again", "states: the overview looks again", PAGE, "    again(true);\n    return [heading(t('overview')), firstSteps()];", "    return [heading(t('overview')), firstSteps()];"),
  m("a late refresh throws a longer list back", "page: the next part of a list", PAGE, "  if (stay && grown) return;\n", ""),
  m("the sign that a stop did not get through vanishes with the next look", "states: the stop is there even if", PAGE, "  if (name === 'stopped' || name === 'off') stopFailure.textContent = '';\n", "  if (now) stopFailure.textContent = '';\n"),
  m("a slow answer hides a stop", "states: a slow answer from before", PAGE, "if (turn > shown) {", "if (turn > 0) {"),
  m("a server that hangs keeps the stop grey", "states: no request waits for ever", 'src/web/public/shared.js', "      signal: AbortSignal.timeout(30_000),\n", ""),
  m("an app that was never read promises a search", "states: an app that was never read", PAGE, "  if (scan.checkedAt === null) return { sign: 'empty', above: t('nextSearch'), big: title(t('scan_waiting')) };\n", ""),
  m("an open overview stays as it is", "states: the overview looks again", PAGE, "  again(!busy);\n", "  if (busy) again();\n"),
  m("an overview that could not be loaded gives up", "states: the overview looks again", PAGE, "    if (name === 'overview') again(true);\n", ""),
  m("an old settings page overwrites newer settings", "page: an old settings page", PAGE, "      if ((await stored()) !== known) throw new Problem('settings_changed');\n", ""),
  m("settings can be saved only once", "page: an old settings page", PAGE, "      known = await stored();\n", ""),
  m('a stop that is not on the disk looks like any other', 'states: a stop that is not on the disk', PAGE, 'now.stopped && !now.stopStored', 'false'),
  m('a break has no words', 'states: each state says what goes on', 'src/web/public/words.js', '  pause_busy: [', '  pause_other: ['),
  m('nobody sees what is left out', 'states: the card also says', PAGE, "    skipped && el('p',", "    false && el('p',"),
  m('nobody is asked about the recycling bin', 'controls: nobody switches the searches on', PAGE, '      !recycleBin &&\n', '      false &&\n'),
  m('a stop takes away what someone was just typing', 'controls: the emergency stop works from every page', PAGE, "['overview', 'plan', 'history', 'hints', 'connections']", "['overview', 'plan', 'history', 'hints', 'connections', 'settings']"),
  m('a long list falls back to its beginning by itself', 'controls: the plan says why', PAGE, '&& !grown ? show', '? show'),
  m('the filter of the history does nothing', 'controls: the history lists', COMMANDS, 'store.searchCount(id, onlyGrabbed);', 'store.searchCount(id);', 'store.searches(id, { onlyGrabbed, offset', 'store.searches(id, { offset'),
  m('a new address switches the searches off without a word', 'controls: a new address switches', PAGE, "          if (switchedOff) tell(t('nowOff'), t('nowOffText', chosen));\n", ''),
  m('vanished files are not shown', 'controls: nothing goes on after', PAGE, '    search.lost > 0 && lossView(app),\n', ''),
  m('the first connection does not show up', 'page: shows the first connection', PAGE, " || opened === 'overview') await show", ') await show'),
  m('an app that was never read gets the all-clear', 'page: claims no result', PAGE, '    if (!app.totals) return noResult(app, again);\n    const own', '    const own'),
  m('a page stays on "no result yet"', 'page: claims no result', PAGE, '  if (isBusy(app)) again();\n', ''),
  m('a refresh rebuilds the page even if nothing is new', 'page: a running check moves', PAGE, 'before.every((node, index) => node.isEqualNode(after[index] ?? null))', 'false'),
  m('a refresh throws the focus back to the top', 'page: a running check moves', PAGE, '  findPlace(main, place)?.focus({ preventScroll: true });\n', ''),
  m('a refresh rebuilds a page opened in the meantime', 'page: a late answer', PAGE, "      if (!isCurrent() || turn !== turns) return;\n", ''),
  m('a late answer rewrites the address', 'page: a late answer', PAGE, '    if (!isCurrent()) return;\n', ''),
  m('a list goes on with entries of another check', 'page: the next part of a list', PAGE, 'if (answer.mark === first.mark) append(answer);', 'if (answer) append(answer);'),
  m('a list goes on with the days of other settings', 'page: the next part of a list', 'src/worker/handlers.ts', '[title, season, episodes], perDay + due)', '[title, season, episodes], due)'),
  m('an episode joins a planned season unnoticed', 'robust: one more episode joins', 'src/worker/handlers.ts', '[title, season, episodes], perDay + due)', '[title, season], perDay + due)'),
  m('every check starts the lists again', 'flow: all pages of a list', 'src/worker/handlers.ts', 'markOf(found, ({ entry }) => entry.id)', 'markOf([scanner.view(connection).checkedAt], String)'),
  m('the login page believes in a login without asking', 'page: half a login', 'src/web/public/login.js', "    await call('session');\n", ''),
  m('a changed form still says that it is saved', 'page: nothing looks saved', 'src/web/public/shared.js', "const oninput = () => void (status.textContent = '');", 'const oninput = () => {};'),
  m('a cancelled connection is created', 'page: while something is being sent', PAGE, "            if (!box.open) return void (await run('connections.delete', { id }));\n", ''),
  m('a window closes while something is being sent', 'page: while something is being sent', PAGE, 'sending = cancel.disabled = on;', 'cancel.disabled = on;'),
  m('the logout leaves the token behind', 'page: ends with the logout', PAGE, "  await call('logout');\n  dropToken();", "  await call('logout');"),
  m('a new password signs out this device as well', 'page: a new password signs this device in', PAGE, '      keepToken(token);\n', ''),
  m('a late refusal signs out a newer login', 'page: a late refusal', 'src/web/public/shared.js', 'if (localStorage.getItem(TOKEN_NAME) === token) dropToken();', 'dropToken();'),
  m("the calendar plans more than the limits allow", "plan: plans no more than the limits", "src/worker/plan.ts", "const planned = Math.min(open, Math.max(perDay - counted.filter(isIn).length, 0), Math.floor(hours * perHour));", "const planned = open;"),
  m("the calendar forgets what was searched today", "plan: plans no more than the limits", "src/worker/plan.ts", "Math.max(perDay - counted.filter(isIn).length, 0)", "perDay"),
  m("the calendar plans more than the limits allow after a search that is not shown", "plan: a search that is not shown", PLAN, "counted.filter(isIn).length", "found.length"),
  m("the calendar plans something for yesterday", "plan: plans no more than the limits", "src/worker/plan.ts", "(end - Math.max(start, now), 0) / HOUR", "(end - start, 0) / HOUR"),
  m("the calendar shows what still has to wait on the first day", "plan: adds what waits on the day", "src/worker/plan.ts", "(waiting[arrived]?.due ?? 0) < end; arrived++) open++;", "true; arrived++) open++;"),
  m("a search at midnight counts for both days", "plan: counts what was searched", "src/worker/plan.ts", "at >= start && at < end", "at >= start && at <= end"),
  m("the countdown stands still", "states: the time that is left", "src/web/public/app.js", "setInterval(() => tick(main, serverNow()), 1000);\n", ""),
  m("every look builds the page again because time has passed", "states: the time that is left", "src/web/public/app.js", "  tick(main, now);\n  tick(fresh, now);\n", ""),
  m("the ring runs over its end", "states: the time that is left", "src/web/public/charts.js", "(until) - Number(from)), 0), 1);", "(until) - Number(from)), 0), 9);"),
  m("a countdown that is over goes below zero", "states: the time that is left", "src/web/public/charts.js", "left > 0 ? duration(left) : t('soon')", "duration(left)"),
  m("what someone has opened closes by itself", "states: what someone has opened", "src/web/public/app.js", "node.open = isOpen.has(nameOf(node));", "node.open = false;"),
  m("something opens in the card of another app", "states: what someone has opened", "src/web/public/app.js", "  return [card?.dataset.app, card && ", "  return [card && "),
  m("the menu shows old numbers", "states: the menu shows", "src/web/public/app.js", "    else link.removeAttribute('data-count');\n", ""),
  m("more was searched than is allowed, and the bar leaves its place", "states: the card also says", "src/web/public/charts.js", "Math.min(used / limit, 1) * 100", "(used / limit) * 100"),
  m("nobody sees that a limit is used up", "states: the card also says", "src/web/public/charts.js", "used >= limit ? 'limit full' : 'limit'", "'limit'"),
  m("a plan that is not going to happen looks like any other", "states: looks different if nothing", "src/web/public/app.js", "isDry: !search.active || now.stopped", "isDry: !search.active"),
  m('a plan looks like any other although files are missing', 'states: looks different if nothing', PAGE, ' || search.lost > 0,', ','),
  m('the calendar never shows a search that was done', 'controls: nobody switches the searches on', COMMANDS, 'store.broughtSince(connection.id, begin)', '[]'),
  m('the overview asks for no calendar', 'controls: nobody switches the searches on', PAGE, 'await look(starts);', 'await look();'),
  m('the calendar shows the searches of all apps', 'searcher: count separately', MEMORY, "WHERE connection = ? AND at >= ? AND outcome", "WHERE ? IS NOT NULL AND at >= ? AND outcome"),
  m('the calendar stands still while the page stays open', 'states: moves on at midnight', PAGE, 'async function overview({ again }) {\n  const starts = dayStarts(serverNow());', 'const always = dayStarts();\nasync function overview({ again }) {\n  const starts = always;'),
  m('an app without a result cannot be switched off', 'states: an app that was never read', PAGE, 'disabled: !active && !totals', 'disabled: !totals'),
  m('nobody explains the emergency stop', 'states: each state says what goes on', PAGE, "    stopped && notice(t('stoppedWhy')),\n", ''),
  m('the page asks the system for the wrong colours', 'theme: without a choice', 'src/web/public/theme.js', '(prefers-color-scheme: dark)', '(prefers-color-scheme: light)'),
  m('a pause looks like nothing', 'states: each state says what goes on', PAGE, "      sign: 'full',", "      sign: 'empty',"),
  m('all cards look alike', 'states: each state says what goes on', PAGE, 'class: `card is-${sign}`', "class: 'card'"),
  m('an old check hides behind a new one', 'states: the page names the oldest check', PAGE, 'Math.min(...checked)', 'Math.max(...checked)'),
  m('the time of the next search moves with every look', 'searcher: allow the next search at a time', SEARCHER, 'const slot = this.#shownSlot(id);', 'const slot = this.#slot(id);'),
  m('something is due, and nobody looks for ten minutes', 'searcher: is not looked at before', SEARCHER, 'Math.min(this.now() + REST, next)', 'this.now() + REST'),
  m('the countdown runs towards a search that does not come', 'states: each state says what goes on', PAGE, 'const isDue = !planned || planned.due > 0;', "const isDue = state !== 'idle';"),
  m('the countdown forgets the limits', 'states: each state says what goes on', PAGE, 'Math.max(planned.dueAgain, next ?? 0)', 'planned.dueAgain'),
  m('the countdown forgets the new releases', 'states: each state says what goes on', PAGE, 'planned.dueAgain && Math.max(planned.dueAgain, next ?? 0)', 'planned.nextDue && Math.max(planned.nextDue, next ?? 0)'),
  m('the countdown knows nothing of the new releases', 'plan: knows the day when', PLAN, 'turns.find((turn) => turn > at) ?? Infinity', 'Infinity'),
  m('the countdown ends when a new episode only joins a season that still waits', 'plan: knows that a new episode joins', PLAN, 'if (then.due.length > 0) return at;', 'if (then.due.length > 0 || at > now) return at;'),
  m('a new episode only counts for itself', 'plan: knows that a new episode joins', PLAN, "kind === 'sonarr' ? entries.filter(joins) : young", 'young'),
  m('other seasons are forgotten in the countdown', 'plan: knows that a new episode joins', PLAN, 'waiting.find((search) => !joins(search))?.due ?? Infinity', 'Infinity'),
  m('the countdown names a date that a season has postponed', 'plan: knows the right moment', PLAN, 'waiting.find((search) => !joins(search))?.due ?? Infinity', 'waiting[0]?.due ?? Infinity'),
  m('new episodes of a huge library hold up the worker', 'robust: does not hold up', PLAN, 'const MOST_LOOKS = 200_000;', 'const MOST_LOOKS = 1_000_000;'),
  m('a date at the end of all dates breaks the overview', 'robust: a date at the very end', 'src/worker/library.ts', 'return Math.abs(ms) <= LAST_DATE ? ms : null;', 'return Number.isNaN(ms) ? null : ms;'),
  m('data that is locked at the wrong moment ends the program', 'searcher: does not end the program', SEARCHER, "      if (result === 'nothing due') next = this.dueAgain(id) ?? Infinity;\n", '', "    lane.step = null;\n    if (!result ||", "    lane.step = null;\n    if (result === 'nothing due') next = this.dueAgain(id) ?? Infinity;\n    if (!result ||"),
  m('the calendar forgets what counts for the limits without being shown', 'searcher: plans less for today', COMMANDS, 'store.searchTimes(connection.id, Date.now()), plan', '[], plan'),
  m('the calendar only counts what it shows', 'searcher: plans less for today', COMMANDS, 'store.searchTimes(connection.id, Date.now()), plan', 'store.broughtSince(connection.id, begin).map(({ at }) => at), plan'),
  m('nobody tells the page when something is due again', 'searcher: names the moment when', COMMANDS, 'due.length > 0 ? null : searcher.dueAgain(connection.id, plan)', 'null'),
  m('the focus is lost when a number changes', 'states: the focus stays on a link', PAGE, "node.getAttribute('href') ?? node.textContent]", "node.getAttribute('href'), node.textContent]"),
  m('an error stays beside a switch that has worked', 'states: an error at the switch', PAGE, " && button.getAttribute('aria-checked') !== 'false'", ''),
  m('the countdown believes the clock of the device', 'states: a countdown goes by the clock', WORDS, 'Date.now() + ahead;', 'Date.now();'),
  m('the countdown jumps back to the clock of the device after a second', 'states: a countdown goes by the clock', PAGE, 'setInterval(() => tick(main, serverNow()), 1000);', 'setInterval(() => tick(main, Date.now()), 1000);'),
  m('only a server that is ahead counts', 'states: a countdown goes by the clock', WORDS, 'ahead < least - 2000 || ahead > most + 2000', 'ahead < least - 2000'),
  m('clocks that fit together again leave a rest behind', 'states: a countdown goes by the clock', WORDS, 'least > 2000 || most < -2000 ? (least + most) / 2 : 0;', '(least + most) / 2;'),
  m('what has passed goes by another clock than what comes', 'states: a countdown goes by the clock', WORDS, 'dateTime.format(here(time))', 'dateTime.format(time)'),
  m('an old error keeps a page that does not understand the answers', 'states: a page that does not understand', PAGE, '    if (!(error instanceof Problem)) failures.clear();\n', ''),
  m('what gets its turn while the plan is made is forgotten', 'searcher: is not forgotten if it gets', SEARCHER, 'store.settings(), plan.at, this.memory(id), plan)', 'store.settings(), this.now(), this.memory(id), plan)'),
  m('a slow answer moves the countdown', 'states: a countdown goes by the clock', WORDS, 'if (ahead < least - 2000 || ahead > most + 2000) ahead', 'ahead'),
  m('a time of day does not fit to the clock on the wall', 'states: a countdown goes by the clock', WORDS, 'const here = (time) => time - ahead;', 'const here = (time) => time;'),
  m('a new check seems to be a day old', 'states: a countdown goes by the clock', WORDS, 'const passed = serverNow() - time;', 'const passed = Date.now() - time;'),
  m('the calendar begins with the day of the device', 'states: begins with the day that it is', PAGE, 'dayStarts(serverNow())', 'dayStarts()'),
  m('an old page stays open after an update', 'states: a page that is still open', PAGE, 'if (version !== current && !isInUse)', 'if (false)'),
  m('a page from the middle of an update stays open', 'states: a page that was opened in the middle', PAGE, "    version ||= 'unknown';\n", ''),
  m('an update closes a question that is open', 'states: a page that is still open', PAGE, " || document.querySelector('dialog')", ''),
  m('an update hides that a stop did not get through', 'states: a page that is still open', PAGE, ' || stopFailure.textContent;', ';'),
  m('an update hides what went wrong at a switch', 'states: a page that is still open', PAGE, ' || failures.size > 0', ''),
  m('an update does not wait for the answer to a click', 'states: a page that is still open', PAGE, ' || clicks > 0', ''),
  m('an update throws someone out of a long list', 'states: an update does not throw anyone', PAGE, '|| grown || clicks', '|| clicks'),
  m('the settings name a pace that the worker does not keep', 'states: the settings name the pace', WORDS, 'Math.floor(60 / perHour)', 'Math.round(60 / perHour)'),
  m('every key in the settings writes all texts anew', 'page: the settings follow at once', PAGE, 'void (node.textContent !== text && (node.textContent = text))', 'void (node.textContent = text)'),
  m('only the English settings name a wrong pace', 'states: in both languages', WORDS, 'one every ${apart(perHour).minutes} minutes', 'one every ${perHour} minutes'),
  m('the settings name a rounded pace as if it were exact', 'states: the settings name the pace', WORDS, 'exact: 60 % perHour === 0', 'exact: true'),
  m('the pace in the settings stays the old one', 'page: the settings follow at once', PAGE, "  node.addEventListener('input', update);\n", ''),
  m('the settings name a pace for a number that cannot be saved', 'page: the settings follow at once', PAGE, "isAllowed ? t('pace', perHour) : ''", "t('pace', perHour)"),
  m('nobody on a phone learns about the hints', 'states: the menu shows', PAGE, "hintCount > 0 && el('p', { class: 'narrow' }", "false && el('p', { class: 'narrow' }"),
  m("a day of the calendar has 24 hours", "states: begins every day at midnight", "src/web/public/charts.js", "new Date(now.getFullYear(), now.getMonth(), now.getDate() + index - SPAN).getTime()", "new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() + (index - SPAN) * 86_400_000"),
  m("a library is at its target although something is left", "states: says how far a library is", "src/web/public/words.js", "Math.floor((part * 100) / all) / 100", "Math.round((part * 100) / all) / 100"),
  m("a card says the same thing twice", "states: nothing is said twice", "src/web/public/app.js", "!passes && !isSaid && soft(...reason)", "!passes && soft(...reason)"),
  m("whoever has to act has to click first", "states: each state says what goes on", "src/web/public/app.js", "code === 'queue_full' || code === 'busy'];", "code !== 'files_lost'];"),
  m("the stop is only one reason among others", "states: each state says what goes on", "src/web/public/app.js", "  if (stopped) return { sign: 'empty', above: t('isStopped'), big: t('noSearches') };\n", ""),
  m("the switch turns the searches on without the password", "controls: nobody switches the searches on", "src/web/public/app.js", "active ? attempt(switchOff) : () => switchOn(app, now)", "active ? attempt(switchOff) : attempt(() => run('search.on', { connection: id, withoutRecycleBin: true }))"),
  m("the choice between light and dark does nothing", "theme: a choice counts more", "src/web/public/theme.js", "chosen === 'light' || chosen === 'dark' ? chosen : ", ""),
  m("the page stays light when the system gets dark", "theme: without a choice", "src/web/public/theme.js", "  system.addEventListener('change', apply);\n", ""),
  m("a choice only counts after a new start", "theme: the choice is made", "src/web/public/app.js", "  window.dispatchEvent(new Event('storage'));\n", ""),
  m("nobody sees which colours are chosen", "theme: the choice is made", "src/web/public/app.js", "window.addEventListener('storage', showTheme);\n", ""),
  m("the page is white for a moment in a dark room", "theme: every page decides", "src/web/public/app.html", "<script src=\"/theme.js\"></script>", "<script src=\"/theme.js\" defer></script>"),
  m('a search that was turned down stands in the calendar', 'trouble: 400: refused', MEMORY, " AND outcome <> 'refused'`,", '`,'),
  m('what went wrong moves to another card with the same name', 'states: what went wrong stays in the right card', PAGE, "{ class: `card is-${sign}`, 'data-app': id }", "{ class: `card is-${sign}` }"),
  // Containers
  m('a container runs as root', 'container: has the role of its user', BOX, "export function ownRole(): Role {\n  refuseRoot();", 'export function ownRole(): Role {'),
  m('any user may be the page', 'container: has the role of its user', BOX, '  if (role && group === GROUP) return role;', "  if (me !== 0 && group === GROUP) return role ?? 'web';"),
  m('page and worker are the same user', 'container: has the role of its user', BOX, 'worker: 47382 };', 'worker: 47381 };'),
  m('the places in the container can be moved', 'container: has fixed places', BOX, 'if (env[name]?.trim() && !FREE[role].includes(name))', 'if (false)'),
  m('an empty field in Unraid stops the start', 'container: has fixed places', BOX, 'if (env[name]?.trim() && ', 'if (env[name] !== undefined && '),
  m('the page in the container cannot be reached', 'container: has fixed places', BOX, "RETRIEVARR_HOST: '0.0.0.0'", "RETRIEVARR_HOST: '127.0.0.1'"),
  m('the page may have the secret', 'container: does not start without its folders', BOX, "if (role === 'web' && has(places.secret))", 'if (false)'),
  m('a single file of the secret goes unnoticed', 'container: does not start without its folders', BOX, "path === place || path.startsWith(`${place}/`)", 'path === place'),
  m('data without a folder on the server is lost', 'container: does not start without its folders', BOX, 'if (!mounted.includes(place))', 'if (false)'),
  m('the secret is lost with the next update', 'container: does not start without its folders', BOX, "...(role === 'worker' ? [places.secret] : [])]) {", ']) {'),
  m('a file system that can be written counts as protected', 'container: says which of its protections', BOX, "root?.[5]?.split(',').includes('ro')", "root?.[5]?.includes('ro')"),
  m('capabilities that are left go unnoticed', 'container: says which of its protections', BOX, "/^0+$/.test(valueOf('CapBnd') ?? '')", "/^0+$/.test(valueOf('CapEff') ?? '0')"),
  m('a missing no-new-privileges goes unnoticed', 'container: says which of its protections', BOX, "valueOf('NoNewPrivs') === '1'", "valueOf('NoNewPrivs') !== ''"),
  m('a new folder that is open stops the start', 'container: starts with a new folder', BOX, "(existing.length > 0 && judgeRights(folder, me) !== 'fine')", "judgeRights(folder, me) !== 'fine'"),
  m('files of others stop the start', 'container: starts with a new folder', BOX, '.filter((name) => name.startsWith(file))', ''),
  m('a folder of another user is used', 'container: names the command', BOX, 'if (folder.uid !== me || ', 'if ('),
  m('the repair gives the folder to the wrong one', 'container: names the command', BOX, 'const owner = `${USERS[role]}:', 'const owner = `${USERS.web}:'),
  m('the repair hands the folder of the worker to the page', 'container: never offers to take', BOX, 'if (folder.uid === USERS[other])', 'if (false)'),
  m('a database that was open is used again', 'container: stops at every single file', BOX, "if (verdict !== 'fine') stop(path);", ''),
  m('a secret that was open is used again', 'container: stops at every single file', BOX, "...(role === 'worker' ? [{ place: places.secret, file: FILES.secret as string }] : [])", ''),
  m('nobody is told that others could read the data', 'container: stops at every single file', BOX, 'const isNew = names?.length === 0;', 'const isNew = true;'),
  m('a side file that is gone ends the program', 'container: does not stumble', BOX, "if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;", ''),
  m('a program goes on after a failed check', 'container: ends as soon as a check fails', BOX, '      end();\n', ''),
  m('a failed check ends the program again and again', 'container: ends as soon as a check fails', BOX, "      clearInterval(timer);\n      print(", '      print('),
  m('a worker that is gone counts as healthy', 'container: is told apart', BOX, '  } catch {\n    return false;\n  }\n}\n\nconst HELP', '  } catch {\n    return true;\n  }\n}\n\nconst HELP'),
  m('a worker with a wrong group cannot be reached by the page', 'container: has the role of its user', BOX, 'if (role && group === GROUP) return role;', 'if (role) return role;'),
  m('the repair takes over a folder with foreign things', 'container: takes a folder with foreign things', BOX, 'if (names && names.length > 0 && existing.length === 0)', 'if (false)'),
  m('the repair changes everything below the folder', 'container: names the command', BOX, ' -maxdepth 1 ! -type l', ''),
  m('a folder that shows nothing counts as new', 'container: does not call a folder new', BOX, '  } catch {\n    return null;', '  } catch {\n    return [];'),
  m('a worker goes on although the page cannot get to it', 'container: of the worker ends', BOX, "  if (role === 'worker') checkWay(places);\n", ''),
  m('a way that is closed to the page counts as open', 'container: of the worker ends', BOX, '(mode & 0o777) === 0o710', '(mode & 0o022) === 0'),
  m('the wrong group on the way goes unnoticed', 'container: of the worker ends', BOX, ' && gid === GROUP && (mode', ' && (mode'),
  m('a proxy makes the page look ill', 'container: is told apart', BOX, '  keepRequestsPrivate();\n', ''),
  m('a stop during the start is lost', 'container: can be stopped while', 'src/shared/boot.ts', "    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);\n    running = await start();\n", "    running = await start();\n    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, stop);\n"),
  m('a container starts with any word', 'container: refuses to start with anything', BOX, "if (more.length > 0 || !['web', 'worker', 'health', 'reset-login'].includes(word ?? ''))", "if (!['web', 'worker', 'health', 'reset-login'].includes(word ?? ''))"),
  m('the log names an address that leads nowhere', 'container: does not call its own address', 'src/web/net.ts', "host === '0.0.0.0' || host === '::'", "host === '0.0.0.0'"),
  m('the page trusts a folder of its own', 'container: meet in the folder', CLIENT, 'requireFolderOf(dirname(this.socket), this.workerUser);', 'requireFolderOf(dirname(this.socket));'),
  m('the page trusts a folder that others can change', 'container: meet in the folder', GUARD, 'if ((mode & 0o022) !== 0)', 'if ((mode & 0o002) !== 0)'),
  m('the worker starts in a folder of someone else', 'container: the worker opens no socket', SOCKET, '  requireFolderOf(dirname(socket));\n  clearOldSocket(socket);', '  clearOldSocket(socket);'),
  m('a page of another version can change something', 'container: with different versions', SOCKET, 'if (!isSameVersion && command !== FOR_EVERY_VERSION) throw new OtherVersion();', ''),
  m('the emergency stop needs the same version', 'container: with different versions', SOCKET, 'if (!isSameVersion && command !== FOR_EVERY_VERSION)', 'if (!isSameVersion)'),
  m('another version looks like a worker that is gone', 'container: with different versions', CLIENT, '    if (status === OTHER_VERSION) throw new OtherWorkerVersion();\n', ''),
  m('a second worker takes over the socket', 'container: are impossible', 'src/worker/main.ts', '  await requireFreeSocket(config.socket);\n', ''),
  m('a worker that hangs counts as gone', 'container: one that hangs', SOCKET, "  throw new StartError(`Another worker", "  if (patience > 0) return;\n  throw new StartError(`Another worker"),
  m('a worker cannot start again after a crash', 'container: one that hangs', SOCKET, '    if (nobodyListens(error)) return;\n', ''),
  m('a worker cannot start again after a crash on Linux', 'container: a socket left over', SOCKET, '(ECONNREFUSED|', '('),
  m('a worker that nobody can stop any more goes on', 'container: if it happens all the same', SOCKET, '        leave();\n', ''),
  m('a system that says nothing ends the worker', 'container: if it happens all the same', SOCKET, 'if (own === null || found === null || found === own) return;', 'if (found === own) return;'),
  // The image
  // Without the checksums from the Dockerfile: Dependabot changes them there, but not here.
  m('the image is built on any Bun', 'image: is built from fixed parts', 'Dockerfile', '-distroless@sha256:', '-distroless AS bun\n#'),
  m('the image keeps the old libraries of the system', 'image: is built from fixed parts', 'Dockerfile', 'FROM gcr.io/distroless/base-nossl-debian13@sha256:', 'FROM bun\n#'),
  m('the version of Bun stands in a second place', 'image: and all checks use the same Bun', BUN, 'version=${BASH_REMATCH[1]}', 'version=1.4.5'),
  m('any Bun fits the Dockerfile', 'image: and all checks use the same Bun', BUN, '-distroless@sha256:[0-9a-f]{64} AS', '-distroless.* AS'),
  m('nobody looks who signed the checksum of Bun', 'image: and all checks use the same Bun', BUN, 'gpgv --keyring ./oven.gpg --output signed.txt SHASUMS256.txt.asc', 'cp SHASUMS256.txt.asc signed.txt'),
  m('a wrong signature of Bun is no reason to stop', 'image: and all checks use the same Bun', BUN, 'signed.txt SHASUMS256.txt.asc\n', 'signed.txt SHASUMS256.txt.asc || true\n'),
  m('the step that gets Bun goes on after an error', 'image: and all checks use the same Bun', BUN, "      shell: bash\n      run: | #", "      shell: bash {0}\n      run: | #"),
  m('the checksum of Bun is not compared', 'image: and all checks use the same Bun', BUN, ' | sha256sum --check --strict', ''),
  m('Bun is loaded again after it was checked', 'image: and all checks use the same Bun', BUN, '        mv "$name/$program" .\n', '        curl --location --output "$name/$program" https://example.org\n        mv "$name/$program" .\n'),
  m('an older Bun passes as a new one', 'image: and all checks use the same Bun', BUN, 'found=$("$folder/bun" --revision)', 'found=$version'),
  m('a preview of Bun passes as the finished version', 'image: and all checks use the same Bun', BUN, '"$folder/bun" --revision', '"$folder/bun" --version'),
  m('nobody compares Bun with the one in its image', 'image: and all checks use the same Bun', BUN, '          cmp "$program" from-image\n', ''),
  m('a link in the image of Bun leads to the file it is compared with', 'image: and all checks use the same Bun', BUN, 'docker cp --follow-link ', 'docker cp '),
  m('Bun runs before it was compared with the one in its image', 'image: and all checks use the same Bun', BUN, '        if [ "$COMPARE" = true ]; then\n', '        "$folder/bun" --revision\n        if [ "$COMPARE" = true ]; then\n'),
  m('the image is built without that comparison', 'image: is only built after its Bun', '.github/workflows/checks.yml', 'compare-with-image: true', 'compare-with-image: false'),
  m('the image is checked with a Bun that nobody has checked', 'image: is only built after its Bun', '.github/workflows/checks.yml', '      - uses: ./.github/actions/bun\n        with:\n          compare-with-image: true\n', '      - uses: oven-sh/setup-bun@v2\n'),
  m('the step that gets Bun is told to go on after an error', 'image: and all checks use the same Bun', BUN, '        mkdir "$folder"\n', '        mkdir "$folder"\n        set -u +e\n'),
  m('a further step replaces the Bun that was checked', 'image: and all checks use the same Bun', BUN, '    # Fails if package.json', '    - shell: bash\n      run: curl --location --output "$RUNNER_TEMP/bun/bun" https://example.org\n    # Fails if package.json'),
  m('a foreign program builds the image', 'image: is built from fixed parts', 'Dockerfile', '# One image for both containers.', '# syntax=example.org/build\n# One image for both containers.'),
  m('the image contains a second Bun that is found first', 'image: is built from fixed parts', 'Dockerfile', '\nWORKDIR /app\n', '\nCOPY --chown=0:0 --chmod=755 src/bun /usr/local/sbin/bun\nWORKDIR /app\n'),
  m('the key of the makers of Bun is exchanged', 'image: knows the makers of Bun', '.github/actions/bun/oven.asc', 'mDMEY9GQFhYJKwYBBAHaRw8BAQdAkppA', 'mDMEY9GQFhYJKwYBBAHaRw8BAQdAkppB'),
  m('a second key counts as well', 'image: knows the makers of Bun', '.github/actions/bun/oven.asc', '-----END PGP PUBLIC KEY BLOCK-----', '-----END PGP PUBLIC KEY BLOCK-----\n-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nAAAA\n-----END PGP PUBLIC KEY BLOCK-----'),
  m('the image contains whatever lies around', 'image: contains only the program', '.dockerignore', '\n*\n', '\n'),
  m('the image starts as root', 'image: contains only the program', 'Dockerfile', '\nUSER 47381:47380', ''),
  m('everyone can open the volume of the secret', 'image: prepares the two volumes', 'Dockerfile', "['/secret', 0o700]", "['/secret', 0o755]"),
  m('a typing error loads a package from the internet', 'image: loads no packages', 'docker/bunfig.toml', 'auto = "disable"', 'auto = "fallback"'),
  m('compose.yaml forgets a protection', 'image: are all in compose.yaml', 'compose.yaml', '    user: "47382:47380"\n    read_only: true\n', '    user: "47382:47380"\n'),
  m('compose.yaml gives the secret to the page', 'image: are all in compose.yaml', 'compose.yaml', '      - run:/run/retrievarr:ro\n', '      - run:/run/retrievarr:ro\n      - secret:/secret\n'),
  m('a template forgets a protection', 'image: are all in the templates', 'unraid/retrievarr-worker.xml', ' --cap-drop=ALL', ''),
  m('a template mounts both folders of the data', 'image: are all in the templates', 'unraid/retrievarr.xml', 'appdata/retrievarr/web</Config>', 'appdata/retrievarr</Config>'),
  m('a failed check of the image does not block the merge', 'image: no check can fail', '.github/workflows/checks.yml', 'simulation, image, secrets', 'simulation, secrets'),
  m('after a failure, the last job is skipped', 'image: no check can fail', '.github/workflows/checks.yml', '    if: always()\n', ''),
  m('any result counts as passed', 'image: no check can fail', '.github/workflows/checks.yml', 'all(.[]; .result == "success")', 'true'),
  m('a check may fail', 'image: no check can fail', '.github/workflows/checks.yml', '  image-scan:\n', '  image-scan:\n    continue-on-error: true\n'),
  m('an image is published without a person', 'image: only one job may publish', '.github/workflows/release.yml', '    environment: release\n', ''),
  m('an image is published before the checks are through', 'image: only one job may publish', '.github/workflows/release.yml', 'needs: [checks, ready]', 'needs: [ready]'),
];

const work = mkdtempSync(join(tmpdir(), 'rtv-prove-'));

type Result = { failed: string } | { broken: string } | 'passed';

async function runIn(dir: string, test: string): Promise<Result> {
  const [file, name] = test.split(': ');
  // Long enough for a slow computer: a test that only ran out of time would look as if it had noticed the mistake.
  const run = Bun.spawn([process.execPath, 'test', '--bail', '--timeout', '60000', ...(name ? ['-t', name] : []), `test/${file}.test.ts`], {
    cwd: dir,
    // A test that fails does not clean up behind itself. This way its folders go together with the copy.
    env: { ...process.env, TEMP: work, TMP: work, TMPDIR: work },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const output = (await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text()])).join('\n');
  if ((await run.exited) === 0) return 'passed';
  const failed = /^\(fail\) (.*?)(?: \[[\d.]+ms\])?$/m.exec(output)?.[1];
  return failed ? { failed } : { broken: output.slice(-300) };
}

function copy(name: string): string {
  const dir = join(work, name);
  cpSync(PROJECT, dir, { recursive: true, filter: (path) => !/[\\/](node_modules|data|\.git)$/.test(path) });
  return dir;
}

/** Windows sometimes keeps a folder locked for a while. That says nothing about the tests, so it must not end the check. */
async function tidy(dir: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try {
      return rmSync(dir, { recursive: true, force: true });
    } catch {
      await Bun.sleep(500);
    }
  }
  console.log(`Could not be deleted: ${dir}`);
}

/** Several at once, but not so many that they get in each other's way. */
async function forEach<T>(items: readonly T[], work: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    for (let index = next++; index < items.length; index = next++) await work(items[index] as T, index);
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}

/** Test files or parts of a description. Without any, everything is checked. With --part=2/4, only every fourth one. */
const [part = 1, parts = 1] = (process.argv.find((word) => /^--part=\d+\/\d+$/.test(word)) ?? '1/1').replace('--part=', '').split('/').map(Number);
const only = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const chosen = MISTAKES.filter(({ what, test }) => only.length === 0 || only.some((word) => test.split(': ')[0] === word || what.includes(word))).filter(
  (_, index) => index % parts === part - 1,
);
// A wrong number would check nothing and look like a success.
if (chosen.length === 0) {
  console.log('Nothing to check: no mistake fits this choice.');
  process.exit(1);
}
let bad = 0;

/** The original text with the mistake in it. Null if the place looks different by now. */
function withMistake({ file, changes }: Mistake): string | null {
  let source = readFileSync(join(PROJECT, file), 'utf8').replaceAll('\r\n', '\n');
  for (let i = 0; i < changes.length; i += 2) {
    const [from, to] = [changes[i] as string, changes[i + 1] as string];
    if (source.split(from).length !== 2) return null;
    source = source.replace(from, () => to);
  }
  return source;
}
// Known at once, while all the rest takes minutes.
for (const mistake of chosen.filter((one) => withMistake(one) === null)) {
  bad++;
  console.log(`OUTDATED  ${mistake.what}  ->  ${mistake.file}`);
}
if (bad > 0) process.exit(1);

await forEach([...new Set(chosen.map(({ test }) => test))], async (test) => {
  const result = await runIn(PROJECT, test);
  if (result === 'passed') return;
  bad++;
  console.log(`Fails without any change: ${test}  ->  ${'failed' in result ? result.failed : result.broken}`);
});
if (bad > 0) process.exit(1);

await forEach(chosen, async (mistake, index) => {
  const { what, test, file } = mistake;
  const dir = copy(String(index));
  writeFileSync(join(dir, file), withMistake(mistake) ?? '');
  const result = await runIn(dir, test);
  if (typeof result === 'object' && 'failed' in result) console.log(`noticed   ${what}  ->  ${result.failed}`);
  else {
    bad++;
    // A program that does not even start proves nothing about the test.
    console.log(result === 'passed' ? `MISSED    ${what}  ->  ${test}, ${file}` : `BROKEN    ${what}  ->  ${test}, ${file}\n${result.broken}`);
  }
  await tidy(dir);
});
await tidy(work);
console.log(`\n${chosen.length - bad} of ${chosen.length} mistakes were noticed.`);
process.exit(bad > 0 ? 1 : 0);
