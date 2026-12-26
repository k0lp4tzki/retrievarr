# Attack: Login

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 00:38 (CET) |
| Runtime | 6 min |
| of which thinking | 4 min |
| Answers / tool calls | 7 / 22 |
| Output tokens | 32,775 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered, and the code for it does not exist yet. TypeScript on Bun 1.4.5, no runtime
dependencies, plain JavaScript in the browser. Two processes: src/web (page, account, sessions) and src/worker
(connections, encrypted API keys, reads the apps), talking through a socket file with a fixed command list in
src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

Three review rounds are done and their findings are fixed. This is a last look at what changed since the third
round. The file scratch/changes.diff in your copy shows the changes of your topic; the files themselves hold
the current state. Concentrate on mistakes that these changes brought in and on anything they left half done.
Older code counts only where it works together with them.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde4-login
Put scripts into <workspace>/runde4-login/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do not
run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented libraries,
test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for a browser
that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Socket paths must stay below about 100 characters, so leave TEMP as it is or
use a short one. Use only localhost and only programs you started yourself. Never contact other hosts in the
local network, and never look for real API keys on this computer: invent your own. Public web pages may be
read if your topic needs them, but never send anything about this user, this computer or this project to a
website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: signing in, sessions, password change, reset and what the page does with its token.
What changed: refused attempts no longer count (Throttle.wait asks, Throttle.take counts); a full password
queue (8 places) refuses before anything is counted; the event for a used-up limit is written for exactly the
attempt that used the last place, "strangers_blocked" without an address; wrong setup codes have the same
limits as wrong passwords while the right code is never held up; five wrong old passwords per session in 15
minutes, then a wait; a password change ends ALL sessions and answers with a new cookie and token for this
device only; reset-login on the server forgets the known addresses; loading the page itself accepts the cookie
alone (sessionFor(..., cookieIsEnough)), every command needs both halves; an aborted request body is a plain
400 without a log line; in the page, a refused answer (401) only drops the token if the stored one is still
the same, and a password change stores the new token.
Read src/web/auth.ts, src/shared/throttle.ts, src/web/store.ts, src/web/server.ts, src/web/net.ts,
src/reset-login.ts, src/web/public/shared.js, app.js, login.js and the tests lockout, guessing, sessions,
races, login, page.
Attack it: more guesses than promised by any means (parallel requests during the wait for the password check,
aborted requests, a full queue, successes in between, clock changes, restart); a password check that is free
of charge for the attacker; the owner locked out in a way that the documents do not mention; anything where
the cookie alone gives more than the page frame; a session that survives a password change, logout or reset,
also with requests that are under way at that moment; two tabs or two devices that sign each other out or end
up in a loop between login and page; a wrong, missing or misleading entry in the event list; anything readable
in answers that tells a stranger whether an account name is right or an address is known.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
