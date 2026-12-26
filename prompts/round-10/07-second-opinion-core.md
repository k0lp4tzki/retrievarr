# Second opinion: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:24 (CET) |
| Runtime | 5 min |
| of which thinking | 1 min |
| Answers / tool calls | 15 / 24 |
| Output tokens | 21,635 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
This is an ordinary review of our own open source project before its owner publishes it on GitHub. The project
is Retrievarr: a small self-hosted program (TypeScript on Bun, no runtime dependencies) that has Radarr and
Sonarr search again for what they no longer look for (missing titles, files that do not match the quality
profile), with limits, waiting times and an emergency stop. The folder is the repository exactly as it is to
be published: program, tests, German documentation, reports of earlier review rounds, all prompts, raw data
and GitHub workflows. The owner wants complete transparency about how it was made and tested, so a wrong or
embellished statement is a real defect here.

YOUR FOLDER: <workspace>/pruef5/kern
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef5 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Never send anything about this project, its owner or this computer to a website. Do not search this computer
  for real API keys or personal data outside your folder.
- The sign-in is covered elsewhere. Leave it out.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts,
  one run at a time, and keep your own scripts below a minute. The shell is Git Bash on Windows. Begin each
  command with: cd '<workspace>/pruef5/kern' && ...
- Report only what you have checked yourself, with the exact place and the evidence. Say so if something is
  only reasoned. No matters of taste. If you find nothing, return an empty list: that is a good result.
- Severity: high = harmful or misleading in an important point, medium = clearly wrong and noticeable, low =
  small but real.

YOUR TASK: a second opinion. Someone else has reported the findings below. Try to refute each of them: check
the place yourself, run or recalculate what is claimed, and ask whether the described situation can really
occur and whether it matters. A finding is "not real" if the claim is wrong, if it is a matter of taste, or if
the documentation openly states it already. Give exactly one verdict per finding, with its number and title,
and your own severity. Name a better fix only where the proposed one is wrong, incomplete or larger than
needed.

