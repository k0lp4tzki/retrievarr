# What is still missing?

[← All prompts](../README.md) · [Report](../../docs/reports/round-06.md)

|  |  |
|---|---|
| Part of | Round 6: version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 12:15 (CET) |
| Runtime | 15 min |
| of which thinking | 7 min |
| Answers / tool calls | 21 / 43 |
| Output tokens | 69,229 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary code review of our own unreleased project before it is delivered. The project is
Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile). Version 0.1 only read. Version 0.2 is new: it starts searches, with limits, waiting times and an
emergency stop.

YOUR FOLDER: <workspace>/pruef/rest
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
  command with: cd '<workspace>/pruef/rest' && ...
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

YOUR PART: four others have reviewed the project, each a part of it. Below is what they looked at and found.
Find out what nobody has looked at, and look at it yourself. Useful questions: Which promise in KONZEPT.md
(sections 4 to 7) or SICHERHEITSKONZEPT.md (sections 2, 3, 5, 6, 7 and 11) about searching has neither a test
nor was it checked by one of the four? What happens when version 0.2 starts with the data of version 0.1, or
after "bun run reset-login"? What happens over weeks: does anything grow without end, does anything get
slower, does the log get flooded? What happens at the borders between the parts, for example when web and
worker restart separately (src/start.ts), or when the worker takes long to answer? Report as described above,
and do not repeat what was found already.

