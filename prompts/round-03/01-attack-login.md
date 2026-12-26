# Attack: Login

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:23 (CET) |
| Runtime | 22 min |
| of which thinking | 9 min |
| Answers / tool calls | 18 / 37 |
| Output tokens | 100,141 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows what would still be worth searching, in which order and why. Version 0.1 is strictly
read-only: no search is triggered. TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the
browser. Two processes: src/web (page, account, sessions) and src/worker (connections, encrypted API keys,
reads the apps), talking through a socket file with a fixed command list in src/shared/protocol.ts.
Its predecessor in spirit, Huntarr, became infamous for security holes. The owner's demand is: this one must
be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md (German) holds the rules and the
known, accepted limits (end of section 11), README.md the instructions, KONZEPT.md the purpose.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde3-login
Put scripts into <workspace>/runde3-login/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr
servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Topic: signing in, guessing and locking out. This part was rewritten today.
Read src/web/auth.ts, src/shared/throttle.ts, src/web/net.ts, src/web/store.ts, src/web/server.ts,
src/reset-login.ts, src/web/main.ts, and the tests guessing, sessions, login, races. The intended rules: at
most 5 wrong logins per sender (IPv4 address or IPv6 /64) in 15 minutes and 30 for all unknown addresses
together; an address with a successful login in the last 30 days (login_ok event with exactly this address)
has its own 5 attempts and is not affected by strangers; the right setup code is never held up, wrong ones are
limited per sender; changing the password is limited per session only; no response tells whether the name or
the password was wrong; the event list keeps the newest 500 per kind and the log keeps everything.
Attack it: more guesses than promised (many addresses, forged X-Forwarded-For with and without trusted
proxies, IPv6 spellings and mapped addresses, parallel requests, successful logins in between, waiting for
windows, dropping of old keys in the throttle, clock changes, restart of the program); keeping the owner out
in any way that the documented limits do not mention (including the queue for password checks, slow or huge
requests, the setup phase, after reset-login, behind a proxy); timing or wording that reveals the account
name; growth of memory, database or log that a stranger without a login can cause; anything by which a
stranger could become a "known" address; sessions that survive a password change, a reset or a logout; two
halves of the session; anything in the event list that is wrong or misleading. Measure instead of guessing
where you can.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
