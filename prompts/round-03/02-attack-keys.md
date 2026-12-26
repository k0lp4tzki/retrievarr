# Attack: Keys

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:23 (CET) |
| Runtime | 19 min |
| of which thinking | 9 min |
| Answers / tool calls | 25 / 48 |
| Output tokens | 108,938 |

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
place where you may create or change files: <workspace>/runde3-keys
Put scripts into <workspace>/runde3-keys/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr
servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Topic: can an API key of Radarr or Sonarr, or the secret that opens it, ever be stored, shown, logged or sent
readably? This part was changed today: the former way to pass keys as variables or files is gone, a key typed
into a wrong field is refused (key_misplaced), the secret lies in the home folder by default, a changed or
deleted connection is not overwritten by a late answer.
Read src/worker/connections.ts, vault.ts, store.ts, handlers.ts, server.ts, scanner.ts, arr.ts, main.ts,
src/shared/config.ts, guard.ts, log.ts, boot.ts, address.ts, protocol.ts, schema.ts, src/start.ts,
src/web/server.ts, worker-client.ts, store.ts, src/web/public/app.js and shared.js (the form for a
connection), dev/demo.ts, and the tests secrets, start, races, robust.
Follow a key from the keyboard to the disk and to the app and back, in every good and bad case: every field of
every command, upper and lower case, blanks around it, keys that are not 32 hexadecimal digits, a key of
another app, addresses with the key in host, path, query, user name or fragment, error messages and thrown
errors with their causes, crash output on the screen, side files of SQLite, temporary folders, socket file,
environment and command line of the processes, answers and headers to the browser, browser storage, page
address and history, password managers, redirects, name lookups, proxies of the system, changing the address
in the form or directly in the database, two connections, renaming, deleting (is the old sealed key really
gone from the files?), restart, a lost or damaged secret file, a secret file with a wrong place or content.
Start the whole program at least once with an invented key and search every file and all output for it in
several spellings.
Also check sections 5, 6 and the known limits in section 11 of SICHERHEITSKONZEPT.md and the section "Wo der
API-Key liegt" in README.md: is every sentence true? Report every false or missing statement as a finding.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