WHAT THE OTHERS DID
[
 {
  "part": "suche",
  "covered": "READ COMPLETELY: searcher.ts, store.ts, plan.ts, scanner.ts, arr.ts, library.ts, condition.ts,
  handlers.ts, connections.ts, worker/main.ts, worker/server.ts, start.ts, boot.ts, protocol.ts, README,
  KONZEPT, SICHERHEITSKONZEPT, stage.ts, trouble.test.ts, half-year.test.ts, fake-arr.ts. searcher.test.ts
  only in large parts.\n\nTRIED, WITHOUT A DEFECT:\n- Twelve cases (nothing, off, off and on, stop, stop and
  resume, all reasons off, lower queue limit, delete, new key, check now, waits anew, program ends) at each of
  the six requests of a step: no search after stop, switching off or deletion except the one already on its
  way, nothing twice (test/probe-actions.test.ts). In that run nothing was searched after \"new key\"; the
  cause was my simulated day, which gave the check no real time. A separate run with real time went on
  normally.\n- Exactly one failing database call at every place of three steps, also with a refused order:
  nothing twice, nothing blocked.\n- fetch of Bun 1.4.5 does not repeat a POST by itself if a kept connection
  is closed or reset after the order was read.\n- Answers with status 500 or 404 whose body never ends do not
  hang. Time limits also fire under constant garbage collection.\n- A weekly or daily running series with 0 to
  14 days for new releases: its season keeps getting searches (test/probe-turn.test.ts).\n\nSEEN, BUT NOT
  REPORTED AS A FINDING: if the app answers for one single movie or series with an error every time, although
  the complete check works, that item stays first in the plan and nothing else in that app is searched any
  more. The page only says that the app did not answer properly. With the stand-in app: 0 of 5 searches in 3
  days (last test in test/probe-turn.test.ts). I know of no real case in which Radarr or Sonarr do this for
  one item only, so I left it out.\n\nBY READING ONLY: change to a new address during a step, two programs
  with the same data, command numbers given again, the app losing its commands, clock set back, sleep, several
  connections, libraries with very many items.\n\nNOT DONE: whole test suite, half-year.test.ts with other
  seeds, load measurements with 100,000 items or more, Linux and macOS (including os.uptime during sleep
  there), a real full disk, real sleep of the computer.\n\nLEFT IN MY FOLDER: test/probe-actions,
  probe-checknow, probe-events, probe-once, probe-turn (.test.ts), probe/locked-worker.ts,
  probe/locked-program.ts. They mostly print results instead of checking them. src is unchanged.",
  "findings": [
   "If a check of the library ends while a step is waiting for an answer, a file that has just vanished with
   many others is still searched, although more than 20 vanished files should end all searches.",
   "A single failed read of the database in one of the two timers ends the whole program, page included,
   instead of causing a pause.",
   "If the clock is set forward by a week or more while the program runs, everything it has just searched is
   due again at once and is searched a second time.",
   "Whoever confirms that 25 files are really gone also confirms all others that a newer check has found
   missing in the meantime, without having seen their number."
  ]
 },
 {
  "part": "regeln",
  "covered": "Read completely: plan.ts, library.ts, condition.ts, arr.ts, searcher.ts (with the end of a
  search), scanner.ts, hints.ts, the relevant parts of store.ts, schema.ts, protocol.ts and words.js,
  KONZEPT.md, README.md, test/stage.ts, dev/fake-arr.ts, dev/sample.ts and the related existing
  tests.\n\nCompared with the sources of Radarr 5.10.4 / 7.1.2 and Sonarr 4.0.10 / 4.0.20 by reading, never
  against a real app:\n- queue/details, health, rootfolder, command list, single command, posting an order,
  single movie, single series, moviefile and episodes of one season: paths, parameters, field names, spelling
  of the states and 404 answers fit in all four versions.\n- Health: DownloadClientCheck (warning = none),
  DownloadClientStatusCheck, IndexerStatusCheck and IndexerLongTermStatusCheck (error = all),
  IndexerSearchCheck and its interactive exception are read the right way round in both apps and versions.
  Free space and unreachable root folders are read correctly.\n- End of a search: the final message text and
  lastSearchTime (standard and daily seasons, no indexer) agree with how the program reads them.\n- Sorting
  into reasons, locked files, profiles without upgrades and files with several episodes agree with the apps'
  decision rules. A series has one profile, so a season cannot have several. Unmonitored series, seasons and
  episodes are not searched.\n\nRun: one temporary file, test/zz-regeln.test.ts in my folder, 7 tests passing.
  They print the program's behaviour rather than assert it. It uses only the stand-in app. No other tests were
  run and nothing else was changed.\n\nLooked at and not reported, because it is deliberate, tested or a final
  decision:\n- An entry that stays in the queue (also finished but refused at import) keeps its title out of
  the search as long as it stands there, and an entry with only the series known keeps the whole series out.
  The same test file, test 'E', shows this 200 days later. The page names the queue as the reason, and
  existing tests demand this behaviour.\n- Specials and anime one by one, a season search that covers new
  releases early, a season in progress that is searched weekly because a new episode joins it, films with
  'Announced' counted from the cinema date that Radarr names.\n\nNot checked: SICHERHEITSKONZEPT.md, the page
  itself in a browser, behaviour with very large libraries, and any real answer of a real app. What the real
  apps do in the findings is concluded from their source code.",
  "findings": [
   "A season search also lets Sonarr download PROPERs for the finished episodes of that season, although the
   program treats finished files as untouchable in a search.",
   "A completely missing season with only 2 or 3 episodes is always searched episode by episode, and Sonarr
   refuses every season pack in such a search, so a title that exists only as a pack is never found.",
   "After a change of the language in a Radarr profile (or of the minimum score step in either app) the
   waiting times do not start again, although KONZEPT.md promises it.",
   "If an indexer in Sonarr only allows season packs for older seasons, a season with 4 or more open episodes
   plus one finished or unmonitored one is searched again and again without any chance.",
   "A film for which Radarr has no date but only this year as its year counts as released and is searched at
   once, even if it is only announced."
  ]
 },
 {
  "part": "schutz",
  "covered": "**Read completely:** the three documents, src/shared/protocol.ts, schema.ts, log.ts, guard.ts,
  address.ts and throttle.ts, src/web/server.ts, auth.ts, store.ts, net.ts and worker-client.ts, and
  everything in src/worker except languages.ts. Also src/start.ts and boot.ts, and the parts of app.js,
  shared.js and words.js that concern stop, polling, settings and deleting. Of the tests: switches, states,
  controls, robust, source, stage, app, parts of secrets and searcher, and the stand-in app.\n\n**Checked and
  found in order:**\n- Exactly search.on, search.resume and files.accept ask for the password. I found no
  other command that switches searches on, ends the stop or clears the vanished files. The five attempts are
  shared with the change of password, and the session is asked about again after the password check.\n- The
  command list is as narrow as promised: no key comes out, no free path, no name of something to search.\n-
  The only POST to the apps is built from three fixed commands with one checked number. Redirects are not
  followed.\n- In the code, stop, switch, limits and the 7 days are asked again in the same database step that
  notes the search. I did not test the limits myself.\n- Titles with line breaks, zero bytes, control
  characters, direction marks, lone surrogates and 300 characters pass store, history and log without faking a
  log line.\n- Hostile queue and task lists of 199 MB end with too_large or a timeout at about 60 MB of
  memory. The longest standstill was about 3 s. A deeply nested folder answer is refused cleanly.\n- Replaced
  sealed keys do not stay in the file.\n\n**Run:** the existing tests secrets, switches and condition (all
  pass), and my own tests and scripts.\n\n**Left in the folder:** test/pruef-1 to pruef-5, of which 2, 3 and 5
  fail on purpose because they show a finding, and pruef/*.ts. One of my early test runs took 78 s, longer
  than you asked for. I shortened that test afterwards.\n\n**Not done:**\n- No really full volume. The write
  errors in finding 1 are simulated.\n- Nothing under Linux, so socket and file rights were only read.\n- Two
  programs at once, changed clocks and the half-year simulation were not repeated.\n- Signing in was left out
  as asked. languages.ts, the look of the page and the English texts were not reviewed.\n- I did not measure
  how the page behaves with a full queued table through the whole program, only the store.",
  "findings": [
   "With a full disk the emergency stop fails: the web process answers 500, usually before it has told the
   worker anything.",
   "A search still goes out although more than 20 files have vanished, if the check that notices this ends
   while a search step is under way.",
   "An app that claims absurd download numbers makes the overview fail for all apps, and with it the page on
   which the connection could be deleted.",
   "Titles of a deleted connection can stay readable in worker.db, although the document says they disappear
   at once.",
   "A single root folder whose free space is negative or above 2^53 ends all searches of that app for good.",
   "The memory figures for a compromised app in section 11 are too low for what is new in 0.2.",
   "Section 11 does not say that a stolen session can also switch off the space check, the queue pause and
   disabled reasons."
  ]
 },
 {
  "part": "seite",
  "covered": "Read completely: README.md, KONZEPT.md, SICHERHEITSKONZEPT.md, app.js, shared.js, login.js,
  words.js, style.css, and in src/worker searcher, plan, condition, store, scanner, handlers, library, hints,
  arr and connections. In src/web I read server, auth, store and worker-client, plus the tiny browser and the
  page tests. I compared the German sentences on the page and in README and KONZEPT with the code. The English
  ones I read along, mainly looking for differences from the German.\n\nMy scripts are test/seite-a.test.ts,
  test/seite-b.test.ts and test/seite-c.test.ts in the review folder. Most of these tests pass when the defect
  is present. All of them passed in their last run; C3 first failed because of a mistake in my test (the clock
  did not move) and passes since I corrected it.\n\nOne more thing shown but not listed, because it needs an
  unusual delay: if an overview answer from before the stop arrives after the stop's own refresh, the sign
  beside the menu turns back to \"Suche ist an\" and stays that way, while the card says \"Angehalten durch
  den Notstopp\" (B4). look() calls showState without checking whether a newer answer was already
  shown.\n\nLooked at in the code and found in order: double clicks (buttons are off while sending), wrong
  password in a confirmation, too many wrong passwords (the waiting time is named), expired session (leads to
  the login), a connection deleted in another window (is named), and focus after a dialog. Text typed on
  Einstellungen, Offen and Konto survives refreshes, but is lost without a question when leaving the
  page.\n\nKnown but judged minor: while a dialog is open the browser blocks everything behind it, so Notstopp
  needs one click on \"Abbrechen\" first, and during sending it cannot be reached at all. Requests from the
  page have no time limit of their own. After the last \"Weitere anzeigen\" the button is hidden, so the
  keyboard focus probably falls back to the start of the page.\n\nNot done: a real browser, so layout,
  colours, phone view and screen readers are judged from the code only. No real Radarr or Sonarr, so their
  folder scan times are from memory. The full test suite, start.ts, reset-login and the demo were not run,
  only read. The SICHERHEITSKONZEPT was checked only where it describes behaviour the owner can see.",
  "findings": [
   "The message that the emergency stop did NOT get through disappears by itself within 10 seconds, or never
   appears at all.",
   "After a disk was missing, the page tells the owner to click \"Jetzt prüfen\", but that cannot help until
   Radarr or Sonarr has read its folders again.",
   "A settings page left open in one window silently undoes limits that were lowered in another window, and
   says \"Gespeichert.\"",
   "The dialog for switching on says \"In Radarr ist kein Papierkorb eingerichtet\", although the owner has
   just set one up as the README asks.",
   "An overview that stays visible stops looking for changes in the dry run, after an emergency stop and after
   a single failed request, and then shows an old state.",
   "After a restart the card says the app could not be checked \"seit über einem Tag\", although it was
   checked minutes before.",
   "Downloads that are stuck are shown as \"laden schon\", and when they fill the limit the page only says to
   wait, although nothing goes on without the owner.",
   "Three README sentences promise something other than what happens: evenly spread searches, a pause for
   indexer problems, and an emergency stop on every page."
  ]
 }
]
```
