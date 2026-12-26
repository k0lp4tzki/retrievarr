# Review: Keys

[← All prompts](../README.md) · [Report](../../docs/reports/round-05.md)

|  |  |
|---|---|
| Part of | Round 5: all corrections checked again |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 01:53 (CET) |
| Runtime | 25 min |
| of which thinking | 9 min |
| Answers / tool calls | 40 / 70 |
| Output tokens | 107,223 |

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
place where you may create or change files: <workspace>/runde5-keys
Put scripts into <workspace>/runde5-keys/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test test/<name>.test.ts --timeout=20000" runs one test file; node_modules is missing on purpose, so do not
run the type check). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented libraries,
test/app.ts starts the whole program in a temporary folder, test/browser.ts is a tiny stand-in for a browser
that runs the page.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start, and only that. Always set RETRIEVARR_DATA and
RETRIEVARR_SECRET_FILE to absolute paths inside your copy when you start the program with src/start.ts, so
that nothing lands in the user's home folder, and always set RETRIEVARR_PORT to a free port. Socket paths must
stay below about 100 characters, so leave TEMP as it is or use a short one. Use only localhost and only
programs you started yourself. Never contact other hosts in the local network, and never look for real API
keys on this computer: invent your own. Never send anything about this user, this computer or this project to
a website. Do not use browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: API keys, the secret file, starting and ending the program.
What the corrections are meant to do:
1. src/worker/connections.ts: a key typed into the name or address of a connection is refused. The key typed
   at the same time counts in parts from 12 characters on. The stored key counts only as a whole (or its first
   40 characters), because the answer "key_misplaced" let someone with a stolen login find out a stored key
   character by character. Anything with 20 hexadecimal digits in a row in a name, or 32 of them as a whole
   part of an address, is refused as well.
2. src/worker/store.ts and src/web/store.ts: busy_timeout is set first, so that a delete waits while another
   program reads the file.
3. src/worker/vault.ts: a secret with zero bytes is refused, a new one is flushed to the disk.
4. src/web/server.ts: reusePort false, so that a second program cannot share the port.
5. src/shared/config.ts: paths must be complete, unknown RETRIEVARR_ names in any spelling stop the start, the
   project folder is checked only for the default place of the secret.
6. src/start.ts, src/shared/boot.ts, dev/demo.ts: NODE_EXTRA_CA_CERTS reaches only the worker; both processes
   end if their parent is killed (BUN_FEATURE_FLAG_NO_ORPHANS); Ctrl+C, SIGTERM and closing the window end
   everything in order. After Ctrl+C or closing the window, start.ts first waits up to 1.5 seconds for both to
   close their files on their own. The demo keeps its folder's time stamp fresh and removes only folders older
   than a day.
7. src/reset-login.ts: refuses if there never was an account in that folder.
scratch/console.ts starts the program or the demo in its own hidden console and ends it like a person: "bun
scratch/console.ts src/start.ts ctrlc 1", also "close" instead of "ctrlc" and "dev/demo.ts" instead of
"src/start.ts"; the last number names its working folder, use a new one for each run. "still running: cmd.exe"
after ctrlc is only cmd asking its own question and is fine.
Try each correction with a small experiment, above all: can a stored key still be found out in parts through
any answer or timing of connections.update; are ordinary names or addresses refused by mistake; does anything
keep running, stay in the temporary folder or get lost from the database in any way of ending; is anything of
the key readable anywhere; does reset-login still work twice in a row and in every folder with a login.

Be thorough, but report only what you can support with a concrete case. Do not report the accepted limits at
the end of section 11 again unless their text is wrong. An empty list is a good result if nothing is wrong.
Aim to finish within about 10 minutes.
```
