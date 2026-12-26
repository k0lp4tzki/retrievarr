# Doubt: Keys

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:42 (CET) |
| Runtime | 20 min |
| of which thinking | 8 min |
| Answers / tool calls | 33 / 67 |
| Output tokens | 97,686 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered. TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the
browser. Two processes: src/web (page, account, sessions) and src/worker (connections, encrypted API keys,
reads the apps), talking through a socket file with a fixed command list in src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde3-keys
Put scripts into <workspace>/runde3-keys/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr
servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "A blank before or after a key in the address field gets past key_misplaced, and the key goes to
  the name lookup",
  "severity": "medium",
  "file": "src/worker/connections.ts",
  "line": 26,
  "scenario": "Someone adds an app, and the address field still holds the key of the other app (for example
  copied by double-click, so with a blank at the end), while a different key is in the key field. The page
  trims name and key but not the address (src/web/public/app.js:513-514). refuseMisplaced looks at the raw
  text, where the pattern only accepts the start, the end, '/' or ':' around the 32 digits. cleanAddress trims
  afterwards, so the bare key becomes the host name and is looked up. It should be refused before the lookup,
  as SICHERHEITSKONZEPT.md:80 promises ('lehnt Retrievarr die Eingabe ab, bevor es die Adresse nachschlägt').
  If the same key is in both fields, it is caught.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/misplaced.test.ts runs the whole program with a recorder in place of node:dns lookup, so
  nothing left the computer. Another key as the address: 'plain -> key_misplaced, looked up: -'. But 'blank
  after', 'blank before', 'tab after', 'newline after', 'nbsp after', 'KEY?' and 'KEY#' -> 'no_contact, looked
  up: <KEY>'. scratch/misplaced2.test.ts (probe that accepts everything): 'KEY.', '\"KEY\"', 'KEY,',
  'apikey=KEY', 'KEY.local' and 'http://10.0.0.5:7878/KEY ' also pass and are stored readably in worker.db.",
  "fix": "Call cleanAddress first and check its result as well: refuse if a host label or a path segment
  consists of 32 hexadecimal digits once surrounding punctuation is removed. Also trim url in app.js. Add the
  case with a blank to test/secrets.test.ts."
 },
 {
  "title": "Neither document says that the key travels unencrypted to Radarr/Sonarr at every check when the
  address starts with http",
  "severity": "medium",
  "file": "SICHERHEITSKONZEPT.md",
  "line": 81,
  "scenario": "Radarr runs on another device and is entered as 10.0.0.5:7878, as the placeholder suggests.
  cleanAddress adds http:// (src/shared/address.ts:13). From then on the stored key goes readably through the
  home network with every request of every check, at least every six hours. An infected device in the home
  network, which section 1 names as an attacker, can read it. The text says 'Ohne HTTPS ist er in diesem
  Moment im Netzwerk lesbar', and README.md:56 says 'beim Eingeben'. Both speak only of the way from the
  browser and suggest a single moment. The warning in the form also only concerns the page itself. A public
  name typed without https:// gets the key in clear text at the very first attempt, even if that server would
  redirect to https.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/wire.test.ts: typed '127.0.0.1:59264', stored as 'http://127.0.0.1:59264'. Raw bytes
  received by a plain TCP server during the next check: 'GET /api/v3/system/status HTTP/1.1 ... X-Api-Key:
  <THE STORED KEY>'. Neither SICHERHEITSKONZEPT.md nor README.md mentions this leg.",
  "fix": "Add it to the known limits in section 11 and to 'Wo der API-Key liegt': with an http address on
  another device, the key is readable in the network at every check. Use https or run Retrievarr on the same
  device. Show a short note in the form when the address is http and not this computer."
 },
 {
  "title": "'So kann niemand einen gespeicherten Key an einen fremden Server umleiten' is false, and the known
  limit on the name service leaves out that the key is handed over",
  "severity": "medium",
  "file": "README.md",
  "line": 35,
  "scenario": "The key is bound to the text of the address, not to the server behind it. If another device
  takes over the name (router, DNS, DHCP) or the IP address, the worker sends it the stored key in the header
  at the next check. SICHERHEITSKONZEPT.md:140 describes only a visit to a blocked address as the consequence
  and ends with 'Von deren Antwort erfährt niemand etwas'. Whoever controls the name service of an http
  address actually gets the key itself. The last sentence also contradicts line 139: for stored connections
  the page names the reason (401/403 becomes key_rejected, a closed port becomes unreachable).",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/wire.test.ts: connection stored, real server stopped, a foreign server started at the same
  address, scan.start. The foreign server received the stored key: 'contains the stored key in clear text:
  true'. With https and an unknown certificate no request arrives (scratch/more.test.ts D: 'requests that
  arrived: 0'), so https does protect.",
  "fix": "README: 'So kann niemand über die Seite einen gespeicherten Key an eine andere Adresse umleiten.'
  Section 11: whoever controls the name service or takes over the address of the app receives the key with an
  http address; https prevents that. Correct the last sentence of line 140."
 },
 {
  "title": "Closing the demo window leaves the database and its secret side by side in the temporary folder,
  including a key entered by hand",
  "severity": "medium",
  "file": "dev/demo.ts",
  "line": 44,
  "scenario": "The demo invites the user to connect an app by hand, and nothing prevents a real Radarr. The
  user then closes the console window with the X. Cleaning up only happens after 'await program.exited', so it
  never runs. retrievarr-demo-* stays in TEMP with data/worker and secret/master.key together, and whoever
  reads this one folder can read the key. The comment in line 3 promises 'All data is deleted at the end'.
  With Ctrl+C the folder does disappear.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/close.ts started dev/demo.ts in its own hidden console, connected an additional app and
  closed the window. Left behind: [Sentence about the computer removed.] Opened using only this folder: 'x
  http://127.0.0.1:57527 opened with the secret beside it: YES, the key of the app connected by hand'. It has
  already happened on this computer: [Sentence about the computer removed.]
  "fix": "At the start of the demo, remove older retrievarr-demo-* folders and also clean up on SIGHUP. State
  on the screen that only the invented apps belong in the demo."
 },
 {
  "title": "Deleted and replaced keys stay in worker.db-wal, on Windows even after Ctrl+C and a restart",
  "severity": "low",
  "file": "src/worker/store.ts",
  "line": 59,
  "scenario": "The user deletes a connection. The page says 'Retrievarr vergisst Adresse, API-Key und
  Ergebnis' (src/web/public/words.js:206). secure_delete only cleans the new page; the old pages stay in the
  WAL file until an orderly close. On Windows that does not happen when the program is ended in the usual way,
  because start.ts ends the worker hard. Whoever later gets the data folder and the secret can still open the
  deleted key. It is encrypted, so this only matters together with the secret.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/wal.ts: 'running, after deleting: worker.db-wal, old sealed keys found: 2 of 2'. After a
  hard end and during the next run still '2 of 2'; after an orderly close 0. scratch/ctrlc.ts (real Ctrl+C in
  its own console, three rounds): worker.db-wal left behind each time. scratch/open-left.ts: 'connections in
  the database: 0, deleted ones found in the WAL: 1, opened with the secret: 53a4… (32 characters)'.",
  "fix": "Run PRAGMA wal_checkpoint(TRUNCATE) after add, replace and remove, and once when opening. Tested in
  scratch/more.test.ts G: afterwards the deleted sealed key is in no file any more."
 },
 {
  "title": "A long own key in the name field is not recognised, because the field cuts it off at 40
  characters",
  "severity": "low",
  "file": "src/worker/connections.ts",
  "line": 25,
  "scenario": "Keys of up to 128 characters are accepted, but the name field allows 40 (app.js:483). Someone
  with a self-chosen key of 48 letters and digits pastes it into the name field by mistake and then into the
  key field. The browser cuts the name to 40 characters. 'typed.includes(key)' is then false and the pattern
  for 32 hexadecimal digits does not match. 40 of 48 characters end up readable in both databases, the log,
  the event list and the page. Keys of another app that are not 32 hexadecimal digits are not recognised in
  the name either. The sentence 'Steht dort versehentlich ein Key, lehnt Retrievarr die Eingabe ab'
  (SICHERHEITSKONZEPT.md:80) is therefore too absolute.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/cut.test.ts: 'key has 48 characters, answer: 200'; '40 of 48 characters readable in:
  worker.db true | web.db true | log true | event list true | page (overview) true'.
  scratch/misplaced2.test.ts: another app's 20-character key as the name is 'STORED, readable in files:
  true'.",
  "fix": "Also refuse when the key contains the name, or when both share a run of 12 or more characters. State
  in the document that only the usual keys with 32 hexadecimal digits and the key typed at the same time are
  recognised."
 },
 {
  "title": "The check 'secret outside of the data folder' compares only text and lets a secret inside it
  pass",
  "severity": "low",
  "file": "src/shared/config.ts",
  "line": 88,
  "scenario": "The data folder is given through a link (symlink or junction) and the secret by its real path,
  or the file or folder name begins with two dots. The program starts and writes the secret into the data
  folder, so a copy of that folder is enough to read the keys. SICHERHEITSKONZEPT.md:78 says 'Liegt es im
  Datenordner, startet das Programm nicht'.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/place.ts: 'inside (control): refused', but 'data through a link, secret by its real path:
  ACCEPTED', 'data by its real path, secret through the link: ACCEPTED', 'name begins with two dots:
  ACCEPTED'. scratch/inside.ts with the real worker: 'worker started ... secret written: true'; the data
  folder then contains [\"..secret\", \"master.key\", \"worker\"].",
  "fix": "Resolve both paths with realpathSync (for missing parts, the nearest existing parent) and treat only
  fromData === '..' or a start with '..' plus the separator as outside."
 },
 {
  "title": "The secret does not always lie outside of the project folder, and a backup of the user profile
  contains both",
  "severity": "low",
  "file": "README.md",
  "line": 31,
  "scenario": "1. Someone clones the project to ~/.retrievarr, a common place for such tools. Then
  ~/.retrievarr/master.key lies in the project folder next to data/, and a copy of the project folder contains
  both. The README says 'also weder im Datenordner noch im Projektordner. Eine Kopie davon genügt deshalb
  nicht', and SICHERHEITSKONZEPT.md:78 says the same. 2. README.md:71 advises Windows users to put the folder
  into the user profile, where the secret also lies. Every ordinary backup of the profile then holds both,
  which line 32 warns against without mentioning this case.",
  "evidence": "confirmed_by_experiment",
  "proof": "config.ts copied to scratch/home2/.retrievarr with USERPROFILE=scratch/home2, output of
  readWorkerConfig: project folder '…\\home2\\.retrievarr', data folder '…\\home2\\.retrievarr\\data\\worker',
  secret file '…\\home2\\.retrievarr\\master.key'. No error and no warning. The second case follows from
  README.md:31, 32 and 71 together.",
  "fix": "Refuse the start if the default secret file would lie inside PROJECT. Add to README.md:32 that a
  backup of the whole user folder contains both, and that one of them should be left out."
 },
 {
  "title": "'Keine Telemetrie und keine Verbindungen außer zu den eingetragenen Apps' is not true for Bun
  itself",
  "severity": "low",
  "file": "SICHERHEITSKONZEPT.md",
  "line": 73,
  "scenario": "If Bun crashes on Windows or macOS, it uploads an anonymous crash report to bun.report by
  default. bunfig.toml does not turn this off. Users who have turned it off in their environment lose that
  choice, because start.ts passes neither DO_NOT_TRACK nor BUN_ENABLE_CRASH_REPORTING to the two processes.",
  "evidence": "plausible_from_reading",
  "proof": "bun.com/docs/runtime/environment-variables: uploads of crash reports to bun.report are enabled by
  default on macOS and Windows; bun.com/docs/runtime/bunfig: telemetry is enabled by default and currently
  controls crash reports. bunfig.toml has no telemetry entry. scratch/env.ts:
  splitEnvironment({DO_NOT_TRACK:'1', BUN_ENABLE_CRASH_REPORTING:'0', ...}) returns only PATH and
  RETRIEVARR_PORT for both processes. I did not trigger a real crash, so as not to send anything.",
  "fix": "Set telemetry = false in bunfig.toml and always pass DO_NOT_TRACK=1 and BUN_ENABLE_CRASH_REPORTING=0
  to both processes in start.ts."
 },
 {
  "title": "If the worker is started directly, BUN_CONFIG_VERBOSE_FETCH writes the key readably into its
  output",
  "severity": "low",
  "file": "src/shared/boot.ts",
  "line": 9,
  "scenario": "The worker is started on its own, as planned for two containers, and the environment contains
  Bun's debugging variable BUN_CONFIG_VERBOSE_FETCH. Bun then prints every request with all headers to stderr,
  past the program's own log and its redaction. boot already removes proxy variables for the same reason, but
  not this one. 'Kein Log enthält sie' (section 2) and README.md:34 are then false. 'bun run start' is not
  affected, because it does not pass the variable on.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/direct.ts with src/worker/main.ts and BUN_CONFIG_VERBOSE_FETCH=curl: 'key readable in the
  output of the worker: true', line: curl --http1.1 \"http://127.0.0.1:57450/api/v3/system/status\" ... -H
  \"X-Api-Key: <KEY>\". The same with the value true. scratch/whole.ts with src/start.ts and the same
  variable: no key in the output.",
  "fix": "Set process.env.BUN_CONFIG_VERBOSE_FETCH = '0' in boot before the first request, or refuse to start
  if it is set. scratch/verbose.ts shows that setting '0' works, while deleting the variable at run time does
  not."
 },
 {
  "title": "A new name given in the meantime is overwritten by a late answer",
  "severity": "low",
  "file": "src/worker/store.ts",
  "line": 54,
  "scenario": "In one window a connection is saved with its key and the app answers slowly. In a second window
  the same connection is renamed, which works at once. When the late answer arrives, the old name from the
  first window replaces the new one. The comment in connections.ts:87 says 'What was deleted or changed in the
  meantime stays that way'. replace only compares the sealed key, and renaming does not change it.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/misc.test.ts B: 'rename in between: 200', 'late change: 200 name now: spaet', although
  'neu' had been saved in between. Expected: 409 changed_meanwhile.",
  "fix": "Also compare the old name and address in the WHERE clause (AND name = $oldName AND url = $oldUrl)."
 },
 {
  "title": "Whoever is signed in can blank words in the worker's log by entering them as an API key",
  "severity": "low",
  "file": "src/worker/connections.ts",
  "line": 53,
  "scenario": "keepOutOfLog registers whatever was typed before anything is checked. The word
  connection_deleted has the permitted form of a key. Someone with a stolen session sends connections.create
  with an invalid address and this 'key'. That causes no log line and does not count as a failed attempt. From
  then on the worker writes '[hidden]' instead of the event. SICHERHEITSKONZEPT.md:72 says 'Aus dem Log kann
  über die Seite niemand etwas entfernen'. The matching line of the web process, with name and network
  address, stays intact in the real program, because it is a separate process.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/misc.test.ts A: answer '409 {\"error\":\"bad_address\"}', 'new log lines because of that:
  0'. Before: 'worker connection_deleted connection=\"c-23d37bddb54d\"'. Afterwards: 'worker [hidden]
  connection=\"c-8cdd1ccff5ff\"' for both creating and deleting. The test runs both parts in one process; with
  src/start.ts only the worker's lines are affected.",
  "fix": "Redact only the values of the fields, not the event name, and register a key only after the address
  has been accepted."
 },
 {
  "title": "The text for an unreadable key leads the owner to send the key to a changed address",
  "severity": "low",
  "file": "src/web/public/words.js",
  "line": 92,
  "scenario": "Someone with write access to the data folder but without the secret (for example on a network
  share) replaces the address in worker.db. The stored key rightly no longer opens. The page then says 'Der
  gespeicherte API-Key lässt sich nicht mehr öffnen. Bitte trage ihn unter „Verbindungen“ neu ein.' The form
  is already filled with the foreign address, and only the key is missing. Whoever follows the text sends the
  key to the attacker. The page should mention that the address may have been changed.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/more.test.ts F: 'page says: key_unreadable | the trap has seen so far: 0'; after
  connections.update with the displayed name, the displayed address and the real key: 'the trap has the real
  key: true'.",
  "fix": "Extend the text in both languages: 'Prüfe dabei zuerst die Adresse. Vielleicht wurde sie geändert.'"
 },
 {
  "title": "Known limit on wrong passwords: 'von denen sich noch niemand angemeldet hat' leaves out the 30
  days",
  "severity": "low",
  "file": "SICHERHEITSKONZEPT.md",
  "line": 138,
  "scenario": "The owner signed in from his address before, but more than 30 days ago. Strangers use up the 30
  attempts for unknown addresses. The owner is then locked out from his own, previously used address for 15
  minutes. According to the text this can only happen to addresses from which nobody has ever signed in.
  Section 5 (line 70) states the 30 days correctly.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/misc.test.ts C: one successful login from 10.0.0.1, clock moved on by KNOWN_FOR plus one
  minute, 30 wrong attempts from other addresses, then the right password from 10.0.0.1:
  {\"failed\":\"wait\",\"seconds\":900}.",
  "fix": "Write '… für Adressen, von denen sich in den letzten 30 Tagen niemand angemeldet hat'."
 },
 {
  "title": "If RETRIEVARR_SECRET_FILE names a folder, the program takes away the rights to that folder on
  Linux",
  "severity": "low",
  "file": "src/worker/vault.ts",
  "line": 26,
  "scenario": "Someone enters the folder instead of the file, for example /home/me/keys or even the home
  folder. The path exists, so Vault.open calls privateFile, which sets the rights to 0600. Without the x right
  nobody can enter the folder any more. Only then does reading fail with 'EISDIR', and the folder stays
  unusable. No key becomes readable this way.",
  "evidence": "plausible_from_reading",
  "proof": "vault.ts:22-27 and guard.ts:21-29 and 40-44: no check whether the path is a file. Simulated with
  Linux rights (scratch/cut.test.ts): 'chmod 600 /home/me/keys (a folder, 0755)'. On Windows, without this
  chmod, the start ends with 'Start failed: Error: EISDIR: illegal operation on a directory, read'.",
  "fix": "Before privateFile, check statSync(file).isFile() and otherwise stop with a StartError that names
  the path."
 }
]
```
