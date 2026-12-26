# Counter-check: Protection

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 11:56 (CET) |
| Runtime | 18 min |
| of which thinking | 3 min |
| Answers / tool calls | 15 / 42 |
| Output tokens | 43,518 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/schutz-gegen
It is your own copy of the project. Run things there and add temporary tests or scripts there. Read README.md,
KONZEPT.md and SICHERHEITSKONZEPT.md first (German), they say what is promised. Architecture: "web" (page,
account, sessions; src/web) and "worker" (connections, keys, plan, searches; src/worker) are two processes
with a fixed list of commands between them (src/shared/protocol.ts). The heart of 0.2 is
src/worker/searcher.ts (the steps), src/worker/plan.ts (what is due, limits), src/worker/store.ts (SQLite),
src/worker/condition.ts (whether an app can take a search), src/worker/handlers.ts (commands),
src/web/server.ts (which commands need the password).

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace> except what is named here. No git,
  no installs, no web requests.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=30000 test/searcher.test.ts -t 'words'"), never the whole suite, never dev/prove-tests.ts, only
  one run at a time, and keep your own scripts below a minute. The shell is Git Bash on Windows. Begin each
  command with: cd '<workspace>/pruef/schutz-gegen' && ...
- test/stage.ts shows how to set up store, scanner and searcher with a clock of your own. That is the quickest
  way to try something.

WHAT COUNTS, most important first
1. A search too many: limits exceeded, the same item twice within a week, a search after the emergency stop,
   after switching off or in the dry run, or for something that must not be searched.
2. No search although there should be one: something blocks for ever or far too long, or something never gets
   its turn.
3. A sentence on the page or in the documents that is not true.
4. Crash, hang, unusable page, lost data, a secret in the wrong place.
5. Any other real defect with an effect that the owner would notice.
Not wanted: matters of style or naming, tests for their own sake, features that are planned for later (Docker,
second factor, quiet hours, loop protection, following a download up to its import), theoretical points
without a plausible way to happen.

DECISIONS THAT ARE FINAL (do not report them)
- Defaults 5 searches an hour and 50 a day per app, spread evenly; at most 20 and 200. Queue limit 20: own
  downloads count in any state, those of others only while they load or are queued or delayed. More than 20
  vanished files between two checks end the searches until someone confirms.
- Every problem means a pause of 10 minutes. A single indexer that fails does not end the searches. No pause
  for a wrong system clock of the app.
- An unclear answer to an order counts as "unknown" and is never repeated; the items wait as after a search. A
  refused order uses up budget, but its items get their old waiting time back.
- Raising limits needs no password. Switching off does not abort a request that is on its way. A new key at
  the same address leaves the searches on; a new address switches them off.
- The limits of deleted connections count per kind of app for 24 hours.
- A running search is still followed after a stop, by reading only.
- The start of the counting for waiting times: other profile rules or another reason. Never less than 7 days.
- A season search may cover new releases a little early. Specials and anime are always searched one by one.
- With http:// the key can be read in the network; without containers every program of the same user can read
  database and secret. Both are documented.

HOW TO REPORT
At most 8 findings, the most important first. Each one needs a concrete scenario (state and order of events,
then what goes wrong for the owner) and evidence: best a small test or script that shows it (leave it in your
folder and name it), otherwise the exact lines and why nothing prevents it. Try to refute your own finding
before you report it: look for the guard elsewhere, and read the comments, because many cases are handled on
purpose. An empty list is a good result if that is the truth. Also say in "covered" what you really looked at
and tried, and what you did not get to.

YOUR PART: someone else has reviewed the project and reports the findings below. You are the second opinion.
Try to refute each of them. Reproduce it yourself in your own fresh folder; do not trust the description, the
severity or the proposed correction. Files that the finding names are in <workspace>/pruef/schutz and may be
read. Ask of each: does it really happen in this code, can it happen in practice, is there a guard elsewhere,
is it one of the final decisions, what is the effect for the owner? Then give a verdict for every number. If
the proposed correction would break something else or is larger than needed, propose a better one.

