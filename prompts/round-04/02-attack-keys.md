# Attack: Keys

[← All prompts](../README.md) · [Report](../../docs/reports/round-04.md)

|  |  |
|---|---|
| Part of | Round 4: attacks on the improved version |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 00:38 (CET) |
| Runtime | 24 min |
| of which thinking | 10 min |
| Answers / tool calls | 30 / 68 |
| Output tokens | 117,800 |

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
place where you may create or change files: <workspace>/runde4-keys
Put scripts into <workspace>/runde4-keys/scratch and run them with "bun" (there is no node, npx or bunx; "bun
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

Topic: API keys, the secret file, starting and ending the program.
What changed: refuseMisplaced in src/worker/connections.ts recognises the typed key, any 12 characters in a
row of it, and anything that looks like a usual key (32 characters 0-9 a-f) in the name or address; the
worker's database no longer uses a write-ahead log (journal_mode DELETE, secure_delete ON), so that a deleted
or replaced key leaves the files at once; the start is refused if the secret would lie in the data folder, or
by default in the project folder; keepRequestsPrivate in src/shared/guard.ts removes proxy variables and turns
off Bun's request printing; requests to the apps always demand a valid certificate, whatever
NODE_TLS_REJECT_UNAUTHORIZED says; the log redacts only values, never the name of the event; src/start.ts ends
both children, waits for them, deletes its temporary folder (also when the console window is closed on
Windows) and passes on the exit code; dev/demo.ts deletes everything at its end and removes leftovers older
than a day.
Read those files, src/worker/vault.ts, store.ts, arr.ts, main.ts, server.ts, scanner.ts, src/shared/config.ts,
log.ts, boot.ts, and the tests secrets, start, arr, races, robust, source.
scratch/console.ts starts the program or the demo in its own hidden console and ends it like a person: "bun
scratch/console.ts src/start.ts ctrlc 1", also "close" instead of "ctrlc" and "dev/demo.ts" instead of
"src/start.ts"; the last number names its working folder, so use a new one for each run. It creates and
deletes %TEMP%/r4-con<number>.
Attack it: a key or a recognisable part of it that ends up readable in any file, output, answer, process list
or temporary folder, in good and bad cases (ordinary names or addresses that are refused by mistake count as
well); the old key still in a file after replacing, deleting, a crash in the middle of a write or a restart; a
rollback journal that stays behind; a secret file in a wrong place, a link, a folder, empty, too short, not
writable, two starts at the same time with the same folders; ending by Ctrl+C, closing the window, killing one
of the processes, ending during a check or right after the start: does anything keep running, stay in the
temporary folder or get lost from the database? Does the demo ever delete something that is not its own? Also
consider Linux by reading (signals, nohup, systemd, umask, a shared /tmp with folders of other users), since
it cannot be run here.

Be thorough and adversarial, but report only what you can support with a concrete case. Do not report the
accepted limits at the end of section 11 again unless their text is wrong. An empty list is a good result if
nothing is wrong. Aim to finish within about 12 minutes.
```
