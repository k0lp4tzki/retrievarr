# Attack: Documents

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 00:38 (CET) |
| Runtime | 27 min |
| of which thinking | 9 min |
| Answers / tool calls | 36 / 83 |
| Output tokens | 116,248 |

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
place where you may create or change files: <workspace>/runde4-docs
Put scripts into <workspace>/runde4-docs/scratch and run them with "bun" (there is no node, npx or bunx; "bun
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

Topic: is every sentence true, complete and understandable? The reader is a private person who runs a home
server, is no programmer, and will decide by these texts whether to trust the program with the API keys of
their apps.
Check README.md, SICHERHEITSKONZEPT.md and KONZEPT.md sentence by sentence against the code and, where
possible, by trying it: variables and defaults, the commands (bun run start, demo, reset-login; do not run
"bun install", "bun audit" or "bun run check", because they need the network or the missing node_modules),
limits and numbers, what is stored where, what is encrypted and what is not, what happens with http and https,
what is logged, what a password change and a reset do, what is deleted and when, which tests prove what (table
in section 11: does the named test really show it?), what version 0.1 can and cannot do, the proxy
instructions, the statement about backups.
Then the texts of the page in src/web/public/words.js, login.js, shared.js (German and English side by side):
do both say the same, are they true, is any of them misleading, hard to understand, or wrong German (spelling,
grammar, singular and plural, "du" used consistently)?
Also name what is missing: a risk or limit that a careful owner would want to know before use and that is
written nowhere, above all about the API keys. Do not propose more text where the present text is good enough,
and do not report questions of taste.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
