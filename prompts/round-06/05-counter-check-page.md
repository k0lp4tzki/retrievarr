# Counter-check: Page

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 11:46 (CET) |
| Runtime | 8 min |
| of which thinking | 2 min |
| Answers / tool calls | 9 / 20 |
| Output tokens | 35,728 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/seite-gegen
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
  command with: cd '<workspace>/pruef/seite-gegen' && ...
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
severity or the proposed correction. Files that the finding names are in <workspace>/pruef/seite and may be
read. Ask of each: does it really happen in this code, can it happen in practice, is there a guard elsewhere,
is it one of the final decisions, what is the effect for the owner? Then give a verdict for every number. If
the proposed correction would break something else or is larger than needed, propose a better one.

FINDINGS
[
 {
  "number": 1,
  "title": "The message that the emergency stop did NOT get through disappears by itself within 10 seconds, or
  never appears at all.",
  "file": "src/web/public/app.js:54-73 (showState, stopEverything) and 237-247 (attempt)",
  "severity": "high",
  "scenario": "Searching is on and the overview is open, so it refreshes every 10 s. Wi-Fi, proxy or worker
  stops answering, and the owner presses Notstopp. The page says \"Der Notstopp ist nicht angekommen. Um
  sicherzugehen, beende Retrievarr ganz.\" The next refresh also fails, the sign changes from \"Suche ist an\"
  to \"Stand unbekannt\", showState refills the box, and the sentence is gone. If the refresh fails before the
  stop does, the old button is already detached, so button.after() does nothing and the sentence never
  appears. The owner sees only \"Stand unbekannt\" with a fresh Notstopp button and may think the stop worked,
  while the server keeps searching. The same happens to every error next to a button on the overview: a failed
  \"Suche ausschalten\" loses its reason after at most 10 s.",
  "evidence": "test/seite-b.test.ts, run with bun test. B1: at once \"...Notstopp ist nicht angekommen. Um
  sicherzugehen, beende Retrievarr ganz...\", after 9988 ms only \"Stand unbekanntNotstopp\". B2 (refresh
  fails first): the sentence never appears anywhere on the page. B5: the error next to \"Suche ausschalten\"
  is gone after 9986 ms and the switch is still on. The existing test in states.test.ts only presses the stop
  when the state is already unknown, so it does not see this.",
  "fix": "Keep the failed stop as a variable of its own and let showState draw it until a stop gets through or
  the server reports \"stopped\". For other buttons, let renew() keep an existing .status.bad, or skip the
  automatic refresh while one is shown.",
  "confidence": "shown"
 },
 {
  "number": 2,
  "title": "After a disk was missing, the page tells the owner to click \"Jetzt prüfen\", but that cannot help
  until Radarr or Sonarr has read its folders again.",
  "file": "src/web/public/words.js:257-266 (lost, acceptLossText), README.md:46,
  src/worker/searcher.ts:269-284",
  "severity": "high",
  "scenario": "A disk drops out, and the app forgets 25 or more files. The owner follows the dialog: cancel,
  reconnect the disk, click \"Jetzt prüfen\". Retrievarr only reads the app's database, and the app still
  lists the files as missing until its own next folder scan. The same warning stays. The page offers only one
  other way, \"Sie sind wirklich weg\" and then \"Ja, neu suchen\". Whoever takes it has everything searched
  and loaded again, which is exactly what this guard should prevent. README line 46 adds to this: it says
  nothing is searched \"bis du sagst, dass sie wirklich weg sind\", although the pause also ends by itself
  once the files are back.",
  "evidence": "test/seite-c.test.ts, C3: 25 vanished; \"Jetzt prüfen\" sends only GET system/status,
  config/mediamanagement, qualityprofile, queue/details and movie, and still reports 25. Only after the app's
  own data has the files again does it report 0. src/worker/arr.ts can send only the three search commands, so
  Retrievarr cannot start a folder scan itself. That the apps rescan only about every 24 h (Radarr) or 12 h
  (Sonarr), or on \"Update All\", is from my knowledge of the apps and was not checked here.",
  "fix": "Add the missing step to acceptLossText and lost: \"Schließe es wieder an, lass in Radarr alle Filme
  aktualisieren (Alle aktualisieren), und klicke danach auf Jetzt prüfen.\" Say in the README that it goes on
  by itself once the files are back.",
  "confidence": "likely"
 },
 {
  "number": 3,
  "title": "A settings page left open in one window silently undoes limits that were lowered in another
  window, and says \"Gespeichert.\"",
  "file": "src/web/public/app.js:964-975 (settings, send), src/worker/handlers.ts:249",
  "severity": "medium",
  "scenario": "The settings are open on the PC with 20 an hour and 200 a day. An indexer complains, and the
  owner lowers the limits to 1 and 5 on the phone. Back at the PC, the page still shows 20 and 200, because
  this page is never reloaded. The owner changes only the free space and saves. All values are sent, the
  limits are back at 20 and 200, and the page says \"Gespeichert.\" Searches then run at many times the
  intended rate.",
  "evidence": "test/seite-a.test.ts, A2: after coming back to the tab the fields show 20 and 200, although 1
  and 5 are stored. After changing only minFree and saving, 20 and 200 are stored again.",
  "fix": "Send the values the page was opened with, and refuse with changed_meanwhile if they no longer match
  what is stored. Or reload the fields when the tab becomes visible again and nothing has been typed.",
  "confidence": "shown"
 },
 {
  "number": 4,
  "title": "The dialog for switching on says \"In Radarr ist kein Papierkorb eingerichtet\", although the
  owner has just set one up as the README asks.",
  "file": "src/web/public/app.js:408-421 (switchOn), src/web/public/words.js:278-281,
  src/worker/handlers.ts:206",
  "severity": "medium",
  "scenario": "The README order is: connect, look at the plan, then set up a recycling bin, then switch on.
  Retrievarr read the setting when it connected and reads it again only at the next check, up to 6 hours
  later. So an owner who follows the README is told that every replaced file is gone for good, and has to tick
  \"Trotzdem ohne Papierkorb einschalten\". Nothing says that \"Jetzt prüfen\" would help. The other way
  round, a bin that was removed since the last check is not noticed, and searching goes on without the
  promised confirmation.",
  "evidence": "test/seite-a.test.ts, A3: recycleBin is set to /trash in the stand-in app after the first
  check; the dialog still says \"In Radarr ist kein Papierkorb eingerichtet. Jede ersetzte Datei ist sofort
  und endgültig weg.\" Page and worker both use library.recycleBin from the last full check.",
  "fix": "Read config/mediamanagement freshly for search.on. At the least, add to the notice: \"Gerade erst
  eingerichtet? Dann klicke zuerst auf Jetzt prüfen.\"",
  "confidence": "shown"
 },
 {
  "number": 5,
  "title": "An overview that stays visible stops looking for changes in the dry run, after an emergency stop
  and after a single failed request, and then shows an old state.",
  "file": "src/web/public/app.js:314-315 and 346 (again, isGoingOn), 150-155 (error case of show),
  SICHERHEITSKONZEPT.md:161",
  "severity": "medium",
  "scenario": "The overview is visible on the PC in the dry run. The owner switches searching on from the
  phone. The PC goes on saying \"Probelauf. Es wird nichts gesucht.\" and has no Notstopp button, while
  searches run. After a stop that was lifted on the phone, the PC still says \"Notstopp aktiv\". One failed
  refresh, for example during a restart, leaves \"antwortet nicht\" on the screen although everything works
  again. This lasts until someone clicks or the tab is hidden and shown again. The security document says the
  overview \"fragt regelmäßig nach\", which is not true in the dry run, so the session does end after 24 hours
  there.",
  "evidence": "test/seite-a.test.ts, A1: 0 requests in 12 s, sign \"Probelauf\", card \"Es wird nichts
  gesucht\", while the app had received a search; after a resume elsewhere the sign was still \"Notstopp
  aktiv\" with stopped = false. test/seite-b.test.ts, B3: 12 s after the server was back, the page still said
  \"antwortet nicht\".",
  "fix": "Always call again(true) on the overview, also after an error, perhaps once a minute if nothing is
  going on. Correct the sentence in SICHERHEITSKONZEPT.md if it stays as it is.",
  "confidence": "shown"
 },
 {
  "number": 6,
  "title": "After a restart the card says the app could not be checked \"seit über einem Tag\", although it
  was checked minutes before.",
  "file": "src/worker/searcher.ts:315-318, src/web/public/words.js:222-225 and 197",
  "severity": "medium",
  "scenario": "The server restarts, and Retrievarr is up before Radarr. The first check fails. The time of the
  last check is only kept in memory, so it is unknown now, and the card says \"Wartet, weil sich Radarr seit
  über einem Tag nicht prüfen ließ.\" The owner looks for a fault that has lasted a day, although Radarr is
  just starting. Also after a restart, while the first check is still running (up to 30 minutes are allowed),
  the card says \"Die nächste Suche startet gleich.\", although nothing can start before that check has
  ended.",
  "evidence": "test/seite-c.test.ts, C1: last complete check 35 minutes ago, pause code not_checked. C2:
  during the first check the view is state \"waiting\", next null, which the page turns into \"Die nächste
  Suche startet gleich.\" Cause: checkedAt === null is treated like a check that is older than a day.",
  "fix": "Change the sentence to one that is always true, such as \"Wartet, weil sich Radarr zurzeit nicht
  prüfen lässt.\" For checkedAt === null without an error, show \"Wartet auf die erste Prüfung.\"",
  "confidence": "shown"
 },
 {
  "number": 7,
  "title": "Downloads that are stuck are shown as \"laden schon\", and when they fill the limit the page only
  says to wait, although nothing goes on without the owner.",
  "file": "src/web/public/words.js:174 (alsoLoading), 228-231 (pause_queue_full), 300-305 (loads, loadsWhy)",
  "severity": "medium",
  "scenario": "Radarr has loaded releases but cannot import them without a decision by hand, or the client is
  paused or failed. The overview says \"3 laden schon\", and the plan lists them under \"Lädt schon\". Own
  downloads count in any state, so after 20 of them all searches of this app end. The card says \"Wartet, weil
  in Radarr noch 20 Downloads ausstehen. Weiter geht es, sobald es weniger als 20 sind.\" and offers \"Grenze
  ändern\". That sounds like something that passes by itself. It never does, and the offered link leads to
  raising the limit instead of clearing the queue. The counting itself is a final decision; this is only about
  what the owner is told.",
  "evidence": "test/seite-a.test.ts, A4: three queue entries with status warning, failed and paused give \"3
  laden schon.\" test/seite-c.test.ts, C5 (limit 3, downloads that wait for an import by hand): 3 searches,
  and still 3 after five more days, pause queue_full.",
  "fix": "Say \"stehen schon in der Warteschlange\" instead of \"laden schon\". Add to pause_queue_full:
  \"Hängt dort etwas fest, sieh in Radarr unter Aktivität nach.\" Download.moving is already known, so the
  number of stuck ones could be named.",
  "confidence": "shown"
 },
 {
  "number": 8,
  "title": "Three README sentences promise something other than what happens: evenly spread searches, a pause
  for indexer problems, and an emergency stop on every page.",
  "file": "README.md:43, 45, 47",
  "severity": "low",
  "scenario": "(1) \"höchstens 5 Suchen pro Stunde und 50 in 24 Stunden, gleichmäßig verteilt\" reads as one
  search about every half hour, all day. In fact one runs every 12 minutes for ten hours, and then none for
  about 14 hours, which looks like a fault. (2) \"meldet sie Probleme mit Indexern oder Download-Client ...
  dann wartet Retrievarr\": with one failing indexer out of several it goes on searching, so an owner who
  relies on the pause is wrong. (3) \"Notstopp: Er steht auf jeder Seite\": in the dry run there is no such
  button, so whoever looks for it before switching on does not find it.",
  "evidence": "(1) test/seite-c.test.ts, C4: with the defaults the fiftieth search is after 9.8 h, the longest
  gap is 14.2 h and the usual gap 12 min. (2) src/worker/condition.ts, problemIn: an IndexerStatusCheck stops
  the searches only with type \"error\", that is when all indexers fail. (3) src/web/public/app.js:61: the
  button exists only for the states \"on\" and \"unknown\"; A1 shows the sign \"Probelauf\" without it.",
  "fix": "(1) \"Innerhalb einer Stunde sind sie gleichmäßig verteilt, bei 5 also alle 12 Minuten eine. Sind
  die 50 verbraucht, geht es erst am nächsten Tag weiter.\" (2) \"ist laut App kein Indexer oder kein
  Download-Client bereit\". (3) \"Sobald die Suche eingeschaltet ist, steht er auf jeder Seite.\"",
  "confidence": "shown"
 }
]
```
