# Review: Tests

[← All prompts](../README.md) · [Report](../../docs/reports/round-13.md)

|  |  |
|---|---|
| Part of | Round 13: corrections from round 12 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 18:19 (CET) |
| Runtime | 1:08 h |
| of which thinking | 5 min |
| Answers / tool calls | 60 / 92 |
| Output tokens | 78,935 |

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

Twelve review rounds came before (docs/pruefrunden.md, reports in docs/pruefberichte). This one only looks at
what was changed after round 12. Do not repeat earlier work: known limits are listed in SICHERHEITSKONZEPT.md,
section 11.

YOUR FOLDER: <workspace>/pruef8/tests
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef8 or above it. No git, no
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
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"). Keep every command and every
  script of your own below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef8/tests' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TOPIC: the tests that were corrected after round 12. On a slow or busy computer with two processors, as
GitHub gives private repositories, three tests had failed although the program was right, and two had
overlooked a mistake that was built in on purpose. Now the corrections have to be checked: a test that never
fails is worthless.
The corrected places:
- test/robust.test.ts: "does not fill the memory with what nobody needs" (counts what was read by replacing
  JSON.parse for a while, and expects that the check is still running when the memory was measured), "gets a
  plan in an acceptable time" (limit 20 s), "may have titles that take very long to compare" (limit 3 s).
- test/arr.test.ts: the limits called PATIENT, "does not hold up the page or the other app" (now waits for the
  state), "never answers or never finishes" (5 s), "answers just quickly enough every time" (4 s).
- test/states.test.ts: "a list that had to start again says so for a while" (refresh every 2.5 s instead of
  0.6 s, and page.happen('visibilitychange')).
- test/secrets.test.ts: "a key can be deleted while another program is reading the file" (the reader waits for
  the journal file).
- test/stage.ts: pass() waits for a step that is already under way before it takes the next one.
- test/half-year.test.ts: 300 s for each simulation. package.json: "bun test --parallel" without a number.
1. Read each of them together with the code it tests. Does it still test what its name says? Could it now pass
   although the program is wrong, or hang, or leave something behind for other tests (a replaced JSON.parse, a
   process, a file, a port)? In particular test/stage.ts, on which most tests of the searches rest: does
   waiting for the earlier step hide a real problem, for example a new check of the library that is looked at
   too late because a step is still running? src/worker/searcher.ts is meant to prevent that at the moment a
   search goes out. Is that so?
2. Build in the matching mistakes of dev/prove-tests.ts (search for "robust:", "arr", "states:", "secrets:",
   "searcher:" in it) one by one for the corrected tests and see whether they are noticed. Then think of
   mistakes of your own for these places, build them into your copy, see whether a test notices them, and
   restore the file afterwards.
3. Repeat the corrected tests under load, for example four copies of one test file at the same time, each time
   for less than a minute. Does any of them fail without a mistake?
4. Are there more tests of the same kinds, that is: a fixed wait after which "nothing happened" is expected, a
   time limit close to what the program needs, or a measurement that starts before the program has done
   anything? List only those for which you can show a failure or an overlooked mistake.
```
