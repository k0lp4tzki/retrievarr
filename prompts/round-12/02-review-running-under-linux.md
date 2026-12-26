# Review: Running under Linux

[← All prompts](../README.md) · [Report](../../docs/reports/round-12.md)

|  |  |
|---|---|
| Part of | Round 12: a last look before the upload |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 16:54 (CET) |
| Runtime | 35 min |
| of which thinking | 5 min |
| Answers / tool calls | 50 / 96 |
| Output tokens | 71,470 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary review of our own open source project right before its owner uploads it to GitHub. The
project is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has
Radarr and Sonarr search again for what they no longer look for (missing titles, files that do not match the
quality profile), with limits, waiting times and an emergency stop. The folder is the repository exactly as it
is to be uploaded: program, tests, German documentation, reports of earlier review rounds, all prompts, raw
data and GitHub workflows. The owner wants complete transparency about how it was made and tested, so a wrong
or embellished statement is a real defect here.

Eleven review rounds came before (docs/pruefrunden.md, reports in docs/pruefberichte). Do not repeat their
work: known limits are listed in SICHERHEITSKONZEPT.md, section 11.

YOUR FOLDER: <workspace>/pruef7/linux
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef7 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- You may read public documentation and public source on docs.github.com, github.com,
  raw.githubusercontent.com and bun.sh. Never send anything about this project, its owner or this computer to
  a website, not even as a search term. Do not search this computer for real API keys or personal data outside
  your folder.
- The sign-in is covered elsewhere. Leave it out.
- Your report will be published too. If you come across a private detail, name the place and what kind of
  detail it is, but do not repeat the detail itself, and do not explain how to work it out.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"), one run at a time, and keep your
  own scripts below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef7/linux' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the program and its tests have never run under Linux. They will do so for the first time on
GitHub, on ubuntu-24.04 with 2 (private repository) or 4 processors. Predict what will fail there, by reading
and by trying what can be tried on this computer.
1. Go through every place that depends on the operating system: file permissions and their checks (src/worker,
   src/web, src/start.ts, src/shared), the separation of the two processes, sockets (length of the path below
   the temporary folder, removal of old sockets, abstract names), signals and exit codes, starting child
   processes with Bun, HOME, umask, case-sensitive file names in imports and links, path separators, line
   ends, locale and time zone (Intl texts and dates, TZ is UTC on GitHub), IPv6 on localhost, the DNS of the
   runner, ports, SQLite in WAL mode, a full disk, watching for vanished parents. What do tests that are
   skipped or different on Windows do there? Read those carefully, nobody has ever seen them run.
2. The job runs "bun run test" and writes ergebnis.xml, then starts src/start.ts with sudo and expects
   "Refusing to run as root". Follow each step with Bun 1.4.5: would the exit code, the output and the time
   fit, and does sudo find what it needs?
3. Which tests depend on speed? A runner with 2 processors is several times slower than this computer <detail
   about the computer>. Look for waiting times, limits and intervals in test/*.ts that are close to what the
   program needs, and try suspects under load in your copy (for example several copies of one test file at the
   same time, at most 6, for less than a minute). dev/prove-tests.ts starts the tests of the mistakes in
   parallel: would it call a mistake "noticed" or the basis "broken" only because the runner is slow? Would
   "Langzeitsimulation" stay below its time limit?
4. The last corrections were checked by tests only, not by another agent. Check them now: in
   src/web/public/app.js the page "Offen" passes "async () => void (mine === latest && (await load(true)))" to
   pager() so that a late part of a list with an old filter starts nothing anew; the test "a late part of a
   list with another filter does not start the new one again" in test/states.test.ts and its entry in
   dev/prove-tests.ts; dev/check-docs.ts ignores "\\](" with a backslash; .github/actions/bun/action.yml
   unpacks with the tar of Windows.
```
