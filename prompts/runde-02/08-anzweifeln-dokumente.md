# Anzweifeln: Dokumente

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-02.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 2: Kern, Plan, Seite, Dokumente |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `max` |
| Beginn | 25.12. 23:18 Uhr |
| Laufzeit | 27 min |
| davon Denkzeit | 13 min |
| Antworten / Werkzeugaufrufe | 41 / 77 |
| Ausgabe-Tokens | 143.651 |

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows, based on the quality profiles stored in Radarr/Sonarr, what would still be worth
searching, in which order and why. Version 0.1 is strictly read-only: a dry run, no search is triggered.
TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the browser. Two processes: src/web
(page, account, sessions) and src/worker (connections, encrypted keys, reads the apps), talking through a
socket file with a fixed command list in src/shared/protocol.ts.
KONZEPT.md (German) says what it should do, SICHERHEITSKONZEPT.md which security rules it follows, README.md
how to use it.

Your own copy, the ONLY place where you may create or change files: <arbeitsordner>/runde2-docs
Put scripts into <arbeitsordner>/runde2-docs/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts
invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "The named test would not notice an API key in the web process's log",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 125,
  "scenario": "SK 125 ('Kein Key in Antworten, Log und Dateien') and README 37 name tests as proof. In the
  tests, web and worker share one process and therefore one list of known secrets (src/shared/log.ts). The
  worker registers the key, so it is hidden in web log lines too. In the real program the web process has its
  own, empty list. If someone logs the input of a finished command there, the full key is printed and no test
  fails. Nothing leaks today, but the claim is unproven for the process that receives every typed key.",
  "evidence": "confirmed_by_experiment",
  "proof": "In a copy I added log('command_done', { command, input: JSON.stringify(input) }) after
  worker.run(...) in src/web/server.ts:230. The complete suite: exit 0, 139 pass, 1 skip, 0 fail. The same
  copy started with src/start.ts, one connection created through the API: output contained 'web command_done
  command=\"connections.create\" input=\"{...\\\"key\\\":\\\"<the complete key>\\\"}\"'.",
  "fix": "In test/start.test.ts ('both processes together'), also create an account and a connection through
  the page and search the output for that key. Call keepOutOfLog(key) in the web process before passing it on.
  Add this mistake to dev/prove-tests.ts."
 },
 {
  "title": "The key crosses the network in clear text at every check if the app address is http://",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 80,
  "scenario": "The text says that without HTTPS the key is readable 'in diesem Moment', meaning while it is
  typed in. README 61 also only covers the way to the page. With an app on another device and an http://
  address (the form suggests 10.0.0.5:7878), the worker sends the key in clear text with every request: at the
  start, every six hours and on request. HTTPS in front of Retrievarr does not change that. No document
  mentions it.",
  "evidence": "confirmed_by_experiment",
  "proof": "A plain TCP listener as the app received: 'GET /any/free/path/api/v3/system/status HTTP/1.1 |
  X-Api-Key: <key>'. 5 such requests while connecting, 4 more at the next check. grep over README and
  SICHERHEITSKONZEPT finds no sentence about the way from the worker to the app.",
  "fix": "Add one sentence to SK section 6 and to the README section 'Wo der API-Key liegt': with an http://
  app address, the key travels readable through the network at every check; if the app runs on another device,
  only HTTPS there helps."
 },
 {
  "title": "After five wrong passwords, the new code from reset-login is refused for up to 15 minutes",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 71,
  "scenario": "The usual case of a forgotten password: five attempts, then blocked, then 'bun run
  reset-login'. The page now asks for the setup code, but answers 'Zu viele Versuche', because setup and login
  share the same counters (src/web/auth.ts:68 and 161). A restart clears the block but also makes the code
  from reset-login invalid. The README mentions neither.",
  "evidence": "confirmed_by_experiment",
  "proof": "With 'bun run start' running: attempts 403 403 403 403 403 429; reset-login exit 0 with a new
  code; setup with that code: 429 {\"error\":\"too_many_attempts\",\"seconds\":898}. After a restart: code
  from reset-login 403, newly printed code 200.",
  "fix": "Give the setup code its own counter (it has 80 random bits). Or add to the README: if 'Zu viele
  Versuche' appears, restart the program and use the code shown then."
 },
 {
  "title": "reset-login as printed resets the wrong folder and reports success if RETRIEVARR_DATA was set at
  the start",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 68,
  "scenario": "The program runs with RETRIEVARR_DATA (for example set by a service). The user types 'bun run
  reset-login' as written. The command silently creates a new database in the project folder and prints a code
  that never works. The real account, its password and all sessions stay valid. Someone who wants to lock out
  an intruder this way believes it worked.",
  "evidence": "confirmed_by_experiment",
  "proof": "Program started with RETRIEVARR_DATA in the scratch folder, reset-login without it: exit 0, output
  'Einrichtungscode / setup code: HV37-...', new files 'data/web/web.db' in the project. That code at the
  running program: 401. Login with the old password: 200.",
  "fix": "src/reset-login.ts: print the folder, and stop with an error if it contains no account. README: use
  the same environment variables as at the start."
 },
 {
  "title": "The recommended HTTPS way fails with nginx defaults, and the error points to the wrong cause",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 60,
  "scenario": "The README names only RETRIEVARR_PUBLIC_URL and RETRIEVARR_TRUSTED_PROXIES. By default nginx
  sends its upstream address as Host, so every page answers 421 with the hint to set RETRIEVARR_PUBLIC_URL,
  which is already set. nginx also passes on an X-Forwarded-For sent by the visitor unless configured
  otherwise. A visitor can then invent addresses and gets 30 attempts instead of 5. And if the proxy runs on
  another device or in a container, it cannot reach 127.0.0.1 without RETRIEVARR_HOST.",
  "evidence": "confirmed_by_experiment",
  "proof": "Started with exactly these two variables. Host '127.0.0.1:port': 421
  {\"error\":\"unknown_host\",\"hint\":\"Set RETRIEVARR_PUBLIC_URL to the address you use.\"}. Host
  'retrievarr.example.org': 200. With a trusted proxy and self-chosen X-Forwarded-For values, 30 of 30 wrong
  attempts were answered with 403, none with 429. nginx documentation: default 'proxy_set_header Host
  $proxy_host'. I did not run nginx itself.",
  "fix": "Add to the README: the proxy must pass on Host (nginx: proxy_set_header Host $http_host) and set
  X-Forwarded-For itself ($proxy_add_x_forwarded_for). For a proxy on another device, also set
  RETRIEVARR_HOST. Mention the Host header in the 421 hint."
 },
 {
  "title": "'Dateirechte werden geprüft' is not proven by the test start",
  "severity": "medium",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 123,
  "scenario": "Row 9 demands 'Rechte werden beim Start geprüft', and section 10 makes these tests a condition
  for 0.1. The test only checks the pure function judgeRights, and on Linux privateDir for one folder. The
  latter is skipped on Windows, the only system tried so far. If the checks of master.key, worker.db and
  web.db disappeared, nobody would notice.",
  "evidence": "confirmed_by_experiment",
  "proof": "In copies: (a) all three privateFile(file) calls removed from vault.ts, worker/store.ts and
  web/store.ts: 139 pass, 1 skip, 0 fail. (b) all three error exits in privateDir and privateFile removed: 139
  pass, 1 skip, 0 fail. grep: privateFile appears in no test, so Linux would not notice (a) either.",
  "fix": "Add a Linux test that starts the program with rights that are too open and then checks modes 0600
  and 0700 of master.key, both databases and both folders. Until it has run once, write in row 9: so far only
  the judging function is tested."
 },
 {
  "title": "Rows 10 and 18: daily scan and stopped build or merge do not exist, but the table shows both as
  covered",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 129,
  "scenario": "Section 4 demands for no. 18 'täglicher Scan' and 'Bekannte kritische Lücke stoppt den Build'
  (line 61), and for no. 10 'Secret-Scan blockiert den Merge' (line 53). Section 11 lists the test source for
  both. That test looks for fixed versions and key patterns, it cannot notice a known vulnerability. Row 19
  honestly says 'fehlt noch', rows 10 and 18 do not. Only the beta row in section 10 hints at it.",
  "evidence": "confirmed_by_experiment",
  "proof": "There is no .github folder or other automation in the project. test/source.test.ts:27-39 only
  checks version numbers, imports, scripts and that bun.lock exists. A scan happens only if someone runs 'bun
  run check' by hand (package.json: '... && bun audit').",
  "fix": "Row 18: 'Täglicher Scan und Abbruch fehlen noch, bis dahin prüft bun run check von Hand'. Row 10:
  'Sperre beim Merge fehlt noch'."
 },
 {
  "title": "'Keine freien Adressen oder Aufrufe' is wrong for creating and changing connections",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 35,
  "scenario": "connections.create and connections.update take a free address with host, port and leading path,
  and the worker contacts it at once. Whoever takes over the web process can therefore make the worker send
  GET requests to addresses in the home network, limited by the ten failures and the blocked ranges. The
  comment in src/shared/protocol.ts:3 ('none that takes a free path') has the same mistake.",
  "evidence": "confirmed_by_experiment",
  "proof": "POST /api/connections.create with url '127.0.0.1:<port>/any/free/path' led to 'GET
  /any/free/path/api/v3/system/status' at my listener. protocol.ts:219 and 223: 'url: address' is any text up
  to 200 characters.",
  "fix": "Write: no free calls; a free address only when creating or changing a connection, within the limits
  of section 5. Adjust the comment in protocol.ts."
 },
 {
  "title": "'Von deren Antwort erfährt niemand etwas' is wrong for stored connections",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 138,
  "scenario": "If the name of a stored connection later leads to a blocked address, the overview shows a
  precise error to the signed-in user: not reachable, too slow, key rejected (401 or 403), unexpected answer,
  or another app. That reveals whether something runs there and roughly how it answers. The stored key is sent
  there as well, which the text does not say.",
  "evidence": "confirmed_by_experiment",
  "proof": "One stored connection, different servers behind the same address, then scan.start: nobody listens
  => unreachable; answers 401 => key_rejected; 404 => unexpected_answer; JSON of another app => wrong_app. I
  did not manipulate name resolution itself; the changed target follows from the sentence in the document.",
  "fix": "Write: nobody learns the content of the answer, only the rough kind of error; the key of this
  connection is sent there."
 },
 {
  "title": "'Eingaben mit ../ werden abgelehnt' is wrong: they are accepted and tidied up",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 55,
  "scenario": "A connection with the name '../../etc' and the address 'http://host/a/../' is created without
  an error. This is harmless because no file path is ever built from input. But the mandatory test of row 12
  does not exist as described, and the test named in line 126 even demands acceptance.",
  "evidence": "confirmed_by_experiment",
  "proof": "connections.create => 200, stored as name '../../etc', url 'http://127.0.0.1:65494'.
  cleanAddress('http://host/../../etc') => 'http://host/etc'. test/arr.test.ts:233 lists
  'http://host/a/%2e%2e/x' among the accepted addresses.",
  "fix": "Change row 12 to: '../' in addresses is resolved before the check, and no input becomes a file
  path."
 },
 {
  "title": "No test proves the login limit per account",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 70,
  "scenario": "The document promises 'Begrenzung je Konto'. It works, but the matching test in
  test/guessing.test.ts:31 only checks a Throttle it builds itself, not the login. If the limit disappeared
  from the login, guessing from many addresses would be unlimited and no test would fail. dev/prove-tests.ts
  has no such mistake in its list either.",
  "evidence": "confirmed_by_experiment",
  "proof": "Removed ' || this.#byAccount.take('account', now)' from src/web/auth.ts:161 in a copy: 139 pass, 1
  skip, 0 fail. Unchanged program: 6 addresses with 5 wrong attempts each, then the right password from a new
  address => 429 (894 seconds), so the protection itself is there.",
  "fix": "Add exactly this sequence as a test (trustedProxies plus X-Forwarded-For) and add the mistake to
  dev/prove-tests.ts."
 },
 {
  "title": "'Öffentlich sind nur …' leaves out the setup",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 20,
  "scenario": "Until the account exists, the setup page and POST /api/setup can also be reached without a
  login. Only the setup code protects them. The complete list in rule 1 does not mention this.",
  "evidence": "confirmed_by_experiment",
  "proof": "POST /api/setup without cookie and token, with the code from the log: 200. src/web/server.ts:171
  has its own access level 'setup', and test/routes.test.ts:31 lists it separately.",
  "fix": "Add: until the account exists, also the setup, which needs the code from the log."
 },
 {
  "title": "'Keine Telemetrie und keine Verbindungen außer …': Bun's crash reports are not switched off",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 73,
  "scenario": "If the Bun runtime crashes, it sends an anonymous crash report to bun.report by default.
  bunfig.toml does not switch this off. Even a user who has set DO_NOT_TRACK is not protected, because
  src/start.ts does not pass this variable on to the two processes.",
  "evidence": "plausible_from_reading",
  "proof": "Bun documentation for bunfig: telemetry is on by default, currently controls anonymous crash
  reports and equals DO_NOT_TRACK. bun.exe 1.4.5 contains 'https://bun.report' and the command
  \"Invoke-RestMethod -Uri '.../ack'\". bunfig.toml has no telemetry entry. splitEnvironment({PATH,
  DO_NOT_TRACK, BUN_ENABLE_CRASH_REPORTING}) returns only PATH. I did not trigger a crash, because that could
  have contacted a foreign server.",
  "fix": "Add 'telemetry = false' to bunfig.toml, and let test/source.test.ts check for it."
 },
 {
  "title": "The check 'Geheimnis nicht im Datenordner' only compares the text of the paths",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 78,
  "scenario": "The promise 'Liegt es darin, startet das Programm nicht' (also README 34) fails in two cases:
  the key folder is a link into the data folder, or the subfolder's name starts with two dots. Then a backup
  of the data folder contains the secret and the keys together, without a warning.",
  "evidence": "confirmed_by_experiment",
  "proof": "Junction key -> data/inner: readWorkerConfig accepts it, and Vault.open creates master.key inside
  the data folder (existsSync true). RETRIEVARR_DATA=/srv/data with
  RETRIEVARR_KEY_FILE=/srv/data/..key/master.key: accepted. Cause: src/shared/config.ts:95 checks
  startsWith('..').",
  "fix": "Compare the real paths (realpathSync of the nearest existing folder) and only treat '..' or '..'
  plus separator as outside."
 },
 {
  "title": "The list 'Bekannte Grenzen' omits that version 0.1 has no containers and no separate users",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/SICHERHEITSKONZEPT.md",
  "line": 134,
  "scenario": "Line 34 says 'Dafür laufen beide in eigenen Containern', line 52 says 'Nur Container', and
  section 8 describes an example configuration. None of this exists in 0.1. README 75 and 77 say so openly,
  but the section on the state of 0.1 in the security concept does not. Whoever reads only this document
  assumes a separation that is missing.",
  "evidence": "confirmed_by_experiment",
  "proof": "The project contains no Dockerfile and no compose file. src/start.ts:3 says 'Both run as the same
  user here'. Lines 134-138 name only Windows rights, Linux, the login block and name resolution.",
  "fix": "Add one point to the list: version 0.1 runs without containers and with the same user for both
  processes, so the separation in section 3 and all of section 8 do not apply yet."
 },
 {
  "title": "A deleted connection stays in the database side file although the page says it is forgotten",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/src/web/public/words.js",
  "line": 206,
  "scenario": "The delete dialog promises 'Retrievarr vergisst Adresse, API-Key und Ergebnis'. After deleting,
  worker.db-wal still holds the address in clear text and the encrypted key while the program runs. A backup
  of the data folder contains both. 'PRAGMA secure_delete = ON' (src/worker/store.ts:24) does not cover this
  file. The key is never stored readable.",
  "evidence": "confirmed_by_experiment",
  "proof": "After connections.delete (200, list empty), a search in the data folder: sealed key in
  worker/worker.db-wal, address in worker/worker.db-wal, readable key in no file. After 'PRAGMA
  wal_checkpoint(TRUNCATE)' the sealed key was gone and the side file had 0 bytes.",
  "fix": "Run 'PRAGMA wal_checkpoint(TRUNCATE)' at the end of WorkerStore.remove(), and after save() when a
  key is replaced."
 },
 {
  "title": "'Kennt keine Keys' only holds for stored keys",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 92,
  "scenario": "Line 92 says the web process knows no keys. Line 75 says that with separate containers it could
  not read them even if taken over. But with the recommended way (line 31) every key passes through this
  process in clear text. A process that has been taken over can read each key entered from then on, containers
  or not. SK 80 describes this correctly, the README contradicts it.",
  "evidence": "confirmed_by_experiment",
  "proof": "A log line added to the web process printed the complete key from connections.create (see first
  finding). src/web/server.ts:230 passes the checked input, including key, to the worker.",
  "fix": "Line 75: 'die gespeicherten Keys'. Line 92: 'Kann gespeicherte Keys nicht öffnen; ein eingegebener
  Key läuft einmal durch'."
 },
 {
  "title": "The demo contacts the user's own Radarr if RADARR_2_URL is set",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 11,
  "scenario": "README ('ohne echtes Radarr oder Sonarr') and dev/demo.ts:2 ('without touching a real Radarr or
  Sonarr') promise invented data only. The demo passes on the whole environment and only overwrites the first
  connection of each app. With RADARR_2_URL and RADARR_2_API_KEY_FILE set for the real installation, the demo
  reads that app and shows its library.",
  "evidence": "confirmed_by_experiment",
  "proof": "'bun run demo' with both variables pointing to a separate fake server: the overview shows 'Radarr
  2 http://127.0.0.1:65500 done', and that server received 4 requests with the right key. Without the
  variables: 0 requests.",
  "fix": "In dev/demo.ts, remove all names starting with RADARR or SONARR from process.env before adding the
  demo's own."
 },
 {
  "title": "A key directly in a variable is not always refused",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 54,
  "scenario": "'Ein Key direkt in einer Variablen wird abgelehnt' only holds for numbers 1 to 5. With
  RADARR_6_URL and RADARR_6_API_KEY the program starts without a message and without the connection. The key
  stays readable in the environment, and the user does not learn why the sixth app is missing.",
  "evidence": "confirmed_by_experiment",
  "proof": "'bun run start' with RADARR_URL and RADARR_API_KEY: exit 1, 'RADARR_API_KEY is not supported'.
  With RADARR_6_URL and RADARR_6_API_KEY: keeps running, 'worker started connections=0', no hint.",
  "fix": "In readFixedApps, refuse every name of the form RADARR_<number>_URL, _API_KEY or _API_KEY_FILE (and
  SONARR) outside 2 to 5."
 },
 {
  "title": "With an IPv6 address, the start shows an address that cannot be opened",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 23,
  "scenario": "The README says the address of the page appears at the first start. With RETRIEVARR_HOST=::1
  (any IP address is allowed) the square brackets are missing.",
  "evidence": "confirmed_by_experiment",
  "proof": "Output: 'web setup_needed page=\"http://::1:49184\"'. new URL('http://::1:49184') => Invalid URL,
  with brackets => valid.",
  "fix": "src/web/server.ts:328: put IPv6 addresses in square brackets."
 },
 {
  "title": "prove-tests does not work 'nacheinander' in one copy",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/README.md",
  "line": 88,
  "scenario": "The README describes one copy and one mistake after the other. In fact, a computer with 16
  processors works on 14 copies with 14 test runs at the same time. On a small server this is a surprising
  load.",
  "evidence": "plausible_from_reading",
  "proof": "dev/prove-tests.ts:11: 'const PARALLEL = Math.max(2, availableParallelism() - 2)'; line 151: every
  mistake gets its own copy(String(index)).",
  "fix": "Write: 'baut in eigenen Kopien typische Fehler ein, mehrere gleichzeitig'."
 },
 {
  "title": "Version 0.1 counts episodes for Sonarr, not files",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/KONZEPT.md",
  "line": 44,
  "scenario": "The table is headed 'Ergebnis von Version 0.1', and the note says 'Sonarr zählt hier Dateien,
  bei Fehlt Folgen'. The page counts episodes in every class. A file with two episodes counts twice. Whoever
  compares the page with the table can therefore get different numbers.",
  "evidence": "confirmed_by_experiment",
  "proof": "Fake Sonarr with one file for two episodes, score below the minimum: the overview shows violates =
  2. Cause: countReasons in src/worker/plan.ts:29 runs over episodes.",
  "fix": "Either take the numbers from the page and write 'Folgen', or add that the page counts double
  episodes twice."
 },
 {
  "title": "A season search starts at four files or missing episodes, not at four open episodes",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/KONZEPT.md",
  "line": 48,
  "scenario": "'Sind in einer Staffel mindestens 4 Folgen offen, wird sie mit einer Suche abgedeckt.' With six
  open episodes in three double files, the plan contains three single searches. The hint on the settings page
  (words.js:237) says the same as the document.",
  "evidence": "confirmed_by_experiment",
  "proof": "buildPlan with 6 open episodes in 3 files and the default settings => ['episode 1,2', 'episode
  3,4', 'episode 5,6']. test/plan.test.ts:159 demands exactly this.",
  "fix": "Add: a file with several episodes counts once."
 },
 {
  "title": "Class A has an exception that the concept does not mention",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/KONZEPT.md",
  "line": 26,
  "scenario": "'Datei liegt unter dem Mindest-Score' does not always lead to class A. If the target score is
  not above the file's score and the resolution fits, the file counts as on target, for example with minimum
  7000, target 0 and score 5000. The user sees no hint about it.",
  "evidence": "confirmed_by_experiment",
  "proof": "classify({ score 5000, minScore 7000, targetScore 0, belowCutoff false }) => null.
  src/worker/library.ts:117 checks the target before the minimum, and test/library.test.ts:43 demands it.",
  "fix": "Add: except when cutoff and target score are already reached, because the app would then turn down
  every release."
 },
 {
  "title": "Some later functions are described as present and assigned to no version",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/KONZEPT.md",
  "line": 57,
  "scenario": "Line 3 says version 0.1 is built, and section 5 describes in the present tense what the user
  sees. Emergency stop, history and quiet hours can be found in section 8. 'Wie viel Budget ist übrig' (57),
  'Pausen zwischen den Suchen' (49) and the whole point 'Rücksicht' (52) appear in no version. The quoted
  example in line 58 also reads differently on the page: 'Score -33.500, verlangt sind mindestens 7.000'.",
  "evidence": "plausible_from_reading",
  "proof": "grep for Notstopp, Verlauf, Budget, Ruhezeit, Warteschlange and disk space in src finds no such
  function. Section 8 (lines 80-86) does not name the three points. words.js:135 contains the real text.",
  "fix": "Start sections 4 and 5 with a sentence pointing to section 8, and add the three missing points to
  0.2 or 0.3 there."
 },
 {
  "title": "The log can show part of a known secret",
  "severity": "low",
  "file": "<arbeitsordner>/runde2-docs/src/shared/log.ts",
  "line": 7,
  "scenario": "The comment promises 'From now on it can no longer appear in the log'. Each value is first cut
  to 300 characters and only then searched for secrets. If a long error text is cut in the middle of a key,
  the first part of it stays readable. I found no place in the program that currently produces such a text.",
  "evidence": "confirmed_by_experiment",
  "proof": "keepOutOfLog(32-character key), then log('scan_crashed', { error: 280 characters + key }): the
  line ends with 'abcdef0123456789abcd', 20 of 32 characters. With the key at the beginning: '[hidden]'.",
  "fix": "Hide first, then cut: JSON.stringify(redact(value).slice(0, 300))."
 }
]
```
