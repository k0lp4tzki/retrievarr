# Compare: Guide and texts

[← All prompts](../README.md)

|  |  |
|---|---|
| Part of | Translation of the documents into English |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:25 (CET) |
| Runtime | 1 min |
| of which thinking | 1 min |
| Answers / tool calls | 6 / 11 |
| Output tokens | 7,599 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Retrievarr is an open source program that has Radarr and Sonarr search again for films and episodes. Its
documents are in German and are to become English.

Read <workspace>/glossar.md first. Its rules, terms, new file names and headings are binding.
The program is in <workspace>/r2 (labels of its page: src/web/public/words.js, shared.js, login.js). If you
are not sure what a sentence means, look at the program: the English sentence has to be true for it.
Change no file except the target named below. Run nothing that starts servers, do not use the network, do not
commit anything.

Another agent has translated <workspace>/deutsch/r2/README.md into <workspace>/r2/README.md. This is the guide
for users. The first heading stays "# Retrievarr". The two versions of Radarr and Sonarr in it are compared
with the program by a test, so they have to stay. Links to KONZEPT.md and SICHERHEITSKONZEPT.md get their new
names.

You did not write it. Compare both sentence by sentence. Look for: facts, numbers or restrictions that changed
or are missing, promises that became stronger or weaker, labels that do not match the English page of the
program exactly, terms that differ from the list, wrong headings or links, and English that sounds translated.
Correct what is wrong directly in <workspace>/r2/README.md, nothing else, and report every change. The doubts
of the translator: ["Line 89: 'Someone who reads just one click can use the page as you do for up to seven
days' is not quite true. src/web/server.ts (CONFIRMED) asks for the password again to switch searching on, to
lift the emergency stop and to confirm that files are gone. In addition, src/web/auth.ts defines an idle limit
of 24 hours (SESSION_IDLE), so the seven days seem to apply only if the session is used in between. Translated
as written.","Line 107: 'Retrievarr has not been tried out on Linux yet' may be outdated. The workflow
.github/workflows/pruefung.yml runs all tests on Ubuntu as well. I could not see whether it has run on GitHub
yet. SICHERHEITSKONZEPT.md (table row on `start`, and the known limits) says the same and would have to change
with it.","Line 106: 'Put the folder in your user profile' does not say which folder. Probably the data folder
is meant, which by default is in the project folder, so in effect the project. Translated just as
openly.","Line 45: 'Retrievarr waits if less than 50 GB stay free on its drive' is simplified. According to
src/worker/searcher.ts, only titles on the full drive are left out if an app has several root folders, and the
others are still searched. Outstanding downloads are also subtracted from the free space. Translated as
written.","Line 28: the list of when the apps are checked is not complete. After a failure that can pass by
itself, src/worker/scanner.ts also tries again after 10 minutes, with growing intervals. Translated as
written."]
```
