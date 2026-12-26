# Review: Documents

[← All prompts](../README.md) · [Report](../../docs/reports/round-02.md)

|  |  |
|---|---|
| Part of | Round 2: core, plan, page, documents |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 22:56 (CET) |
| Runtime | 22 min |
| of which thinking | 9 min |
| Answers / tool calls | 26 / 64 |
| Output tokens | 111,205 |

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

Your own copy, the ONLY place where you may create or change files: <workspace>/runde2-docs
Put scripts into <workspace>/runde2-docs/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: do README.md, KONZEPT.md and SICHERHEITSKONZEPT.md tell the truth about version 0.1?
Go through all three documents (German) sentence by sentence. For every claim that concerns version 0.1, find
the code and, where one is named, the test that proves it. Functions that are marked for later versions are
fine as long as the text does not claim they exist now. Pay special attention to: section 4 and the test table
in section 11 of SICHERHEITSKONZEPT.md (does the named test file really contain a test that would fail if the
protection were gone?), section 5 and 6 there, every number (limits, minutes, sizes, versions, defaults), the
list of environment variables, the start instructions in README.md (try them in your copy: "bun run start"
with RETRIEVARR_DATA, RETRIEVARR_KEY_FILE and RETRIEVARR_PORT pointing into your scratch folder and to a free
port, "bun run demo" with another free RETRIEVARR_PORT, "bun run reset-login"; stop each program again), what
happens to the API key on every path (page, key file, memory, log, temporary folders, database side files),
and comments in the source that promise something the code does not do.
Also check that promises are not weakened silently: rules of the security concept that version 0.1 breaks
without the documents saying so.
Report every false, outdated, misleading or unproven claim with document and line, and what is really the
case. Also report instructions that do not work as written.

Be thorough and adversarial, but report only what you can support with a concrete case. An empty list is a
good result if nothing is wrong. Aim to finish within about 12 minutes.
```
