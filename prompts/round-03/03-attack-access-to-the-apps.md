# Attack: Access to the apps

[← All prompts](../README.md) · [Report](../../docs/reports/round-03.md)

|  |  |
|---|---|
| Part of | Round 3: attacks on login, keys and read access |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:23 (CET) |
| Runtime | 23 min |
| of which thinking | 8 min |
| Answers / tool calls | 26 / 54 |
| Output tokens | 102,081 |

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
place where you may create or change files: <workspace>/runde3-reader
Put scripts into <workspace>/runde3-reader/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test test/<name>.test.ts --timeout=20000" runs one test file). dev/fake-arr.ts provides fake
Radarr/Sonarr servers, dev/sample.ts invented libraries, test/app.ts starts the whole program in a temporary
folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Use only localhost and only programs you started yourself. Never contact
other hosts in the local network. Public web pages may be read if your topic needs them, but never send
anything about this user, this computer or this project to a website. Do not use browser-automation or
desktop-control tools. Do not publish, commit or message anything.

Topic: reading the answers of Radarr and Sonarr. The list reader was written today: src/worker/arr.ts (read,
readList, request, limited, itemsOf) cuts a JSON list into its items while it arrives, src/worker/library.ts
keeps only monitored items.
Read those two, src/worker/scanner.ts, plan.ts, hints.ts, handlers.ts, src/shared/schema.ts, protocol.ts,
dev/fake-arr.ts and the tests arr, library, robust, plan.
First correctness: write a random test that compares itemsOf with JSON.parse on many random JSON lists (nested
lists and objects, strings with quotes, backslashes, brackets, commas, control characters as escapes, emoji
and other multi-byte characters, numbers, true, false, null, empty items, every kind of white space, byte
order mark), cut into chunks at random places including single bytes and the middle of a character. It must
accept exactly what is a valid list and give the same items, and refuse everything that is not a valid list
(missing or doubled commas, text after the end, a missing end, a list in the wrong bracket). Then a hostile or
broken app: slow, endless, huge, deeply nested, millions of tiny items, one enormous item, wrong types,
missing fields, changed values between two answers, answers that end early, closing the connection, wrong
content length, compressed answers, status codes such as 204, 206, 302, 401, 500: measure memory, the longest
time the process does not react to other commands, and whether the state of the connection is right afterwards
and other connections go on working. Limits promised: 100 MB per list, 1,000,000 characters per item, 200,000
items, a time limit for each request and for a whole check. Then what a page shows with such data: does one
bad library ever break the overview, the hints, the list or the plan for others, or make a connection
impossible to delete?
Also check that a real, large library (for example 50,000 episodes with long file information) is read
completely and quickly.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
