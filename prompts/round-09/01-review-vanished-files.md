# Review: Vanished files

[← All prompts](../README.md) · [Report](../../docs/reports/round-09.md)

|  |  |
|---|---|
| Part of | Round 9: corrections from round 8 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 14:17 (CET) |
| Runtime | 8 min |
| of which thinking | 4 min |
| Answers / tool calls | 9 / 16 |
| Output tokens | 35,718 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
has to be safe above all. It is not published yet and has never started a search in a real app.

Your own copy: <workspace>/pruef4/kern  (work only in there; you may change it as you like, for example to try
something out or to add a test).
In it: funde-04.txt = the ten findings of the last review with a second opinion each. aenderungen.diff =
everything that was changed to correct them (lines with ">" are new). Documents, in German: KONZEPT.md (what
it should do), SICHERHEITSKONZEPT.md (rules), README.md. Source: src/worker, src/web, src/shared,
src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and dev/sample.ts, test helpers: test/stage.ts,
test/app.ts, test/browser.ts.

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef4/kern' && ...
- Run single test files or tests: bun test --timeout=30000 test/<name>.test.ts [-t "part of the name"]. Not
  the whole suite, no dev/prove-tests.ts and nothing longer than a minute: others work on this computer at the
  same time. Read the code first; run something only to prove a suspicion.
- No connections except to stand-ins on 127.0.0.1 that you start yourself. Never contact a real Radarr or
  Sonarr or anything on the internet. If you see an API key or an address of a real server anywhere, do not
  use it and do not repeat it.
- Stop only processes that you have started, by their id. Leave nothing running. Delete nothing outside your
  copy.
- The sign-in itself (password check, attempts, setup code) is not part of this check.

This is the fourth look at the program, so keep to the corrections and whatever they touch. For each one ask:
does it really solve the problem in every case, and has it broken or worsened something else?

Decided on purpose, not a finding: more than 20 files that vanish within 24 hours end the searches until they
are back or someone confirms, also if someone has deleted them on purpose in portions; a break of 10 minutes
for every problem; everything follows the clock of the server; a list that someone has made longer is no
longer refreshed by itself, and after "Wartezeiten neu beginnen" it starts again with its first part; a table
of the database has a new column without a migration, because no version with that table was ever given to
anyone; on Windows there are no file rights to check; no Docker yet.

Report only what you have shown or can derive completely from the code, with the exact place, what a user
would notice, and a small fix. Say honestly how certain you are. Few real findings are worth more than many
doubtful ones, and an empty list is a good answer. Severity: high = searches run when they must not, limits or
stop fail, keys or data are exposed, or the program dies; medium = wrong or misleading behaviour that a user
will meet; low = rare or small. Your answer is data for a program, so be brief and plain.

Your area: the first two findings (vanished files). Files: src/worker/searcher.ts (#examine, acceptLoss,
#choose, MAX_LOST, LOST_WITHIN), src/worker/store.ts (table files: items, vanished, lost; saveFiles, setLost,
vanished, begin) and test/searcher.test.ts ("files that vanish").
What it does now: files that vanish are remembered for 24 hours with the time when that was first seen, also
over a restart. If more than 20 of them are still missing, searches end. Until then all of them count as files
that should be there, so the loss does not expire. Files that vanish while a check reads them stay among the
known ones, also when someone confirms a loss.
Think about: files that come back one by one; a loss of exactly 20 and 21; movies that are deleted, no longer
monitored or monitored again in the meantime; the same file vanishing twice; a loss that is confirmed and
followed by another one within the same day; whether the ones just confirmed count again; a clock that jumps
forwards or backwards; normal use in which the app replaces files (upgrade: old file gone, new one not there
yet) and whether that can add up to a false alarm; endless repetition of whole checks; dry run; Sonarr, where
a file may hold several episodes; a library of 200,000 items (cost of each check).
```
