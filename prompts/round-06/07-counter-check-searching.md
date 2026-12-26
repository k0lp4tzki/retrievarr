# Counter-check: Searching

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 11:52 (CET) |
| Runtime | 8 min |
| of which thinking | 2 min |
| Answers / tool calls | 14 / 27 |
| Output tokens | 29,542 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/suche-gegen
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
  command with: cd '<workspace>/pruef/suche-gegen' && ...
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
severity or the proposed correction. Files that the finding names are in <workspace>/pruef/suche and may be
read. Ask of each: does it really happen in this code, can it happen in practice, is there a guard elsewhere,
is it one of the final decisions, what is the effect for the owner? Then give a verdict for every number. If
the proposed correction would break something else or is larger than needed, propose a better one.

FINDINGS
[
 {
  "number": 1,
  "title": "If a check of the library ends while a step is waiting for an answer, a file that has just
  vanished with many others is still searched, although more than 20 vanished files should end all searches.",
  "file": "src/worker/searcher.ts:248 (#examine runs only at the start of a step), 312 (store.lost is asked
  only once), 362-377 (#choose takes the newest library from the scanner)",
  "severity": "medium",
  "scenario": "Searches are on. A pause has just passed or is being cut short, for example because Radarr had
  trouble with a disk. The disk is missing and Radarr has forgotten its files. The owner clicks \"Jetzt
  prüfen\": scan.start starts the check and a step at the same moment. The step sees no loss yet (lost = 0).
  While it asks for queue, health and folders, the check ends with 60 missing files. #choose then takes this
  new library, which nobody has compared with the known files, reads the first vanished movie again and sends
  its search. Only the next step notices the 60 files and stops. The same happens if the regular check ends
  during a step. Effect: one search, and possibly a download, for a file that is only on a missing disk. It is
  at most one per incident, but README and SICHERHEITSKONZEPT promise that nothing is searched there until
  someone confirms. The folder check does not help if the folder itself is still reachable, for example with
  several disks behind one path.",
  "evidence": "test/probe-checknow.test.ts (handler scan.start, 60 vanished files, one item due): one order is
  sent for a vanished film while store.lost is still 0, and afterwards lost = 60. This happens when the
  folders answer at once and also when they take 300 ms. test/probe-events.test.ts: the check ends during each
  of the five read requests of a step (queue, health, command, rootfolder, movie/#). In all five cases one
  search for a vanished film goes out, and none after that. The comment at line 367 covers a check that ends
  in between, but only for justRead, not for vanished files.",
  "fix": "In the loop of #choose, right after `if (!library) return null;`: `this.#examine(id, lane); if
  (this.parts.store.lost(id) > 0) return null;`. #examine does nothing if the check is already known. I tried
  this in my copy: 0 searches in all cases of both probes, and test/searcher.test.ts still passes (83 of 83).
  The file is back in its original state.",
  "confidence": "shown"
 },
 {
  "number": 2,
  "title": "A single failed read of the database in one of the two timers ends the whole program, page
  included, instead of causing a pause.",
  "file": "src/worker/searcher.ts:107 and 170-172 (#stepAll); src/worker/scanner.ts:44 and 57-58 (scanDue)",
  "severity": "medium",
  "scenario": "Retrievarr runs unattended. Another program keeps worker.db closed to readers for more than 3
  seconds, or a read fails once. Possible causes are a backup or virus scanner on Windows, a tool with an
  exclusive transaction, or a short failure of the disk or network drive. If a 15-second tick falls into that
  time, connections.list() throws directly in the setInterval callback, outside of the try in step(). Bun ends
  the worker with code 1, and start.ts then ends the web process too. Without a service that restarts it,
  nothing is searched any more and the page is gone. A second effect follows from the code (not run): an
  emergency stop that could not be written because of the same lock lives only in memory, so it is lost with
  this crash, and after a restart the searches go on.",
  "evidence": "probe/locked-worker.ts (real worker process, BEGIN EXCLUSIVE held by a second program):
  \"SQLiteError: database is locked at list (connections.ts:53) at #stepAll (searcher.ts:171)\", WORKER ENDED
  with code 1. probe/locked-program.ts (src/start.ts): \"bun run start\" has ended with code 1 after 17.1 s,
  same stack. A lock that begins and ends between two ticks does no harm. scanDue has the same gap: it is
  async and called with void, and a separate check showed that Bun 1.4.5 also ends with code 1 on an unhandled
  rejection. There is no handler for uncaught errors in src. Inside step() everything is caught: with exactly
  one failing store call at every possible place (test/probe-once.test.ts), nothing crashed, blocked or was
  sent twice.",
  "fix": "Catch and log errors in both timers: in #stepAll put a try/catch around connections.list(), and in
  Scanner.start use `this.scanDue().catch(...)` with a log line. The next tick tries again by itself.",
  "confidence": "shown"
 },
 {
  "number": 3,
  "title": "If the clock is set forward by a week or more while the program runs, everything it has just
  searched is due again at once and is searched a second time.",
  "file": "src/worker/plan.ts:113-129 (datesOf) and src/worker/store.ts:366-372 (isRecent) use only the date
  of the computer; src/worker/searcher.ts:88-89 and 404 keep an independent clock only for the limits",
  "severity": "low",
  "scenario": "A small computer without a battery-backed clock was off for ten days and starts with its old
  date. Radarr runs on the same computer and has the same wrong date. Retrievarr checks and starts searching.
  Then the clock is set right over the network. The items searched minutes ago now look ten days old, both in
  the attempts of Retrievarr and in lastSearchTime of Radarr, and are searched again. The hourly and daily
  limits hold, because they also use the time since the start of the computer. So only the few searches
  between start and correction are doubled. If the app runs elsewhere with a correct clock, its own date
  prevents this.",
  "evidence": "test/probe-once.test.ts, \"the clock is set right by ten days while the program runs\": 3
  movies, 3 orders in the first hour, jump(+10 days), 6 orders one hour later. Each movie was searched twice
  within about two hours. test/half-year.test.ts does not report this, because its isRecent accepts whichever
  of the two clocks shows more time (line 123). It may therefore be a known compromise, but README and KONZEPT
  say without exception that nothing is searched again before 7 days.",
  "fix": "Keep the time by elapsed() for each item sent since the program started, like #sent, and leave out
  items sent less than 7 days ago by that clock (in the plan and in the permit). After a restart nobody can
  know. Otherwise name this limit in the documents.",
  "confidence": "shown"
 },
 {
  "number": 4,
  "title": "Whoever confirms that 25 files are really gone also confirms all others that a newer check has
  found missing in the meantime, without having seen their number.",
  "file": "src/worker/searcher.ts:286-292 (acceptLoss); src/worker/handlers.ts:228-233;
  src/web/public/app.js:349-355 (sends only the connection)",
  "severity": "low",
  "scenario": "The page says that 25 files have vanished. The owner really deleted those and opens the
  confirmation, which says \"Es geht um 25 Dateien\". While the window is open, the next check ends, and now a
  whole disk is missing. The owner types the password and confirms. acceptLoss saves the newest library as the
  new normal state, so all 300 files count as confirmed. The protection is then off for this disk, and
  Retrievarr searches for them bit by bit, up to 50 a day. It takes an unlucky moment: the check has to end
  between opening the window and confirming, or up to 15 seconds before the window is opened.",
  "evidence": "test/probe-once.test.ts, \"more files have vanished than the ones someone says yes to\":
  overview shows lost = 25, a check then finds 300 missing, overview still shows 25, files.accept is called.
  Result: { shown: 25, stillShown: 25, lostAfterwards: 0, ordersInADay: 51 } (the 51st falls just after the
  first 24 hours).",
  "fix": "Send the number shown along with files.accept, and refuse if the number for the current library is
  higher (for example with the existing code changed_meanwhile), so that the page shows the new number
  first.",
  "confidence": "shown"
 }
]
```
