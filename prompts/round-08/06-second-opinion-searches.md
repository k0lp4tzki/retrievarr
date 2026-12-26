# Second opinion: Searches

[← All prompts](../README.md) · [Report](../../docs/reports/round-08.md)

|  |  |
|---|---|
| Part of | Round 8: corrections from round 7 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 14:02 (CET) |
| Runtime | 7 min |
| of which thinking | 1 min |
| Answers / tool calls | 11 / 19 |
| Output tokens | 13,729 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
has to be safe above all. It is not published yet and has never started a search in a real app.

Your own copy: <workspace>/pruef3/suche  (work only in there; you may change it as you like, for example to
try something out or to add a test).
In it: funde-03.txt = the 18 findings of the last review with a second opinion each. aenderungen.diff =
everything that was changed to correct them (lines with ">" are new). Documents, in German: KONZEPT.md (what
it should do), SICHERHEITSKONZEPT.md (rules), README.md. Source: src/worker, src/web, src/shared,
src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and dev/sample.ts, test helpers: test/stage.ts,
test/app.ts, test/program.ts, test/browser.ts.
The real source of Radarr and Sonarr, if you need it: <workspace>/recherche (large, so never grep all of it;
for example <workspace>/recherche/endpunkte/s4020/src/NzbDrone.Core).

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef3/suche' && ...
- Run single test files or tests: bun test --timeout=30000 test/<name>.test.ts [-t "part of the name"]. Not
  the whole suite, no dev/prove-tests.ts and nothing longer than a minute: others work on this computer at the
  same time. Read the code first; run something only to prove a suspicion.
- No connections except to stand-ins on 127.0.0.1 that you start yourself. Never contact a real Radarr or
  Sonarr or anything on the internet. If you see an API key or an address of a real server anywhere, do not
  use it and do not repeat it.
- Stop only processes that you have started, by their id. Leave nothing running. Delete nothing outside your
  copy.
- The sign-in itself (password check, attempts, setup code) is not part of this check.

This is the third look at the program, so keep to the corrections and whatever they touch. For each one ask:
does it really solve the problem in every case, and has it broken or worsened something else?

Decided on purpose, not a finding: 5 searches per hour and 50 per day by default, at most 20 and 200; the
queue limit counts own downloads always and those of others only while they move; more than 20 vanished files
end the searches until they are back or someone confirms; a break of 10 minutes for every problem; an answer
that is unclear counts as "unknown" and the search is never repeated; a search that was turned down still uses
up the budget; raising limits needs no password; switching off does not abort a request on its way; a new key
at the same address keeps the searches on, a new address switches them off; a season search may also cover new
releases early or, through the PROPER setting of Sonarr, finished episodes (described in KONZEPT.md); specials
and anime are always searched one by one; everything follows the clock of the server; both processes run as
the same user until there are containers; following a download up to its import, quiet hours and loop
protection come later; on Windows there are no file rights to check; no Docker yet. A list that someone has
made longer is no longer refreshed by itself.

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
  "title": "The whole check started by a search can fall into the middle of a loss and split it into two
  halves of up to 20 files, so nobody is warned",
  "severity": "low",
  "place": "src/worker/searcher.ts:291 (#examine), triggered by src/worker/searcher.ts:400 (#choose)",
  "what": "Radarr and Sonarr notice a missing disk one movie or series after the other, so a loss takes
  minutes or longer. The new check starts when the first vanished file is noticed, which can be in the middle
  of that. If up to 20 files are gone at that moment, #examine drops them from the known files and counts from
  zero again. If the next check finds up to 20 more, that also counts as harmless. A loss of 21 to 40 files,
  or more if it is slow, can then be searched again completely, with no warning and no pause. Before this
  correction, the known files were normally renewed only every six hours, so the same loss stopped the
  searches at the next regular check. The correction is still a clear improvement overall. Only this case got
  worse.",
  "evidence": "Run with test/stage.ts: 60 open movies with files, 18 vanish just before a search is due and 18
  more a few minutes later. Current code: all 36 were searched again, lost = 0, no files_lost line in the log.
  Same run with the new block in #choose removed: 21 searches, then lost = 36 and everything stopped. It needs
  unlucky timing. In 96 runs with random libraries (60 to 400 movies, 30 to 200 files vanishing over 10 to 240
  minutes) the searches were always stopped in the end. In 8 of the 96, some of the vanished files were
  missing from the count (for example 47 of 60) and could be searched after a click on 'really gone' without
  ever having been shown. That the apps go through their library one by one is read in RefreshMovieService
  (Radarr 7.1.2) and RefreshSeriesService (Sonarr 4.0.20).",
  "fix": "In #examine, remember for some hours (at least the six between two regular checks) which files
  vanished and when, for example as a map in the lane, and compare the number of all that are still missing
  with MAX_LOST. If it is exceeded, put them back into the stored files before setLost, so that the next check
  does not clear the loss. Tried with 24 hours: the case above gave 2 searches, then lost = 36 and a stop. All
  95 tests in searcher.test.ts passed with this fix and the one for finding 2 together. The map in memory does
  not survive a restart; to cover that it would have to be stored.",
  "certainty": "shown"
 },
 {
  "number": 2,
  "title": "'They are really gone' still forgets the files that vanished while the check was reading",
  "severity": "low",
  "place": "src/worker/searcher.ts:303 (acceptLoss)",
  "what": "Correction 2 keeps library.unread only in the branch of #examine for 20 or fewer lost files. If one
  check finds more than 20 missing and others vanish while it reads, the page shows only the first number.
  When the user confirms it, acceptLoss saves withFile(library) without the unread ones. At the next check
  these are missing but no longer known as having had a file, so they are never counted and are all searched,
  although nobody has seen or confirmed them. This breaks the rule in SICHERHEITSKONZEPT.md:101 that only as
  many are confirmed as the page has shown. It is rare: the loss must still be going on during the seconds of
  the check, and someone must confirm before the next one.",
  "evidence": "Run: 80 movies with files. 25 have vanished, and 40 more are still reported with hasFile = true
  but have no file in /moviefile during the same check. The page value is lost = 25, and acceptLoss(id, 25)
  returns 'accepted'. In the following 3 days all 40 unconfirmed movies were searched, with lost = 0 and no
  second warning.",
  "fix": "In acceptLoss, read const before = store.files(id) and save [...withFile(library),
  ...library.unread.filter((item) => before.has(item))], as #examine does. Tried: 0 of the 40 were searched,
  and the next check reported lost = 40. Add a test for it.",
  "certainty": "shown"
 }
]
```
