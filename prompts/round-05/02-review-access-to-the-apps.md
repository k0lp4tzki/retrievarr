# Review: Access to the apps

[← All prompts](../README.md) · [Report](../../docs/reports/round-05.md)

|  |  |
|---|---|
| Part of | Round 5: all corrections checked again |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 01:53 (CET) |
| Runtime | 12 min |
| of which thinking | 6 min |
| Answers / tool calls | 21 / 44 |
| Output tokens | 71,077 |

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
The owner's demand: it must be secure, and a stored API key must never be readable. SICHERHEITSKONZEPT.md
(German) holds the rules and the known, accepted limits (end of section 11), README.md the instructions,
KONZEPT.md the purpose.

Four review rounds are done. This is a short last look at the corrections made after the fourth one. The file
scratch/changes.diff in your copy shows exactly the changes of your topic (old state against new state); the
files themselves hold the new state. Judge only these changes: does each one do what it is meant to do, did it
break something that worked before, or did it leave something half done? Do not review the rest of the program
again.

This is an authorized review of the owner's own program on the owner's own computer. Your own copy, the ONLY
place where you may create or change files: <workspace>/runde5-reader
Put scripts into <workspace>/runde5-reader/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do
not run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for
a browser that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to absolute paths inside your copy when you start the program with src/start.ts, so
that nothing lands in the user's home folder, and always set RETRIEVARR_PORT to a free port. Socket paths must
stay below about 100 characters, so leave TEMP as it is or use a short one. Use only localhost and only
programs you started yourself. Never contact other hosts in the local network, and never look for real API
keys on this computer: invent your own. Never send anything about this user, this computer or this project to
a website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: reading the libraries, the hint about languages, lists and memory.
What the corrections are meant to do:
1. src/worker/library.ts: episodes of Sonarr are judged one by one while they are read, so that a hostile app
   cannot fill the memory with parts that nobody needs; one common counter limits all lists together to
   200,000 entries.
2. src/worker/languages.ts: more names and codes; a track that names several languages counts as one track; if
   a file has any code that is not in the list, nothing is claimed about it.
3. src/worker/handlers.ts, src/shared/protocol.ts, src/web/public/app.js: each page of a list carries a mark
   made of the time of the check, the settings and the number of entries. If the mark of the next page differs
   from the first one, the list starts again and says so, instead of mixing two different lists.
4. nameToSort uses NFD instead of NFKD, so that no title grows while it is made ready for sorting.
5. src/web/public/words.js: the texts say what the program really knows: a language is stored that no audio
   track is labelled with.
Try each correction with a small experiment, above all: the same library gives the same result as before for
ordinary data (compare with the old code, which you can rebuild in scratch from the diff); files shared by
several episodes, series without episodes, unmonitored seasons and episodes, series or episodes that vanish
between two requests; a list that never settles or starts again without need, loses or doubles entries at the
borders of pages; a claim that German audio is missing or present although the data do not say so; numbers of
tracks that do not fit the number of codes.

Be thorough, but report only what you can support with a concrete case. Do not report the accepted limits at
the end of section 11 again unless their text is wrong. An empty list is a good result if nothing is wrong.
Aim to finish within about 10 minutes.
```
