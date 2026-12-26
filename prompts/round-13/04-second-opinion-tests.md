# Second opinion: Tests

[← All prompts](../README.md) · [Report](../../docs/reports/round-13.md)

|  |  |
|---|---|
| Part of | Round 13: corrections from round 12 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 19:27 (CET) |
| Runtime | 8 min |
| of which thinking | 1 min |
| Answers / tool calls | 14 / 31 |
| Output tokens | 22,082 |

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

YOUR TASK: a second opinion. Another reviewer reported the findings below about this folder. Try to refute
each one by checking it yourself: read the place, run what can be run, look up what can be looked up. Do not
trust the evidence given. If the folder is not as the finding describes, the first reviewer may have left
something changed: compare with what the text says. Give exactly one verdict for each number. "real" only if
you could not refute it, "uncertain" if it cannot be decided here. Correct the severity where it is too high
or too low, and give a better fix if the proposed one is wrong, incomplete or larger than needed.

FINDINGS
[
 {
  "number": 1,
  "title": "The test \"does not hold up the page or the other app\" does not notice if the apps are read one
  after the other, so that a hanging app holds up the check of the other one.",
  "severity": "medium",
  "place": "test/arr.test.ts, lines 189-217 (loop 200-207, assertion 209); the matching place in the program
  is scanAll() in src/worker/scanner.ts, line 53",
  "what": "The program itself is right: every app is read on its own. But the half of the test about \"the
  other app\" proves nothing, for two reasons. (1) Both apps were already read once before the click on
  'scan.start' (await browser.settled()). The state 'done' of the healthy Radarr, which the loop and line 209
  wait for, may therefore still be that of the earlier check. Whether a new one took place is never asked. (2)
  The list of connections is sorted by kind, then name (src/worker/store.ts, line 158), so Radarr always comes
  before Sonarr. The hanging app is the Sonarr and thus the last in the list. Even if checks ran one after the
  other, it could not hold up the Radarr. The other half, that the page does not wait, is really tested.",
  "evidence": "Mistake built into a copy: scanAll() became async with 'await this.scan(id)' in the loop. The
  test passed. With the same mistake, all tests of arr, switches, controls, flow, page, races, states,
  sessions, secrets, unwritable, robust, library and start passed too, as did the part of trouble that I ran.
  searcher, half-year and the sign-in tests were not run with it, but by text search they do not use
  scan.start or scanAll. Counter-checks: if only the first app is read, the test fails (Expected \"running\",
  Received \"done\"). If the overview waits for the checks, it fails (10,023 ms instead of < 5000). If the
  click waits, it fails as well.",
  "fix": "Both changes are needed, either one alone still lets the mistake through. Make the hanging app the
  first in the list, for example two Radarrs named A (hanging) and B (healthy), and look them up by name.
  Remember B's scan.checkedAt before 'scan.start' and wait in the loop until it is greater, then assert that.
  Tried in a copy: passes with the right program (once alone, five copies at once on two processors), fails
  with the mistake (checkedAt unchanged). An entry in dev/prove-tests.ts would keep it that way."
 },
 {
  "number": 2,
  "title": "The test \"of an app that answers just quickly enough every time does not go on forever\" has only
  one slow answer, so it does not notice a time limit that starts anew with every request.",
  "severity": "low",
  "place": "test/arr.test.ts, lines 257-266 (line 260: arr.gate = Bun.sleep(5000)); in the program
  src/worker/scanner.ts, line 81",
  "what": "The program is right: one limit applies to the whole check. The test wants to show exactly that for
  an app whose single answers are all in time. But arr.gate is one single promise. It delays the requests of
  the first five seconds together, and the limit of 300 ms ends the check during the very first wait. The case
  in the name, many answers that are each quick enough but too long in total, never occurs. The test does
  notice if there is no limit for the whole check at all.",
  "evidence": "Mistake built into a copy: instead of one AbortSignal.timeout(longest) for the whole check,
  every request got a limit of its own of the same length. The test passed (0.7 s), and so did all of arr.
  library, secrets, flow, controls, switches, page, unwritable, races and robust passed too. By text search,
  only this test sets a short limit for a check (parameter 'longest'), so I did not run the remaining files
  with it.",
  "fix": "Slow down every answer instead of the first one: connected(arr, 1000) and arr.onRequest = () =>
  Bun.sleep(200) in place of the gate. Tried in a copy: passes with the right program (once alone, six copies
  at once on two processors), fails with the limit that starts anew (4727 ms alone, 4760 to 4839 ms under
  load, limit 4000) and also without any limit (4745 ms). More series or a slightly longer delay would widen
  the distance to the limit of 4000 ms."
 },
 {
  "number": 3,
  "title": "In \"is looked at again as soon as its library was read again\" the step is already over when the
  check begins, although the comment says that the check ends while a step is still busy.",
  "severity": "low",
  "place": "test/searcher.test.ts, lines 510-525 (comment line 516, lines 518-520); in the program
  src/worker/searcher.ts, line 254",
  "what": "The program is right: a step notes at its beginning which check of the library it has seen, so a
  check that ends during the step is looked at right afterwards. The test wants to prove this case. But at
  that moment the plan is empty, so the step ends without a single request to the app, before the check has
  sent its first one. The two never overlap. If the program noted the date of the check only at the end of a
  step, the new check would count as seen, and the app would rest for up to ten minutes (REST) although there
  is something to search. That would delay a search, not send a wrong one.",
  "evidence": "Measured in the same situation as in the test: when the step was over, the check was 'running'
  and had sent 0 requests, afterwards 5. Mistake built into a copy: checkedAt is read after the step instead
  of before it. This test passed, and so did the other groups of searcher.test.ts that I ran in four parts,
  trouble.test.ts in two parts, both half-year simulations, switches, controls, unwritable and flow. No test
  noticed it. Not run with this mistake: arr, page, states, races, sessions, secrets, robust, start.",
  "fix": "Let a check take place while the step really waits for the app. Tried in a copy as an additional
  test: 25 downloads in the queue so that the step ends with 'nothing now', and in arr.onRequest at the first
  '/health' (only a step asks for it) advance the clock by a minute and await scanner.scan(id). Then empty the
  queue, advance the clock by a minute, take another step and expect one search. Passes with the right program
  (once alone, six copies on two processors) and fails with the mistake (Expected length 1, Received 0; once
  alone and in all six copies). Correct the comment in line 516 or replace the test."
 },
 {
  "number": 4,
  "title": "The test \"lets nothing through any more, not even what was already on its way to the app\"
  presses the emergency stop at the very first requests of a step, not while the item is being read again, as
  its comment says.",
  "severity": "low",
  "place": "test/searcher.test.ts, lines 910-924 (comment line 912, arr.listGate and Bun.sleep(20))",
  "what": "The program is right and the emergency stop is guarded twice: it ends the step under way, and it is
  asked about once more at the moment of sending. But the comment \"Everything was asked and the item is just
  being read again\" is wrong. arr.listGate already holds back the first answers of the step. Waiting longer
  than the fixed 20 ms changes nothing about that. So the late moment that name and comment promise is not
  tested here. The effect is small, because a neighbouring test covers the moment of sending.",
  "evidence": "Measured in the same situation: 20, 200 and 1000 ms after the start of the step, the app had
  only been asked for queue/details, health and command, never for a movie. Mistake built into a copy: the
  stop no longer ends the step and is only looked at before the item is read again, no longer when sending
  (neither in searcher.ts nor in store.begin). This test passed although a search could then go out after the
  stop. The neighbouring test \"is asked about once more in the moment of sending\" noticed the mistake. The
  run of trouble.test.ts with it was cut off by my own limit of 50 s, so I have no verdict from there.",
  "fix": "Wait for the request itself instead of 20 ms: in arr.onRequest, hold back the path
  '/movie/<number>', report that it has arrived, and only then press the stop. Tried in a copy: passes with
  the right program, fails with the mistake (a search was sent). Otherwise at least correct the comment."
 }
]
```
