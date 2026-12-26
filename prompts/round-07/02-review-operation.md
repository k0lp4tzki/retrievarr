# Review: Operation

[← All prompts](../README.md) · [Report](../../docs/reports/round-07.md)

|  |  |
|---|---|
| Part of | Round 7: corrections from round 6 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 13:07 (CET) |
| Runtime | 11 min |
| of which thinking | 4 min |
| Answers / tool calls | 19 / 38 |
| Output tokens | 46,917 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You check a small open source program called Retrievarr 0.2 (TypeScript on Bun 1.4.5, no runtime
dependencies). It connects to Radarr and Sonarr and starts searches there for everything that is missing or
not good enough by the user's quality profile, slowly, with limits, waiting times and an emergency stop. It
replaces a tool that became known for security holes, so it has to be safe above all. It is not published yet
and has never started a search in a real app.

Your own copy: <workspace>/pruef2/betrieb  (work only in there; you may change it as you like, for example to
try something out or to add a test).
Documents, in German: KONZEPT.md (what it should do), SICHERHEITSKONZEPT.md (rules), README.md. The source is
short: src/worker, src/web, src/shared, src/start.ts. Tests: test/, stand-in apps: dev/fake-arr.ts and
dev/sample.ts, test helpers: test/stage.ts, test/app.ts, test/program.ts.
The real source of Radarr and Sonarr, if you need it: <workspace>/recherche (large, so never grep all of it;
for example <workspace>/recherche/endpunkte/s4020/src/NzbDrone.Core).

Rules:
- Windows 10 with Git Bash. The shell may start elsewhere, so begin every command with: cd
  '<workspace>/pruef2/betrieb' && ...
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

Your area: src/worker/server.ts, src/worker/main.ts, src/worker/handlers.ts, src/web/server.ts,
src/web/worker-client.ts, src/web/store.ts, src/web/main.ts, sessionFor in src/web/auth.ts, src/start.ts,
src/shared, and the tests unwritable, start, secrets, routes, robust, switches, compared with
SICHERHEITSKONZEPT.md sections 3, 5 to 7 and 11 and README.md.

Corrections to check:
1. With a full or locked disk, an open session goes on working (sessionFor ignores that "last seen" cannot be
   written), events that cannot be stored go to the log only, and the emergency stop gets through and says
   that it was not stored. A session that is over does not count, even if it cannot be deleted. A reset of the
   login happens completely or not at all.
2. Errors of the database in a command are answered with "not_stored" instead of looking as if the worker were
   gone.
3. The socket file between the two processes is opened again within a minute if someone deletes it or its
   folder (serveCommands). Think about Linux as well: rights of the folder and the file, a folder that someone
   else has created in the meantime, a new socket at a place that others can write to, the old server that is
   still open.
4. The web process logs once when the worker is gone and once when it is back.
5. The start program passes on the output of both processes through pipes, because marking text in a Windows
   console blocks everybody who writes there. Think about losing the last lines, the order of ending, memory
   if the console is blocked for days, and a closed terminal.
6. Refusals more_lost, not_stored and their way to the page; files.accept takes the number that was seen.
Also check that no key can get into the log or an answer through these new paths, and that the sentences in
SICHERHEITSKONZEPT.md and README.md about these points are true.
```