[
 {
  "number": 1,
  "title": "While a loss is open, the list of known files grows with every check and has no limit any more",
  "severity": "low",
  "place": "src/worker/searcher.ts:299",
  "what": "New with the correction of round 9, finding 1. While a loss is open, #examine stores everything
  known before plus everything that has a file now. Nothing is ever dropped until someone confirms or the
  files come back. With an honest app this is harmless, because the numbers stay the same. An app that was
  taken over can let 25 files vanish and then name up to 200,000 other movies with every check, four times a
  day. The database, the memory and the time of each check then grow for as long as nobody answers. In the dry
  run nobody has to. SICHERHEITSKONZEPT.md:170 promises about half a gigabyte of permanent memory at most, and
  store.ts limits the other two lists (KEEP_ITEMS) for exactly this reason. This list has no such limit.",
  "evidence": "Run with test/stage.ts and the stand-in Radarr: 25 of 30 files vanish, then every check brings
  1000 other movies. The known files after each check were 1030, 2030, 3030 ... 12030. With the line from
  before the change ([...before, ...vanished.keys()]) the number stayed at 30 the whole time.\nAt full size I
  called store.files and store.setLost directly, with 200,000 new numbers per round. After 16 rounds (4 days)
  there were 3.2 million known files, 68 MB on disk, 3.9 s for one round and 728 MB of memory in the process.
  Longer periods are only reasoned.",
  "fix": "Store what the harmless branch stores, plus the missing ones: store.setLost(id, vanished, new
  Set([...there, ...vanished.keys()])). Tried: the number stays at 1025, all 102 tests in searcher.test.ts
  pass, and so do my own runs of the round 9 cases A, B and C and 8 random histories. The entries in
  dev/prove-tests.ts that look for '[...before, ...there, ...vanished.keys()]' have to follow."
 },
 {
  "number": 2,
  "title": "If a part of the list arrives late, after 'Wartezeiten neu beginnen', the list keeps its old dates
  and never refreshes itself again",
  "severity": "low",
  "place": "src/web/public/app.js:377 (finally in next), against 616 and 199",
  "what": "New with the corrections of round 9, findings 1 and 3. Under 'Als Nächstes', someone clicks
  'Weitere anzeigen' and the answer hangs. Meanwhile they confirm 'Wartezeiten neu beginnen', which sets grown
  to false so that the list starts again. When the old answer then arrives, 'finally' sets grown to true,
  because the page is still the same visit. If the new list is still loading, it is thrown away and the old
  dates stay. If it is already there, it is never refreshed again. Both last until something in the menu is
  clicked. The comment at line 615 promises the opposite. It is rare: the older answer has to arrive after the
  one to the reset, for example because one connection hangs. If the late part fails instead of arriving, the
  old code already had the same gap.",
  "evidence": "Run with a copy of the helper from states.test.ts, interval 20 ms, holding back the
  answers.\n(a) The late answer arrives while the new list is loading: 100 rows with the old title, and the
  new list did not appear in the next 400 ms. With the old text of next(), the 50 new rows were there.\n(b)
  The late answer arrives afterwards: 14 looks in 300 ms before, 0 after. With the old text of next() it was
  14 and 15.\n(c) The late part fails when 100 rows were loaded: 0 looks after it, with the old text as
  well.",
  "fix": "Compare the filling of the page instead of the visit. In next(): const [visit, turn] = [visits,
  turns]; and in finally: if (turn === turns) grown = page > 1; 'visit' stays for renewal. Tried: all three
  cases are right, the round 9 cases still are, and the states, page and controls tests pass. The entries in
  dev/prove-tests.ts with this text have to follow."
 },
 {
  "number": 3,
  "title": "If starting the list again takes longer than ten seconds, the note about it is never shown",
  "severity": "low",
  "place": "src/web/public/app.js:371 with 150",
  "what": "The time of the note is taken before the list is loaded again, and the note counts for ten seconds
  from then on. If the server needs longer than that for the first part, the note has expired before the list
  appears. Someone who had loaded 100 entries is thrown back to 50 without a word. Before the change, the note
  was always there after a new start. It needs a very slow server, so it is rare.",
  "evidence": "Run with a copy of the helper from states.test.ts and the ten seconds shortened to 60 ms. If
  the new start was answered at once, the note was there. If it was answered after 80 ms, the list was back at
  50 rows and the note did not appear once in the following 300 ms.",
  "fix": "Count from the end of the new start: renewal = { visit, at: Infinity }; await restart().finally(()
  => (renewal.at = Date.now())); Tried together with the fixes for 2 and 4: the note is there in both cases,
  and the states, page and controls tests pass."
 },
 {
  "number": 4,
  "title": "Under 'Als Nächstes' and 'Verlauf', the focus still moves to the wrong app if two have the same
  name",
  "severity": "low",
  "place": "src/web/public/app.js:209-213 (placeOf), 334-344 (appTabs)",
  "what": "The same gap as finding 4 of round 9, on the two pages that nobody looked at. The links to choose
  between the apps stand in no card, so placeOf only knows their text. With two apps called 'Radarr' and
  searches switched on, these pages fill themselves again every ten seconds. If the focus is on the second
  link and something in the list has changed, it jumps to the first one. Enter then opens the list of the
  other app. Nothing is deleted or changed by that. It only affects people who use the keyboard. The gap is
  older than the last corrections.",
  "evidence": "Run with two connections of the same name, page #/plan?app=c-2, interval 20 ms, focus on the
  second link, then a changed list. Before the refresh the focus was [false, true], afterwards [true, false],
  with the addresses #/plan?app=c-1 and #/plan?app=c-2. 'Verlauf' I only read: it uses the same appTabs and
  refreshes itself in the same way.",
  "fix": "In placeOf, add the address of a link: [..., node.tagName, node.id, node.getAttribute('href'),
  node.textContent].join('|'). Tried: the focus stays on the second link, and the states, page and controls
  tests pass."
 }
]
```
