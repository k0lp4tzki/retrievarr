# Review: Operation

[← All prompts](../README.md) · [Report](../../docs/reports/round-08.md)

|  |  |
|---|---|
| Part of | Round 8: corrections from round 7 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:48 (CET) |
| Runtime | 8 min |
| of which thinking | 4 min |
| Answers / tool calls | 14 / 27 |
| Output tokens | 38,274 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
has to be safe above all. It is not published yet and has never started a search in a real app.

Your own copy: <workspace>/pruef3/betrieb  (work only in there; you may change it as you like, for example to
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
  '<workspace>/pruef3/betrieb' && ...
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

Your area: findings 1 to 5 of the part about operation. Files: src/start.ts (passOn, putInto, end),
src/worker/server.ts, src/web/worker-client.ts, src/shared/guard.ts (requireOwnFolder), src/web/server.ts
(explain), src/web/store.ts (setPassword), src/web/auth.ts (only sessionFor, #unstored, newSession and
changePassword after the password was checked), and the tests start, unwritable, sessions, races.
1. The start program goes on to read the pipes of both processes while the console takes nothing, writes with
   the asynchronous fs.write, keeps about 1 MB and leaves out the rest with a note. It was tried in a real
   console: 1500 of 1500 requests answered while text was marked, and the program ends although text is still
   marked. Think about: order and completeness of lines, chunks that Bun may reuse, an error of the output,
   the last lines when the program ends, output into a file or a pipe on Linux, EAGAIN.
2. Neither process uses a socket in a folder that belongs to another user.
3. A full or locked disk: signing out, signing out everywhere and a new password answer 409 not_stored instead
   of 500.
4. A new password, the end of all sessions and the new session are stored in one step.
5. If "last seen" cannot be stored, it is remembered in memory and tried once a minute, so that locked data
   does not hold up every request. Think about sessions that would live longer than they should because of
   this, and about growing memory.
```
