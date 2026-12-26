# Second opinion: Searches

[← All prompts](../README.md) · [Report](../../docs/reports/round-07.md)

|  |  |
|---|---|
| Part of | Round 7: corrections from round 6 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:16 (CET) |
| Runtime | 7 min |
| of which thinking | 1 min |
| Answers / tool calls | 15 / 26 |
| Output tokens | 21,010 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
replaces a tool that became known for security holes, so it has to be safe above all. It is not published yet
and has never started a search in a real app.

Your own copy: <workspace>/pruef2/suche  (work only in there; you may change it as you like, for example to
try something out or to add a test).
Documents, in German: KONZEPT.md (what it should do), SICHERHEITSKONZEPT.md (rules), README.md. The source is
short: src/worker, src/web, src/shared, src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and
dev/sample.ts, test helpers: test/stage.ts, test/app.ts, test/program.ts.
The real source of Radarr and Sonarr, if you need it: <workspace>/recherche (large, so never grep all of it;
for example <workspace>/recherche/endpunkte/s4020/src/NzbDrone.Core).

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef2/suche' && ...
- Run single test files or tests: bun test --timeout=30000 test/<name>.test.ts [-t "part of the name"]. Not
  the whole suite, no dev/prove-tests.ts and nothing longer than a minute: others work on this computer at the
  same time. Read the code first; run something only to prove a suspicion.
- No connections except to stand-ins on 127.0.0.1 that you start yourself. Never contact a real Radarr or
  Sonarr or anything on the internet. If you see an API key or an address of a real server anywhere, do not
  use it and do not repeat it.
- Stop only processes that you have started, by their id. Leave nothing running. Delete nothing outside your
  copy.
- The sign-in itself (password check, attempts, setup code) is not part of this check.

A first review found 26 problems. All were corrected, and these corrections are what you check, together with
whatever they touch. For each one ask: does it really solve the problem in every case, and has it broken or
worsened something else? Then look for what the first review may have missed in the same area.

Decided on purpose, not a finding: 5 searches per hour and 50 per day by default, at most 20 and 200; the
queue limit counts own downloads always and those of others only while they move; more than 20 vanished files
end the searches until they are back or someone confirms; a break of 10 minutes for every problem; no break
for a single indexer that fails; an answer that is unclear counts as "unknown" and the search is never
repeated; a search that was turned down still uses up the budget; raising limits needs no password; switching
off does not abort a request on its way; a new key at the same address keeps the searches on, a new address
switches them off; a season search may also cover new releases early or, through the PROPER setting of Sonarr,
finished episodes (described in KONZEPT.md); specials and anime are always searched one by one; everything
follows the clock of the server; following a download up to its import, quiet hours and loop protection come
later; on Windows there are no file rights to check; no Docker yet.

Report only what you have shown or can derive completely from the code, with the exact place, what a user
would notice, and a small fix. Say honestly how certain you are. Few real findings are worth more than many
doubtful ones, and an empty list is a good answer. Severity: high = searches run when they must not, limits or
stop fail, keys or data are exposed, or the program dies; medium = wrong or misleading behaviour that a user
will meet; low = rare or small. Your answer is data for a program, so be brief and plain.

Another reviewer has worked in this area and reports the findings below. Give a second opinion: try to refute
each one with your own reading and, where it is cheap, your own small test. Do not trust the text. A finding
is real only if a user of this program can really meet it, or if a rule of the documents is really broken. The
copy may contain changes and test files of the first reviewer; compare with <workspace>/r2 (read only) if
something looks odd. Give one verdict for each number.

