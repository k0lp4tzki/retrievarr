# Second opinion: Running under Linux

[← All prompts](../README.md) · [Report](../../docs/reports/round-12.md)

|  |  |
|---|---|
| Part of | Round 12: a last look before the upload |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 17:29 (CET) |
| Runtime | 9 min |
| of which thinking | 1 min |
| Answers / tool calls | 12 / 20 |
| Output tokens | 12,071 |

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

YOUR TASK: a second opinion. Someone else has reported the findings below. Try to refute each of them: check
the place yourself, run, look up or recalculate what is claimed, and ask whether the described situation can
really occur and whether it matters. A finding is "not real" if the claim is wrong, if it is a matter of
taste, or if the documentation openly states it already. Give exactly one verdict per finding, with its number
and title, and your own severity. Name a better fix only where the proposed one is wrong, incomplete or larger
than needed.

[
 {
  "number": 1,
  "title": "The time limits for the largest library (4000 ms and 1000 ms) are too tight for a runner with 2
  processors, so \"Alle Tests\" can turn red at random",
  "severity": "medium",
  "place": "test/robust.test.ts:207",
  "what": "'bun run test' starts six test files at once (package.json:12, --parallel=6). robust.test.ts
  measures the elapsed time of four plans of 200,000 entries each and allows 4000 ms for each one. That also
  counts the time in which the other five files use the processors. With 2 processors (standard runner of a
  private repository) this sometimes fails, although nothing is wrong with the program. 'Freigabe' needs every
  job, so the pull request is blocked until someone starts the job again. This applies to the Linux and the
  Windows job. With 4 processors (public repository) it passed in all my runs, but used up to 80 % of the
  limit. The limit of 1000 ms at line 221 has the same weakness, but I only saw it exceeded under heavier
  load.",
  "evidence": "Measured under Windows, with the processes limited to 2 or 4 logical processors, so this
  imitates a runner and is not a run on GitHub.\n(a) The six files that Bun starts first (arr, guessing,
  login, robust, sessions, switches; Bun gives each process a block of consecutive files) on 2 processors: one
  of two runs failed at robust.test.ts:207, 'Expected: < 4000, Received: 5006'. The other run passed.\n(b) The
  same six files on 4 processors: all three runs passed. In the two runs where I printed the times, the
  slowest plan took 3202 ms and 2730 ms.\n(c) Only this part of the file on 2 processors, slowest plan: 1445
  ms alone, 2543 ms with two copies at once, 8028 ms with four copies.\n(d) Six copies at once on 2
  processors: 4 of 6 failed at line 207 in one run and 6 of 6 in another. In the second run, 2 of 6 also
  failed at line 221 (1116 and 1207 ms).\nRound 10 noted 2191 of 4000 ms on four processors, but did not try
  two.",
  "fix": "Line 207: raise the limit, for example to 20_000. With that value, all six copies from (d) passed
  this test. Line 221: about 3000 instead of 1000. Do not go much higher there: the two built-in mistakes that
  this test has to notice ('titles made for that hold up ...') took only about 4.8 s here, against 0.05 to 0.2
  s without them."
 },
 {
  "number": 2,
  "title": "Two tests that are not about time use the 400 ms limit and report \"timeout\" instead of
  \"unexpected_answer\" on a very busy computer",
  "severity": "low",
  "place": "test/arr.test.ts:122",
  "what": "attempt() uses FAST (400 ms, line 18) unless another limit is given. That suits the test about apps
  that never answer. The zip bomb test (line 122) and the test 'that sends something else is refused' (lines
  125-128) only want to know which error comes out. If the computer is busy for 400 ms, the time limit wins
  and the test fails without a defect. The test above them already avoids this with ms: 10_000 and the comment
  'Enough time, so that the size decides even on a busy computer.' It is less likely than finding 1. In the
  Fehlerprobe, 15 mistakes are judged by this whole file, so such a failure there would count as 'noticed' or,
  before the mistakes are built in, as 'Fails without any change'.",
  "evidence": "Six copies of test/arr.test.ts at once on 2 logical processors: 2 of 96 tests failed, the zip
  bomb test after 456 ms and the other one after 557 ms, both with Expected 'unexpected_answer', Received
  'timeout'. Without load they take about 65 ms and 4 ms. In the more realistic mix of six different files on
  2 processors, the zip bomb test took 121 to 205 ms and passed, so on GitHub I expect this only rarely. The
  effect on the Fehlerprobe is reasoned from dev/prove-tests.ts, I did not see it happen.",
  "fix": "Give these two tests a generous limit, as in line 113, for example attempt('zip_bomb', anything, {
  ...FAST, ms: 10_000 }), and the same in the loop at line 126."
 }
]
```
