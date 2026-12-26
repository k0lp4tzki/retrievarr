# Review: Searches

[← All prompts](../README.md) · [Report](../../docs/reports/round-07.md)

|  |  |
|---|---|
| Part of | Round 7: corrections from round 6 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:07 (CET) |
| Runtime | 9 min |
| of which thinking | 5 min |
| Answers / tool calls | 13 / 31 |
| Output tokens | 46,330 |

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

Your area: src/worker/searcher.ts, plan.ts, store.ts, condition.ts, scanner.ts, library.ts, arr.ts and the
matching tests, compared with KONZEPT.md sections 3, 4 and 7.

Corrections to check:
1. The timers of searcher and scanner no longer end the program if the data is locked for a moment.
2. Right before a search goes out, it is held back if a library check has ended that nobody has examined yet
   for vanished files (isExamined in #send).
3. Vanished files are accepted only as many as the person has seen (acceptLoss with "seen"; the page sends the
   number it showed).
4. The free space of a folder that makes no sense counts as unknown instead of making all folders unreadable;
   one folder entry may have 10 MB at most.
5. "N reports downloaded" is only believed up to three digits.
6. The number of remembered queue entries per app is limited to the newest 200,000.
7. Deleting a connection writes the database file anew (VACUUM) so that no old titles stay in it; temporary
   tables stay in memory; without space the deletion still works.
8. The language and minUpgradeFormatScore of a profile are part of the hash that decides whether waiting times
   start again.
9. A season in which everything is open is searched as a whole from two units on, because Sonarr turns down
   packs of a season in a search for a single episode (inSeasons in plan.ts). All others need "seasonFrom"
   open episodes.
Think especially about races between a check, the steps of the searcher, the page's commands, the emergency
stop, two programs with the same data, restarts and clock jumps.
```