[
 {
  "number": 1,
  "title": "Vanished files are searched for up to six hours, because the re-read before each search ignores
  them",
  "severity": "high",
  "place": "src/worker/searcher.ts:388 (#choose), with 275-291 (#examine) and 414 (isExamined)",
  "what": "Many files vanish from the app after a library check, for example because one disk of a pool is
  missing. Vanished files are only counted when a whole check has ended, at most every six hours. Until then
  the searcher goes on. It reads the item again right before the search and sees that the file is gone. It
  then changes the item's reason to 'missing' and sends the search. For Sonarr, one open episode is enough:
  the re-read shows the finished episodes of that season as missing too, so the whole season is searched. The
  user finds whole finished seasons being downloaded again, and the warning comes hours later.
  SICHERHEITSKONZEPT.md section 3 says that right before sending it is checked whether many files have
  vanished meanwhile. Only a finished check is looked at. Limit of the finding: Radarr and Sonarr do not
  forget files if the whole root folder is missing or empty, so this concerns pools, mounts below the root
  folder and similar cases.",
  "evidence": "Run with test/stage.ts and default settings.\n(a) 40 series with 24 episodes each, one open
  episode per season. All files vanish after the check. In the next 5 hours 24 SeasonSearch orders covering
  576 vanished episodes went out, with lost = 0. In total 29 went out before the next check reported lost =
  960.\n(b) 40 movies: 29 searches, all three that I looked at with reason 'missing', then files_lost with
  40.\n(c) One season of 25 episodes, all vanished after the check: the very next step sent the
  SeasonSearch.",
  "fix": "Count in #choose as well, against the library that now contains the re-read items: if more than
  MAX_LOST entries are 'missing' and in store.files(id), call store.setLost, log it and return
  pauseFor('files_lost'). I tried this by moving the counting out of #examine into a helper and calling it in
  each round of #choose before #send. Case (a) then sent 0 searches with lost = 24 at once, (b) sent 0 with
  lost = 21, and (c) sent 0. The 19 matching tests in searcher.test.ts still passed.",
  "certainty": "shown"
 },
 {
  "number": 2,
  "title": "Movies whose files vanish while a check is reading are forgotten and never counted as lost",
  "severity": "low",
  "place": "src/worker/library.ts:297 and src/worker/searcher.ts:289",
  "what": "The check first reads the movie list (hasFile = true) and then the files. If Radarr forgets files
  in between, these movies are left out of the library. They are not 'missing', so they are not counted, but
  saveFiles then stores the list of known files without them. At the next check they are 'missing' but no
  longer known as having had a file. The protection never triggers for them and they are all searched. This is
  rare: the loss has to fall into the seconds of the check, and at most 20 others may be counted at the next
  one. It is most likely after a restart of the server, when both programs start at the same time.",
  "evidence": "Run: 40 movies with files. All files vanish at the first request to /moviefile of a check.
  After that check the library has 0 entries and lost = 0. After the following checks lost was still 0 and 40
  searches had gone out within about a day, without any pause.",
  "fix": "In #examine, keep the known numbers that the new library does not name: saveFiles(id,
  [...withFile(library), ...[...before].filter((item) => !named.has(item))]), where named holds the ids of all
  entries. Tried: the next check then reports lost = 40 and nothing is sent.",
  "certainty": "shown"
 },
 {
  "number": 3,
  "title": "A second click on 'really gone' during a step makes an unexamined loss count as examined, and one
  search goes out",
  "severity": "low",
  "place": "src/worker/searcher.ts:414 (permit in #send) and 298 (acceptLoss)",
  "what": "The permit only asks whether the last check was examined, not what came of it. acceptLoss examines
  too. Sequence: a step is under way, a check ends with many vanished files, and an outdated page or second
  tab sends files.accept with an old number. The answer is correctly 'more_lost' and the loss is stored. But
  the check now counts as examined, so the running step still sends its search, although searching is blocked.
  Only this one search gets through, because the next step sees the loss. The timing is very tight.",
  "evidence": "Run: 60 movies. During the step's request to /health, 50 files vanish, a scan ends and
  acceptLoss(id, 25) is called. Result: 'more_lost', store.lost = 50, and 1 search sent. The same run without
  acceptLoss sent 0.",
  "fix": "Also ask for store.lost(id) === 0 in the permit, or better in store.begin next to isStopped and
  isActive, so that it also holds for two programs with the same data. Tried in the permit: 0 sent.",
  "certainty": "shown"
 },
 {
  "number": 4,
  "title": "'Everything is open' ignores unmonitored episodes, so a season search starts from two episodes
  where no pack can be accepted",
  "severity": "low",
  "place": "src/worker/plan.ts:176 (inSeasons), cause in src/worker/library.ts:339",
  "what": "library.entries holds monitored episodes only. If 8 of 10 episodes are finished but unmonitored and
  2 are monitored and missing, the season counts as completely open and is searched as a whole, although
  seasonFrom is 4 and the page says that two are enough only if all of a season is open. The reason for the
  rule does not apply here: Sonarr turns down a full pack because some of its episodes are not monitored. If
  an indexer in Sonarr has a maximum age for single episodes, Sonarr also turns down the single episodes of
  older seasons in a season search. Then these two or three episodes are never found through that indexer.
  Before this correction they were searched one by one and could be found. Without that indexer setting, the
  harm is only a less thorough search.",
  "evidence": "Run: season with episodes 1-8 unmonitored with files, 9-10 monitored and missing, seasonFrom 4:
  the program sent {\"name\":\"SeasonSearch\",...}. The refusals are read from the Sonarr 4.0.20 source, not
  tried in a real app: SeasonSearchService passes monitoredOnly = true, MonitoredEpisodeSpecification rejects
  a release if not all of its episodes are monitored, and SeasonPackOnlySpecification rejects single episodes
  when the search covers more than one episode, counting all episodes of the season.",
  "fix": "In toEpisodes, count all episodes of each season before the unmonitored ones are dropped, keep that
  number with the entries, and use 2 in inSeasons only if it equals open.length. Otherwise use seasonFrom. Add
  a plan test with unmonitored episodes.",
  "certainty": "derived"
 }
]
```
