# Review: Page

[← All prompts](../README.md) · [Report](../../docs/reports/round-02.md)

|  |  |
|---|---|
| Part of | Round 2: core, plan, page, documents |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 22:56 (CET) |
| Runtime | 20 min |
| of which thinking | 12 min |
| Answers / tool calls | 15 / 33 |
| Output tokens | 119,419 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows, based on the quality profiles stored in Radarr/Sonarr, what would still be worth
searching, in which order and why. Version 0.1 is strictly read-only: a dry run, no search is triggered.
TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the browser. Two processes: src/web
(page, account, sessions) and src/worker (connections, encrypted keys, reads the apps), talking through a
socket file with a fixed command list in src/shared/protocol.ts.
KONZEPT.md (German) says what it should do, SICHERHEITSKONZEPT.md which security rules it follows, README.md
how to use it.

Your own copy, the ONLY place where you may create or change files: <workspace>/runde2-page
Put scripts into <workspace>/runde2-page/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: the page in the browser, for a normal user who is not a programmer.
Read everything in src/web/public (app.js, shared.js, login.js, words.js, style.css and the html files)
together with the answers it gets (src/shared/protocol.ts, src/web/server.ts). There is no browser for you, so
trace the code carefully; you may run parts of it with small stubs in Bun.
Look for: actions that silently do nothing or show the wrong message; error codes of the server without a text
in shared.js; wrong or missing handling when the session ends, the worker is gone, a check runs for a long
time, a list changes while it is being paged, answers arrive in the wrong order, a button is pressed twice, or
a dialog is closed while a request runs; state that is lost; dates, numbers, singular and plural; keyboard and
screen reader use (labels, focus, live regions, dialog, headings, contrast-independent meaning); small
screens; text that overflows; words in German or English that are wrong, unclear or say something that is not
true for version 0.1; differences between the German and the English text; anything where text from
Radarr/Sonarr could be turned into markup, an address or code.
Report only things a user would really notice or be misled by, with the steps that lead there. No taste, no
refactoring ideas.

Be thorough and adversarial, but report only what you can support with a concrete case. An empty list is a
good result if nothing is wrong. Aim to finish within about 12 minutes.
```
