# Second opinion: Privacy and readability

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:21 (CET) |
| Runtime | 3 min |
| of which thinking | 2 min |
| Answers / tool calls | 8 / 21 |
| Output tokens | 21,183 |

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

YOUR FOLDER: <workspace>/pruef5/leser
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
  command with: cd '<workspace>/pruef5/leser' && ...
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
  "title": "The report on the design still contains numbers from the owner's real library and download queue,
  although the page says that such details were removed.",
  "severity": "high",
  "place": "docs/pruefberichte/entwurf.md:110, 272, 378, 390, 399, 443, 452, 465, 467, 513 (also 66, 154 and
  test/states.test.ts:122)",
  "what": "Anyone can read how many downloads were waiting in both real apps, how many of them were paused,
  roughly how many movies are open, how many root folders there are and that no recycle bin is set. None of
  this names a person, but it is exactly what line 16 says was removed ('Entfernt sind nur Pfade, Keys und
  Angaben zur echten Bibliothek, jeweils sichtbar markiert'), and it cannot be taken back after publication.",
  "evidence": "Read in the file: :110 'queues of <number> and <number>'; :390 '<number> and <number> are above
  20 even without the paused ones' and '<number> pausierte zählen nicht mit' (<number>); :378 and :452 '50 GB
  free mean little while <number> downloads are still to come'; :399 'Many of them have a paused download';
  [Sentence about the library of the owner removed.] Sonarr has <number> searches due at once'; [Sentence
  about the library of the owner removed.] about <number> movies are still open' (<number>); :467 'Alle
  <number> offenen Filme'; :513 'Simulation with the numbers of section 8: <number> searches'; :272 'The user
  has <number> root folders in Radarr and <number> in Sonarr'; :66 and :154 'Design §8 (no recycle bin ...)'.
  That section 8 holds the real numbers is stated in prompts/entwurf/03-kritik-nutzen.md:47: 'Look at section
  8 with their real numbers'. test/states.test.ts:122 uses the same <number>. Reasoned, not proven: that each
  single number is real, because section 8 itself is not in the repository.",
  "fix": "Replace these passages with the usual marker or with invented round numbers, and use another number
  in test/states.test.ts:122."
 },
 {
  "number": 2,
  "title": "Three averages from the real Radarr list allow the share of movies with a file to be worked out.",
  "severity": "medium",
  "place": "docs/pruefberichte/runde-03.md:710 (same topic at :714)",
  "what": "A sentence with details of the real library was removed there, but the average size per movie
  remains three times: overall, with a file and without a file. From these, anybody can calculate how much of
  the owner's movie list is really there.",
  "evidence": "The text reads 'A saved real Radarr list has <number> bytes per movie on average when indented:
  <number> with a file and <number> without'. (<number> - <number>) / (<number> - <number>) = <number>, so
  about <number> % of the movies have a file.",
  "fix": "Remove the overall average, or all three values."
 },
 {
  "number": 3,
  "title": "The start page promises that every prompt is open, but the conversation in which the program was
  written is not published.",
  "severity": "medium",
  "place": "README.md:11",
  "what": "The highlighted box says 'liegt hier alles offen: jeder Test, jeder gefundene Fehler, jeder Prompt
  und jede Arbeitsstunde'. A reader takes that to include the instructions from the human to the AI that wrote
  the program. Only the 64 prompts to the reviewing and researching agents are there. The exception appears
  only on a subpage.",
  "evidence": "docs/entwicklung.md:214: 'Das Gespräch zwischen Mensch und Hauptsitzung ist nicht
  veröffentlicht, weil es private Angaben enthält.' prompts/README.md:5 says the same. The sentence just above
  it, docs/entwicklung.md:212, also says 'Alles wird offengelegt, auch Prompts'.",
  "fix": "In README.md:11 write 'jeder Auftrag an die prüfenden Agents' instead of 'jeder Prompt', and add:
  'Nicht veröffentlicht ist nur das Gespräch mit der Hauptsitzung, weil es private Angaben enthält.' Adjust
  docs/entwicklung.md:212 in the same way."
 },
 {
  "number": 4,
  "title": "The research prompts name the exact versions of the owner's Radarr and Sonarr.",
  "severity": "medium",
  "place": "prompts/recherche/01 to 08 (all eight files), lines 30 and 32",
  "what": "The prompts say which versions run in the owner's home. This tells strangers which known weaknesses
  would fit, and prompts/README.md:7 says that details of the real library were replaced.",
  "evidence": "A search for 'installation in question' finds all eight files. The lines read 'the installation
  in question is <version>' (Radarr) and 'installation in question is <version>' (Sonarr).",
  "fix": "Remove the half-sentences about 'the installation in question' and keep only the versions that were
  examined."
 },
 {
  "number": 5,
  "title": "The start page says in the present tense that nothing can be merged without the automatic check,
  but this lock does not exist until the owner sets it up on GitHub.",
  "severity": "low",
  "place": "README.md:59",
  "what": "'Für Pull Requests ist eine automatische Prüfung vorbereitet. Erst wenn sie bestanden ist, lässt
  sich etwas übernehmen.' On the day of publication the second sentence is untrue: without the imported
  ruleset anything can be merged. The workflows have also never run, which the start page does not say.",
  "evidence": "docs/ci.md:8: 'Diese Workflows sind geschrieben, aber noch nie gelaufen ... Die Sperre beim
  Merge greift erst nach der Einrichtung.' docs/ci.md:62: 'Ab dann gilt auf dem Hauptzweig ...'. docs/ci.md:5
  has the same unconditional sentence, but the warning stands directly below it.",
  "fix": "Write: 'Sie ist noch nie gelaufen. Erst nach der Einrichtung auf GitHub sperrt sie das Übernehmen,
  bis alles bestanden ist.'"
 },
 {
  "number": 6,
  "title": "The chart of the growing test collection claims to show every complete run, but it leaves out 8 of
  the 34.",
  "severity": "low",
  "place": "docs/bilder/testwachstum-hell.svg:5 and testwachstum-dunkel.svg:5 (shown in README.md:54-57 and
  docs/tests.md)",
  "what": "The caption says 'Anzahl der Tests bei jedem vollständigen Lauf, in zeitlicher Reihenfolge'.
  Whoever counts the bars and compares them with the table 'Alle 34 vollständigen Läufe' directly below finds
  a contradiction. All omitted runs were successful, so the share of failed runs looks larger than it was.",
  "evidence": "Counted in the SVG: 26 bars. Table in docs/tests.md: 34 runs. The sequence matches exactly if
  repeated successful runs with the same number of tests are drawn once (127 twice, 151 twice, 188 twice, 205
  once, 446 once left out: 8). A search for an explanation in docs, daten/README.md and dev found none.",
  "fix": "Add to the caption: 'Wiederholte erfolgreiche Läufe mit gleicher Testzahl sind zusammengefasst', or
  draw all 34."
 },
 {
  "number": 7,
  "title": "The overview calls the review by agents of the same AI model an independent review.",
  "severity": "low",
  "place": "README.md:37",
  "what": "Whoever only skims the table 'Auf einen Blick' reads 'Unabhängige Prüfung: 9 Runden mit 53 Agents'.
  The box further up says that no independent human has checked the program, and the list of what is missing
  names exactly this review. The same word is used for two different things.",
  "evidence": "README.md:11 'aber noch kein unabhängiger Mensch' and the section 'Was noch fehlt': 'Eine
  Prüfung durch einen unabhängigen Menschen.' docs/entwicklung.md:28: 'Alles entstand mit einem einzigen
  Modell'.",
  "fix": "Name the row 'Prüfung durch KI-Agents'. daten/laufzeiten.json also calls round 1 'unabhängige
  Sicherheitsprüfung'."
 },
 {
  "number": 8,
  "title": "The section for trying it out does not say that Bun has to be installed first, in which version,
  or where the command has to be run.",
  "severity": "low",
  "place": "README.md, section 'Ausprobieren' (command at line 47)",
  "what": "Somebody who has just downloaded the folder and follows only this section gets an error that the
  command bun was not found. Bun is only mentioned with a link in line 6, and the required version only in the
  manual.",
  "evidence": "ANLEITUNG.md:11: 'Du brauchst nur Bun ab Version 1.4.' The section in README.md does not
  mention it. With Bun 1.4.5 the command itself works: in a fresh copy the demo started, printed its address
  and a setup code, and the page answered with the login. What an older Bun does was not tried.",
  "fix": "One sentence before the command: 'Installiere Bun ab Version 1.4, öffne ein Terminal im
  heruntergeladenen Ordner und starte:'"
 },
 {
  "number": 9,
  "title": "The timeline and the raw data show when the owner slept and, to the millisecond, when they
  wrote.",
  "severity": "low",
  "place": "docs/bilder/zeitstrahl-hell.svg:5, docs/bilder/zeitstrahl-dunkel.svg:5, daten/laufzeiten.json:12
  ('abschnitte')",
  "what": "The pages openly say when work was done. The label 'Nachtpause' over the gap from about 02:41 to
  09:34 goes further, because it states a night's rest. The 14 sections in the raw data begin when a message
  from the human arrived, so they also show the shorter absences exactly.",
  "evidence": "Looked at the rendered picture: a grey area labelled 'Nachtpause'. daten/laufzeiten.json holds
  14 pairs of times such as '2026-12-25T20:34:48.345Z'. docs/entwicklung.md explains that a section counts
  from the arrival of a message.",
  "fix": "Label the area 'Pause' or leave the label out, and round the times in 'abschnitte' to whole minutes
  or longer steps."
 },
 {
  "number": 10,
  "title": "A few remarks about the owner and their computer have remained in prompts and reports.",
  "severity": "low",
  "place": "prompts/entwurf/03-kritik-nutzen.md:45-47; docs/pruefberichte/runde-04.md:371 and 475;
  prompts/runde-04/07-anzweifeln-dokumente.md:140; docs/pruefberichte/runde-02.md:1430;
  prompts/runde-02/08-anzweifeln-dokumente.md:372",
  "what": "They describe the owner ('They run a home server, are not a programmer'), their purpose ('German
  audio is the main purpose for this user') and the equipment of the computer (17 GB of memory, 16
  processors). Each is harmless by itself, but none is needed to understand the findings.",
  "evidence": "Read at the places named. A search for names, user folders, machine names, session numbers,
  e-mail addresses and device brands found nothing further.",
  "fix": "Shorten the sentences: 'the person who uses it', 'German audio is the main purpose', 'on the test
  computer'."
 },
 {
  "number": 11,
  "title": "Some removals carry the wrong label, so it looks as if data of the real library had been left
  behind on the computer.",
  "severity": "low",
  "place": "docs/pruefberichte/runde-03.md:384 and 390; docs/pruefberichte/runde-06.md:865;
  prompts/runde-03/04-anzweifeln-keys.md:131 and 133",
  "what": "The marker '[Satz mit Angaben zur echten Bibliothek entfernt.]' stands where the text is about
  leftovers of the demo and of tests in the temporary folder. A reader understands 'Left behind: [details of
  the real library]' and 'It has already happened on this computer: [details of the real library]', which
  would be a serious leak that the report does not describe.",
  "evidence": "runde-03.md:384 is about dev/demo.ts, whose data is invented, and :390 continues with 'four
  demo folders exist'. runde-06.md:865 is about test folders. Only reasoned from the context: what was removed
  is no longer visible.",
  "fix": "Use '[Angabe zum Computer entfernt.]' at these places."
 },
 {
  "number": 12,
  "title": "Five subheadings in the report on round 6 show literal asterisks instead of bold text.",
  "severity": "low",
  "place": "docs/pruefberichte/runde-06.md:806, 808, 817, 819, 821",
  "what": "On GitHub the reader sees '**Read completely:**', '**Checked and found in order:**', '**Run:**',
  '**Left in the folder:**' and '**Not done:**' with the asterisks, because they are escaped.",
  "evidence": "The source reads '\\*\\*Read completely:\\*\\*' and so on. Rendered with Bun's GitHub-style
  Markdown, the asterisks appear in the text.",
  "fix": "Remove the backslashes in these five lines."
 },
 {
  "number": 13,
  "title": "The table of reasoning levels adds up to 880 answers, while the total is given as 881.",
  "severity": "low",
  "place": "docs/entwicklung.md:32-34 against :18",
  "what": "20 + 616 + 244 = 880, but line 18 and daten/laufzeiten.json say 881. One answer is missing from the
  split, on a page that says 'Geschätzt ist nichts' (line 218).",
  "evidence": "Calculated from the table; daten/laufzeiten.json has 'antworten': 881 for the main session. The
  raw data does not show which level the missing answer had.",
  "fix": "Assign the missing answer, or say below the table why it is not counted."
 },
 {
  "number": 14,
  "title": "The stated level change and the levels of the first four agents of round 6 contradict each
  other.",
  "severity": "low",
  "place": "docs/entwicklung.md:33-36 against :147-150",
  "what": "The table says that `max` applied until 26.12. 11:43, and line 36 says 'Agents übernahmen das
  Level, das bei ihrem Start galt'. Four agents of round 6 started at 11:38 and are listed with `xhigh`. One
  of the statements cannot be right.",
  "evidence": "Read in the tables; daten/laufzeiten.json also lists round 6 with 'xhigh'. Which statement is
  wrong cannot be seen from the repository.",
  "fix": "Check the recording and correct the time of the change, or add why round 6 already ran with
  `xhigh`."
 }
]
```