FINDINGS
[
 {
  "number": 1,
  "title": "With a full disk the emergency stop fails: the web process answers 500, usually before it has told
  the worker anything.",
  "file": "src/web/auth.ts:174 (touchSession), src/web/server.ts:281 (addEvent after the command),
  src/web/store.ts:147 and 164-173",
  "severity": "high",
  "scenario": "Searches are on and downloads fill the disk that also holds the data folder. The owner opens
  the page, or it has been open for more than a minute, and clicks the stop. sessionFor() first writes
  'seenAt' to web.db. That write throws, so the answer is 500 and the worker never hears of the stop. seenAt
  stays old, so every further request fails the same way: overview, switching off, even GET /. As soon as
  there is room again, the searches go on, although the owner pressed stop.\n\nIf the last request was less
  than a minute ago, the stop does arrive. But writing the event afterwards throws, the answer is again 500,
  and the page says 'Der Notstopp ist nicht angekommen' (app.js:66-69), which is wrong.\n\nSection 7 and
  section 11 promise the opposite: 'Er wirkt auch, wenn die Festplatte voll ist. Dann sagt die Seite, dass er
  sich nicht speichern ließ.' The existing tests only let the worker's store fail, never web.db.",
  "evidence": "test/pruef-1-full-disk.test.ts runs the whole program. From one moment on, every
  INSERT/UPDATE/DELETE in both databases throws 'database or disk is full'. This is a simulated error, not a
  really full volume.\n\nCase B, session last seen 61 s ago: 'B stop -> 500 {\"error\":\"internal\"}', 'B
  overview -> 500', 'B off -> 500', 'B GET / -> 500', and once writing works again 'stopped = false'. The
  worker log has no search_stopped line.\n\nCase A, within the minute: 'A stop -> 500
  {\"error\":\"internal\"}', while the worker logs 'search_stopped changed=true stored=false' and the overview
  says stopped true.\n\nA WAL file that has already grown can be overwritten for a while without new space, so
  on a real disk the failure can start a little later.",
  "fix": "Being unable to write must not end a request. Catch the error around touchSession in sessionFor (the
  session is valid anyway). In addEvent, catch and log a failed insert, because the log line is already
  written before it. Add a test in which web.db cannot be written.",
  "confidence": "shown"
 },
 {
  "number": 2,
  "title": "A search still goes out although more than 20 files have vanished, if the check that notices this
  ends while a search step is under way.",
  "file": "src/worker/searcher.ts:248 (#examine only at the start of a step), 364-379 (#choose takes over the
  new library), 402 (permit)",
  "severity": "medium",
  "scenario": "A step begins with the old library and waits for queue, health, tasks and root folders. The
  folder request may take up to 60 s, and is slow exactly when a disk has trouble. Meanwhile a complete check
  ends and reports 30 files as gone. #choose picks the new library up on purpose ('A whole check has ended in
  the meantime'), plans the vanished files as 'missing', reads one again and sends the search. Only the next
  step looks at the loss and pauses.\n\n'Jetzt prüfen' starts check and step at the same moment
  (handlers.ts:195-199), so this can happen when someone looks into a missing drive. The app may then load a
  file again that is only on an unplugged disk. It is one search per such event. Section 7 says that in this
  case nothing more is searched.",
  "evidence": "test/pruef-3-lost-files.test.ts: 30 movies with files, 5 of them to be upgraded, and all files
  vanish.\n\n'before the step -> lost 30 orders [] files_lost' (correct).\n\n'during the step -> lost 30
  orders [{\"name\":\"MoviesSearch\",\"movieIds\":[61]}]', with the log order search_started, files_lost,
  search_paused.\n\nstore.begin() checks stop, switch, limits and waiting time, but not 'lost'. Nothing
  compares lane.examined with the current check before sending.",
  "fix": "In the permit callback, or at the top of the loop in #choose, stop the step if
  scanner.view(id).checkedAt !== lane.examined. The next step then examines the new check first. In addition,
  begin() could refuse when lost(connection) > 0.",
  "confidence": "shown"
 },
 {
  "number": 3,
  "title": "An app that claims absurd download numbers makes the overview fail for all apps, and with it the
  page on which the connection could be deleted.",
  "file": "src/shared/protocol.ts:133 and 180 (count up to 1e9), src/worker/store.ts:346-354 (sum),
  src/worker/searcher.ts:445 (up to 999999 per search)",
  "severity": "medium",
  "scenario": "A compromised or broken app answers every search with '999999 reports downloaded'. After 1001
  searches within 30 days (5 days at the highest limit, about 20 at the default) the sum for 'lately.grabbed'
  exceeds 1e9. The output check then refuses the whole overview answer, not just this app's part, because the
  check runs after evaluate() in handlers.ts.\n\nFrom then on, Übersicht, Als Nächstes, Verlauf, Offen,
  Hinweise and Verbindungen all fail, because each of them calls look() first (app.js:308, 513, 595, 629, 717,
  762). The owner can no longer delete or edit the bad connection on the page, and sees no state for the
  healthy apps either. It lasts until enough searches are older than 30 days. The stop button still
  works.\n\nThis contradicts the comment in handlers.ts:34 ('must not break the pages: then nobody could
  remove it any more').",
  "evidence": "test/pruef-5-overview.test.ts, with the stand-in app and brings = 999999: 'searches 1001 | days
  5.1 | lately {\"searches\":1001,\"grabbed\":1000998999} | overview: Error: unfit answer, Invalid: invalid
  value: overview.connections[].search.lately.grabbed'. With 936 searches it was still ok. A second, innocent
  Sonarr was connected and is lost from the page as well.",
  "fix": "Cap the number when it is read, for example Math.min(Number(number), 1000) in #follow, or cap the
  sum in broughtSince with MIN(..., 1000000000).",
  "confidence": "shown"
 },
 {
  "number": 4,
  "title": "Titles of a deleted connection can stay readable in worker.db, although the document says they
  disappear at once.",
  "file": "src/worker/store.ts:77 (secure_delete) and 175-186 (remove)",
  "severity": "low",
  "scenario": "Someone has three or more connections whose searches are mixed in the table, and deletes one.
  SQLite overwrites deleted rows, but not old copies of rows that remain in the unused part of a page after
  pages were split or merged. One to three titles of the deleted connection then stay in the file, and in
  every later backup of it.\n\nSection 6 says: 'Eine entfernte Verbindung verschwindet mit ihrem Verlauf
  sofort aus den Dateien des Programms.' The existing test deletes a connection without any history.",
  "evidence": "pruef/traces4.ts uses the real store with random ordinary titles, 300 rounds, and deletes
  connections with store.remove().\n\nFour connections: titles left in 4 of 13 runs, for example 'TAG1Q unter
  Uhrmacherin Eis nach Eis (2020)'. Three connections: 2 of 17 runs. Two connections: none in 8 longer
  runs.\n\nIn all cases the table itself has no such rows any more. In the three-connection runs I also ran
  VACUUM, after which none was left.\n\ntest/pruef-2-deleted.test.ts shows a fixed case (6 places in the
  file).\n\nReplaced sealed keys were never found again in about 10,000 replacements and deletions
  (pruef/keys.ts).",
  "fix": "Run VACUUM after remove() (with PRAGMA temp_store = MEMORY, and without failing the deletion if it
  does not work). Extend the test in secrets.test.ts to several connections with history. Otherwise weaken the
  sentence in section 6.",
  "confidence": "shown"
 },
 {
  "number": 5,
  "title": "A single root folder whose free space is negative or above 2^53 ends all searches of that app for
  good.",
  "file": "src/worker/condition.ts:148 (freeSpace: maybe(int(0, Number.MAX_SAFE_INTEGER)))",
  "severity": "low",
  "scenario": "Radarr or Sonarr has several root folders, and one lies on a mount that reports a nonsense
  size, as some cloud or network file systems do. The strict check refuses the whole folder list. The app
  pauses every ten minutes with 'hat nicht richtig geantwortet', for ever, also for titles in healthy folders.
  Nothing tells the owner that this folder is the cause, or that the limit 0 would help. KONZEPT section 4
  says that a problem with a folder only concerns titles in that folder. Sizes in the queue are read
  leniently, this one is not.",
  "evidence": "test/pruef-4-session.test.ts, second test: three missing movies in a healthy folder, plus a
  second folder '/other'.\n\nfreeSpace 2e12: 3 orders in an hour. freeSpace 2^56: 0 orders, pause
  {code:'no_answer', error:'unexpected_answer'}. freeSpace -1: the same.\n\nThe behaviour of the code is
  shown. I could not check how often real apps report such values, so whether it happens in practice is
  unsure.",
  "fix": "Read freeSpace leniently: a finite number above 2^53 counts as very much, a negative or unusable one
  as null. A null already leads to the pause 'no_space' for this folder only.",
  "confidence": "unsure"
 },
 {
  "number": 6,
  "title": "The memory figures for a compromised app in section 11 are too low for what is new in 0.2.",
  "file": "src/worker/condition.ts:36 (FOLDERS with 50 MB for one item), src/worker/store.ts:250-258 (queued
  kept for 14 days), SICHERHEITSKONZEPT.md section 11, last limit",
  "severity": "low",
  "scenario": "Section 11 says about half a gigabyte permanently and a good gigabyte briefly during a check.
  Two new paths exceed that.\n\n(1) A single root folder entry may have 50 MB and is parsed as a whole. That
  happens before searches, on top of the stored library.\n\n(2) Every item that was ever in the queue is
  remembered for 14 days. An app that names other numbers with every check lets this table grow by up to
  200,000 rows each time. The table is read completely for each overview and each plan. On a small server this
  can end the worker, and the page gets slower with every day.",
  "evidence": "pruef/memory.ts folders-objects: one answer of 49.9 MB ('unmapped' list of empty objects)
  raised the process from 41 MB to a peak of 1454 MB and held up everything for 3.3 s.\n\npruef/queued.ts,
  200,000 new numbers per check and four checks a day, store only: after 7 days 5.6 million rows, 4.1 s for
  one reading, 1016 MB of memory, 230 MB file. The 14 days allow twice as many rows.\n\nFor comparison, a
  hostile queue or task list of 199 MB stayed at about 60 MB.",
  "fix": "Lower the limit for one folder entry to about 5 to 10 MB. Limit the rows per connection in sawQueued
  (for example the newest 200,000). Then measure again, or correct the figures.",
  "confidence": "shown"
 },
 {
  "number": 7,
  "title": "Section 11 does not say that a stolen session can also switch off the space check, the queue pause
  and disabled reasons.",
  "file": "SICHERHEITSKONZEPT.md section 11 (limit 'Wer eine Sitzung gestohlen hat'), src/web/server.ts:126",
  "severity": "low",
  "scenario": "The document names three things that a stolen session can do while searching is on: raise the
  limits up to the fixed maximum, shorten waiting times, delete connections. With the same settings command it
  can also set the free space to 0, so nothing is checked any more. It can raise the queue pause to 1000 and
  give a share to a reason that the owner had set to 0. So searches start at once that the owner had
  deliberately ruled out, and the disk can fill up. The event only says 'Einstellungen geändert', not what was
  changed.\n\nThat this needs no password is your decision. Only the list of consequences is incomplete.",
  "evidence": "test/pruef-4-session.test.ts, first test, after switching on with the password and then using
  only the session:\n\n'full disk | held: [0, \"no_space\"] | settings.set 200 | searches afterwards:
  1'\n'full queue | held: [0, \"queue_full\"] | ... | searches afterwards: 1'\n'reason off | held: [0,
  undefined] | ... | searches afterwards: 1'\n\nThe event has detail null.",
  "fix": "Extend the sentence: also the pauses for full disks and full queues can be switched off, and
  disabled reasons switched on. If wanted, put the changed values into the detail of the event.",
  "confidence": "shown"
 }
]
```
