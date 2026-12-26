# Attack: Access to the apps

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 00:38 (CET) |
| Runtime | 16 min |
| of which thinking | 7 min |
| Answers / tool calls | 22 / 50 |
| Output tokens | 84,448 |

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
place where you may create or change files: <workspace>/runde4-reader
Put scripts into <workspace>/runde4-reader/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do
not run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for
a browser that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to paths inside your copy when you start the program with src/start.ts, so that nothing
lands in the user's home folder. Socket paths must stay below about 100 characters, so leave TEMP as it is or
use a short one. Use only localhost and only programs you started yourself. Never contact other hosts in the
local network, and never look for real API keys on this computer: invent your own. Public web pages may be
read if your topic needs them, but never send anything about this user, this computer or this project to a
website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: reading the libraries, the hint about languages, sorting and memory.
What changed: src/worker/library.ts now decides while reading which stored languages have no audio track, and
keeps only those names ("unheard", null if it cannot be judged) and the text of the tracks if something is
unheard, instead of all languages of every file; src/worker/languages.ts matches names and codes with a list;
cut texts are real copies (clip in src/shared/schema.ts), because a slice would keep the whole long text in
memory; a list may have 400 MB; titles are sorted with < and > in the plan, and in the dictionary order of
their first 60 characters on the page "open items" (nameToSort in src/worker/handlers.ts), because hostile
titles made the exact comparison very slow; findings are built only for the page that is shown; scores may be
as large as the apps allow; examples of a hint are { title, season, episode, unheard, audio }.
Read those files, src/worker/arr.ts, plan.ts, hints.ts, scanner.ts, src/shared/protocol.ts, the hint table in
src/web/public/app.js and words.js, dev/fake-arr.ts, dev/sample.ts and the tests library, plan, arr, robust,
page.
Attack it: a wrong or missing language hint (names and codes of languages as Radarr and Sonarr really store
them, regional variants, "Original", "Unknown", "Any", "und", "mul", empty lists, number of tracks different
from the number of codes, a file shared by several episodes, media analysis turned off, more than 100
languages); a language hint that would wrongly tell people that German audio is missing or present is the
worst case; different results for the same library in two checks; sorting that is not a valid order, loses or
doubles items between two pages of the list, or separates seasons; texts cut in the middle of a character
pair; limits of the protocol that a real library could exceed, so that a page breaks (very long titles,
seasons in the thousands, negative or huge scores, years, many profiles, 200,000 items); memory that still
grows with hostile answers; time during which the worker does not react. You may look up the public source
code of Radarr and Sonarr for the names of languages and the format of audioLanguages.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
