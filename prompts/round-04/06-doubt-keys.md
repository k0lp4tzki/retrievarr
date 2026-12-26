# Doubt: Keys

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 01:02 (CET) |
| Runtime | 18 min |
| of which thinking | 8 min |
| Answers / tool calls | 33 / 64 |
| Output tokens | 90,667 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered, and the code for it does not exist yet. TypeScript on Bun 1.4.5, no runtime
dependencies, plain JavaScript in the browser. Two processes: src/web (page, account, sessions) and src/worker
(connections, encrypted API keys, reads the apps), talking through a socket file with a fixed command list in
src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

Three review rounds are done and their findings are fixed. This is a last look at what changed since the third
round. The file scratch/changes.diff in your copy shows the changes of your topic; the files themselves hold
the current state. Concentrate on mistakes that these changes brought in and on anything they left half done.
Older code counts only where it works together with them.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde4-keys
Put scripts into <workspace>/runde4-keys/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do not
run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented libraries,
test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for a browser
that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Socket paths must stay below about 100 characters, so leave TEMP as it is or
use a short one. Use only localhost and only programs you started yourself. Never contact other hosts in the
local network, and never look for real API keys on this computer: invent your own. Public web pages may be
read if your topic needs them, but never send anything about this user, this computer or this project to a
website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "The answer \"key_misplaced\" lets a stolen login complete a stored API key piece by piece",
  "severity": "medium",
  "file": "<workspace>/runde4-keys/src/worker/connections.ts",
  "line": 81,
  "scenario": "Someone has a stolen session (the attacker of the test group \"a stolen login\") and knows a
  few adjacent characters of the key, for example from a screenshot that is only partly blanked. They send
  connections.update without a key and put guesses into the address. Since this round, 12 matching characters
  of the STORED key are enough for the answer key_misplaced; anything else gives key_required. Fourteen
  guesses fit into one address, and after the first hit every further character costs at most 16 guesses.
  There is no limit on attempts, no log line and no event. Before this round a guess had to contain the whole
  key. The answer should not confirm parts of a stored key. Limit of the attack: with no known character it
  needs about 6e10 requests, which is not feasible within the 7 days of a session. With 4 known characters it
  is at most about a day (calculated from the measured speed).",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/oracle.ts against the running program over HTTP; the full key is never typed: \"knew 12
  characters, got 32, equal to the stored key: true, requests 146, seconds 0.1\" and \"knew 8 characters, got
  32, equal to the stored key: true, requests 362, seconds 0.2\". \"log lines about it: 0 | events:
  connection_created 1, login_ok 1, setup_done 1\". Speed of wrong guesses: 2284 to 3381 per second. Line 81
  compares with this.vault.unseal(before.sealedKey, ...) when no key was typed, and does so before the check
  for key_required.",
  "fix": "If no key was typed, compare with a longer part of the stored key: 24 characters instead of 12, for
  example refuseMisplaced(..., input.key ? PART : 24). A long key that was cut off in the 40-character name is
  still recognised. Tried in my copy: the attack then gets nothing from 12 or 8 known characters, and
  test/secrets.test.ts still passes (15 of 15). A limit that only counts key_misplaced would not be enough,
  because wrong guesses get a different answer."
 },
 {
  "title": "A second start on the same port is not refused: the page of the demo is then the real program",
  "severity": "medium",
  "file": "<workspace>/runde4-keys/src/web/server.ts",
  "line": 351,
  "scenario": "Retrievarr is running and the user also starts \"bun run demo\". Both use port 7387 by default.
  The demo starts without an error, names its address and says that everything there is invented and deleted
  at the end. On Windows, however, the browser at this address reaches the program that was started first, so
  with a valid session the user deletes or changes real connections in the belief that this is the demo. Two
  starts with the same folders also run side by side: two workers read the apps and share one database, and
  the setup code shown by the first start silently stops working. On Linux the same option sets SO_REUSEPORT,
  so connections would be spread over both programs (by reading only). Expected: the second start ends with
  \"port in use\".",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/demo-real.ts: \"exit codes: real null demo null\", the demo prints \"Demo:
  http://127.0.0.1:33971\", \"the browser at the address of the demo sees: [\\\"My real Radarr\\\"]\", setup
  with the code of the demo: login_required. scratch/twice.ts with the same folders: both print \"web started
  ... port=34733\", setup with the code of the first start: wrong_credentials, with the code of the second:
  ok. Cause: scratch/ports.ts gives EADDRINUSE by default but \"second listens\" with development:false. In
  the source of Bun 1.4.5, ServerConfig.rs has: args.reuse_port = args.development ==
  DevelopmentOption::Production.",
  "fix": "Add reusePort: false to Bun.serve in startWeb. Tried in my copy: the second start then ends with
  exit code 1 and \"Failed to start server. Is port 38562 in use?\", and the first one keeps running."
 },
 {
  "title": "Since the change to journal_mode DELETE, any short reader makes changes to connections fail at
  once",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/worker/store.ts",
  "line": 24,
  "scenario": "A backup tool or a database viewer reads worker.db for a moment while the user deletes a
  connection or replaces a key. With the write-ahead log, readers did not block writers. Now the change fails
  immediately, the page reports that the worker does not answer, and the connection or the old key is still
  stored. WebStore has a waiting time of 3 seconds, WorkerStore has none. Expected: wait briefly, then
  delete.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/busy.ts, with another process reading for 400 ms: \"delete while someone reads: 503
  {\\\"error\\\":\\\"worker_gone\\\"} 4 ms\", log \"command_crashed error=SQLiteError: database is locked\",
  \"still there: 1\", second attempt 200. scratch/wal.ts: WAL -> deleted after 1 ms; DELETE -> database is
  locked after 1 ms; DELETE with busy_timeout 3000 -> deleted after 432 ms.",
  "fix": "Add this.#db.run('PRAGMA busy_timeout = 3000') to the constructor of WorkerStore, before the
  journal_mode line, as WebStore already sets one."
 },
 {
  "title": "On Linux, nohup does not keep the program running, and closing the terminal skips the orderly
  end",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/start.ts",
  "line": 69,
  "scenario": "SIGHUP is deliberately not handled outside of Windows because \"nohup has to keep working\".
  But Bun resets every signal to its default in each child process. If someone runs \"nohup bun src/start.ts
  &\" over SSH and the connection drops, the shell sends SIGHUP to the whole process group. start.ts ignores
  it, worker and web die from it, and onExit then ends the program with code 1. With \"nohup bun run start\",
  start.ts itself is such a child as well. Without nohup, closing the terminal ends all three at once without
  the clean-up, so a folder retrievarr-XXXXXX with the socket stays in /tmp each time (no secrets in it). So
  the exception gains nothing and costs the orderly end.",
  "evidence": "plausible_from_reading",
  "proof": "Bun 1.4.5, src/jsc/bindings/bun-spawn.cpp, startChild: \"// Reset signals ... sa.sa_handler =
  SIG_DFL; for (int i = 0; i < NSIG; i++) { ... sigaction(i, &sa, 0); }\" (only SIGSYS is left out).
  c-bindings.cpp: Bun__registerSignalsForForwarding, used by \"bun run\", includes SIGHUP and passes it on to
  the child. src/shared/boot.ts handles only SIGINT and SIGTERM. Not run on Linux.",
  "fix": "Handle SIGHUP on every platform like SIGTERM, drop the sentence about nohup, and name a service
  (systemd) in the README for running it permanently."
 },
 {
  "title": "On Linux, worker and web keep running when start.ts is killed hard",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/start.ts",
  "line": 57,
  "scenario": "The memory guard of Linux or \"kill -9\" ends start.ts. On Windows both children end with it.
  On Linux nothing tells them, so the page stays reachable and the worker keeps reading the apps although the
  program seems to be stopped. Because of the shared port (see the finding on src/web/server.ts), the next
  start is not refused either, and two programs then answer on one port with one database. Under systemd this
  does not happen, because it ends the whole group.",
  "evidence": "plausible_from_reading",
  "proof": "Windows, measured with scratch/kill.ts: \"parent: ... children alive 0/2, page: no answer\". For
  Linux, Bun 1.4.5 has \"linux_pdeathsig: None\" as the default in src/spawn_sys/spawn_process.rs, and
  docs/runtime/bunfig.mdx describes noOrphans as an option that has to be switched on (\"exits as soon as that
  parent goes away, even if the parent was force-killed\"). start.ts does not set it. Not run on Linux.",
  "fix": "Pass BUN_FEATURE_FLAG_NO_ORPHANS: '1' in the environment of the two children in launch(). Not for
  start.ts itself, because its own parent is the shell. I have not tried this."
 },
 {
  "title": "The demo takes a demo that has been running for more than a day for a leftover",
  "severity": "low",
  "file": "<workspace>/runde4-keys/dev/demo.ts",
  "line": 20,
  "scenario": "A demo has been open since yesterday and someone starts another one. The age is judged by the
  time stamp of the outer folder, which never changes after the start, so the new demo tries to delete the
  folder of the running one. On Linux this works although the files are open: the running demo loses account
  and connections and can no longer save anything. On Windows the open database prevents it, but the start
  waits about 4 seconds without a word. The same wait applies on a shared /tmp for every old demo folder of
  another user, at every start, because it can never be deleted.",
  "evidence": "plausible_from_reading",
  "proof": "Windows, scratch/demo-old.ts with the folder of a running demo set back by 25 hours: \"second demo
  ... after 4365 ms\", folder still complete. scratch/rm.ts: with one locked file removeFolder returns false
  after 4043 ms and had already deleted the secret folder next to it. So the deletion is really attempted, and
  only the file lock of Windows stops it. The loss on Linux follows from deleting open files being allowed
  there.",
  "fix": "Let a running demo renew the time stamp of its folder, for example setInterval(() =>
  utimesSync(folder, new Date(), new Date()), 3_600_000).unref(). Skip folders of other users (compare uid)
  and try leftovers only once instead of 40 times."
 },
 {
  "title": "The secret can silently end up somewhere else than written: \"~/...\" becomes a folder in the
  project",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/shared/config.ts",
  "line": 104,
  "scenario": "Someone sets RETRIEVARR_SECRET_FILE=~/.keys/master.key in a place where no shell replaces the
  tilde: a systemd unit, a compose file, cmd or PowerShell. resolve() turns that into
  <project>/~/.keys/master.key. Because a place was \"chosen\", the new check for the project folder does not
  apply, and the secret lies next to the default data folder without any message. That is what the check is
  meant to prevent, and the security concept says it only happens if someone explicitly wants it. Similar on
  Windows: names of variables have no upper or lower case there, but retrievarr_secret_file=... is ignored
  without a word and the default place is used.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/startcases.ts with src/start.ts: \"secret with a tilde: exit code none, it runs ... in the
  project: .keys .keys\\\\master.key\". \"names in lower case: The secret would lie in the project folder,
  <d>\\\\profile\\\\.retrievarr\\\\master.key\": the path given in lower case was not used, and only my
  redirected test profile inside the project triggered the message. \"a typo in lower case\" (retrievarr_hots)
  starts normally.",
  "fix": "Refuse a RETRIEVARR_SECRET_FILE that is not an absolute path (isAbsolute), best for RETRIEVARR_DATA
  as well. In refuseUnknown, check name.toUpperCase().startsWith('RETRIEVARR_') so that other spellings stop
  the start."
 },
 {
  "title": "HTTPS with an own certificate is impossible, although the README recommends HTTPS at the app",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/start.ts",
  "line": 11,
  "scenario": "A user follows the README (\"Abhilfe schafft HTTPS an der App selbst\") and gives Radarr a
  certificate of their own, the usual case in a home network. Retrievarr now always demands a valid
  certificate, which is right, but there is no way to trust an own authority: start.ts does not pass on
  NODE_EXTRA_CA_CERTS, the usual variable for that, and says nothing about it. The page only reports \"No
  connection\". The user goes back to http://, and the key travels readably through the network at every
  check.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/ownca.ts with a self-signed certificate and NODE_EXTRA_CA_CERTS set: src/worker/main.ts
  started directly -> \"requests that got through: 2\"; src/start.ts -> \"requests that got through: 0 ...
  scan_failed error=unreachable\". SYSTEM in line 11 does not contain the variable.",
  "fix": "Add NODE_EXTRA_CA_CERTS to the variables for the worker only, and add one sentence to the README on
  how to use an own certificate. The check itself stays strict."
 },
 {
  "title": "A secret file that consists only of zero bytes is accepted",
  "severity": "low",
  "file": "<workspace>/runde4-keys/src/worker/vault.ts",
  "line": 16,
  "scenario": "The power fails shortly after the very first start. The new secret file was never forced onto
  the disk, and some file systems then show a file of the right size that is full of zero bytes. trim() does
  not remove those, so the length check passes. The next start takes 65 zero bytes as the secret. The stored
  keys no longer open, the user enters them again as told, and from then on they are encrypted with a value
  that anyone can guess. A copied data folder alone is then enough to read them. Expected: refuse the start as
  with an empty file. This is rare, but nobody would notice it.",
  "evidence": "confirmed_by_experiment",
  "proof": "scratch/zeros.ts: file from Vault.open overwritten with zero bytes of the same length, then opened
  again: \"accepted 65 zero bytes as secret; someone with the database alone opens the key with the known
  value: 0123456789abcdef-invented\". An empty file and one with 31 characters are refused. I did not
  reproduce the power failure itself.",
  "fix": "Create the file with writeFileSync(..., { flag: 'wx', mode: 0o600, flush: true }) and refuse a
  secret that contains control characters (/\\p{Cc}/u) in the constructor of Vault."
 }
]
```
