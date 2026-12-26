# Second opinion: Figures

[← All prompts](../README.md) · [Report](../../docs/reports/round-10.md)

|  |  |
|---|---|
| Part of | Round 10: last corrections and this repository |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 15:21 (CET) |
| Runtime | 4 min |
| of which thinking | 1 min |
| Answers / tool calls | 12 / 28 |
| Output tokens | 25,854 |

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

YOUR FOLDER: <workspace>/pruef5/zahlen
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
  command with: cd '<workspace>/pruef5/zahlen' && ...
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
  "title": "\"214 berechtigt\" and \"jeden Befund zu widerlegen\" hide that two medium findings of round 6 and
  all 12 of round 1 never had a second check",
  "severity": "medium",
  "place": "docs/pruefrunden.md:5",
  "what": "The pages say that 214 findings were justified, that from round 2 on a second agent tries to refute
  every finding, and that round 6 had 26 of 26 justified. The two findings of the agent \"Was fehlt noch?\"
  (temporary folder tidied up, marked text in the console) were never checked by a second agent, and both are
  listed as medium. Round 1 had no second check at all. The same wording stands in README.md:37,
  docs/pruefrunden.md:16 and the round 6 row of its table, docs/sicherheitspruefung.md:23,
  docs/pruefberichte/runde-06.md:11 (\"26, davon 26 berechtigt\") and the chart docs/bilder/befunde-*.svg
  (\"Schwere nach der Zweitprüfung\").",
  "evidence": "docs/pruefberichte/runde-06.md:729-730 says \"nicht nachgeprüft\" for both. Own count of
  daten/befunde.json: 212 x true, 9 x false, 2 x null (exactly these two). docs/pruefberichte/runde-01.md:23
  ff. says \"keine in dieser Runde\", yet all 12 are true in the JSON. 212 + 2 = 214.",
  "fix": "In pruefrunden.md, below the figures: \"Zwei mittlere Befunde aus Runde 6 und die 12 aus Runde 1 hat
  kein zweiter Agent geprüft, sie wurden als berechtigt übernommen.\" Change step 3 to \"fast jeden Befund\"
  with this exception, put a footnote on the round 6 row and in the header of runde-06.md, and drop \"jeden\"
  in sicherheitspruefung.md:23."
 },
 {
  "number": 2,
  "title": "\"1470 von 1470 Fällen stimmen überein\" does not match the only documented comparison, which
  found 187 deviations, 85 of them still deliberately in place",
  "severity": "medium",
  "place": "docs/tests.md:761",
  "what": "A reader believes that the decision rules matched completely. In the only run described in the
  reports, 102 of the 1470 combinations were planned although the app refuses every release, and another 85
  were planned although the app only takes a PROPER or REPACK under its default setting. The 102 were
  corrected (\"Kein Upgrade möglich\"). The 85 only got a hint and are still planned. The row mentions neither
  the deviations nor that it is a result after a correction and without the PROPER setting. The row about the
  console, two lines further down, does name the state before its correction.",
  "evidence": "docs/pruefberichte/runde-02.md:84 (102 of 1470), :103 (85 of 1470 with the default setting),
  :1544 (\"Apart from the two reported kinds, all agree\"). Present code: src/worker/hints.ts:23-24 only adds
  the hint propers_first for files that keep their reason. KONZEPT.md:64 also lists PROPER/REPACK as a hint.
  No file in daten/ holds a later run with 1470 of 1470.",
  "fix": "Write for example: \"1470 Kombinationen verglichen (Version 0.1). 102 wichen ab und wurden
  korrigiert. Bei weiteren 85 nimmt die App in der Voreinstellung nur PROPER oder REPACK an, darauf weist die
  Seite hin.\" If a later run with 1470 of 1470 exists, say under which setting."
 },
 {
  "number": 3,
  "title": "The list \"Was die Agents ohne Erfolg versucht haben\" contains attempts that did succeed at
  first",
  "severity": "medium",
  "place": "docs/sicherheitspruefung.md:63",
  "what": "Three entries read as if the protection had held from the start. (a) \"Den Speicher mit endlosen
  Antworten … füllen\": hostile answers filled the worker's memory with several gigabytes in rounds 1, 3 and
  4. (b) \"Gesperrte Adressen verschleiern: … oder in IPv6 verpackt\": round 1 found IPv4 addresses packed in
  64:ff9b:1::/48 and three further metadata addresses not blocked. (c) \"Den Key in … Log … finden\": round 2
  showed that the log function could leave part of a known key readable (no place in the program produced it).
  All were corrected, but the heading says \"ohne Erfolg\", and docs/pruefrunden.md of the same project lists
  the memory problems as medium findings.",
  "evidence": "(a) runde-01.md:84 (30 MB to 2.7 GB with one 99 MB answer), runde-03.md:662 (2,504 MB after
  12.8 s), runde-04.md:231 (peak 2,309 MB). (b) runde-01.md:164 \"CONFIRMED as not blocked\", blocked today in
  src/shared/address.ts:33-42. (c) runde-02.md:1521-1529, 20 of 32 characters readable. Really unsuccessful
  according to the reports: truly endless bodies, uploads and 1,500 connections (runde-01.md:232-235) and
  decimal, hex, octal and IPv4-mapped forms (runde-01.md:243).",
  "fix": "Put a sentence above the list: \"Heute ohne Erfolg. Manches gelang zuerst und wurde behoben:\" and
  mark the three entries, for example \"Den Speicher füllen: gelang in den Runden 1, 3 und 4 mit riesigen
  Antworten, behoben\". Or limit the entries to what really failed."
 },
 {
  "number": 4,
  "title": "The pages do not say that no agent checked the corrections to the sign-in after round 3",
  "severity": "medium",
  "place": "docs/sicherheitspruefung.md:82",
  "what": "This is only about the statement on coverage. \"Was nicht geprüft wurde\" names only \"Die
  Anmeldung in Runde 4\". In fact the sign-in was not the topic of any agent that finished after round 3: the
  one in round 4 was stopped, round 5 had none, and rounds 6 to 9 explicitly left it out. Round 3 had found
  three medium problems there, whose corrections were therefore never reviewed by an agent as their own topic
  (round 8 only touched the storing of a new password). That contradicts docs/pruefrunden.md:18 \"Die nächste
  Runde prüft die Korrekturen\". The text of the stopped agent is clearer than the page.",
  "evidence": "docs/pruefberichte/runde-04.md:743 \"INCOMPLETE REVIEW: the empty findings list is not a clean
  result … This topic still needs a reviewer\", while the section \"Abgebrochen\" further down says it
  \"lieferte kein Ergebnis\". The prompts of round 5 cover keys, access to the apps and documents.
  prompts/runde-06/03-pruefen-schutz.md:87 \"Leave it out\". Prompts of round 7 (line 44) and round 8 (line
  45): \"The sign-in itself … is not part of this check\".",
  "fix": "Reword sicherheitspruefung.md:82: \"Die Anmeldung seit Runde 3. … Auch die Runden 5 bis 9 ließen sie
  aus. Die Korrekturen aus Runde 3 prüfen seitdem nur eigene Tests, kein Agent.\" Add \"mit Ausnahme der
  Anmeldung\" to step 5 in pruefrunden.md, and quote the agent's own sentence under \"Abgebrochen\"."
 },
 {
  "number": 5,
  "title": "\"Er bekommt nur eine Kopie des Programms und einen Auftrag\" is not true for at least 23 of the
  53 agents",
  "severity": "medium",
  "place": "docs/pruefrunden.md:14",
  "what": "The page promises \"Frische Augen\": every agent starts without knowledge from the development and
  gets only a copy and an assignment. docs/sicherheitspruefung.md:23 says \"ohne Vorwissen\". From round 4 on,
  agents also got the list of changes, and in rounds 8 and 9 all findings of the previous round including the
  second opinions. Round 7's assignment lists the corrections. That is sensible for a re-check, but it is not
  what the page says.",
  "evidence": "prompts/runde-04/*.md:31 and prompts/runde-05/*.md:31 (scratch/changes.diff, 7 + 6 agents),
  prompts/runde-08/*.md:26 (\"funde-03.txt = the 18 findings of the last review with a second opinion each.
  aenderungen.diff\", 6 agents), prompts/runde-09/*.md:26 (funde-04.txt and the diff, 4 agents).
  prompts/runde-07/01-pruefen-suchen.md:46 ff. names the 26 problems and lists the corrections.",
  "fix": "Write: \"Jeder Agent beginnt ohne Erinnerung an die Entwicklung. Er bekommt eine Kopie des Programms
  und einen Auftrag, ab Runde 4 auch die Liste der Änderungen und in den Runden 8 und 9 die Befunde der
  Vorrunde.\" In sicherheitspruefung.md:23 replace \"ohne Vorwissen\" accordingly."
 },
 {
  "number": 6,
  "title": "\"446 Tests laufen bei jeder Änderung\" is not what happened so far",
  "severity": "low",
  "place": "docs/sicherheitspruefung.md:21",
  "what": "The sentence describes the CI, which has never run. During development most changes were only
  checked with some of the test files. Level 5 of the same list says honestly that the CI has not run yet,
  level 2 does not.",
  "evidence": "Own count of daten/testlaeufe.json: 193 recorded runs, 34 with 12 or more files (the full runs
  on docs/tests.md), 159 with fewer. docs/ci.md and SICHERHEITSKONZEPT.md:126 ff. say that the workflows are
  prepared and have never run.",
  "fix": "\"446 Tests, viele davon spielen einen Angreifer. Auf GitHub sollen sie bei jeder Änderung
  laufen.\""
 },
 {
  "number": 7,
  "title": "The Fehlerprobe contains 388 mistakes, two of them were never tried, and the pages do not say so",
  "severity": "low",
  "place": "docs/fehlerprobe.md:5",
  "what": "\"386 von 386\" and \"Alle eingebauten Fehler\" (line 15) sound complete. dev/prove-tests.ts holds
  two more, which are left out on Windows: \"a program that was killed leaves its two processes behind\" and
  \"a closed terminal leaves temporary files behind\". As everything ran on Windows only, nobody knows whether
  the tests notice them. For the tests, the pages do name the two that were skipped. README.md:36 and
  daten/README.md:12 have the same gap.",
  "evidence": "dev/prove-tests.ts:39-45 (NOT_ON_WINDOWS). My own script found 388 distinct entries in the file
  and 386 in daten/fehlerprobe.json. Exactly these two are missing.",
  "fix": "Add to fehlerprobe.md: \"Zwei weitere lassen sich nur unter Linux prüfen und sind noch nie
  gelaufen\", with their names."
 },
 {
  "number": 8,
  "title": "\"Aus diesen Dateien sind alle Zahlen und Grafiken berechnet\" is not true, and two test runs in
  the data are recorded wrongly",
  "severity": "low",
  "place": "daten/README.md:5",
  "what": "Whoever wants to recalculate cannot do so for several figures: the reasoning level of the main
  session (line 9 promises it), the table with 20/616/244 answers, the split 1:15 h / 1:25 h of the thinking
  time, the column \"Prüfungen\" of the 34 full runs, the long simulations, the checks by hand and the numbers
  of lines. In addition two runs with a few failures are stored with 0 passed tests.",
  "evidence": "daten/laufzeiten.json: \"hauptsitzung\" contains no level. daten/testlaeufe.json: the only
  fields are zeit, tests, dateien, bestanden, fehlgeschlagen, uebersprungen, sekunden. Entry
  2026-12-26T11:54:31Z: tests 410, bestanden 0, fehlgeschlagen 1. Entry 2026-12-26T14:05:48Z: tests 446,
  bestanden 0, fehlgeschlagen 5, uebersprungen 0.",
  "fix": "\"Aus diesen Dateien sind die meisten Zahlen und alle Grafiken berechnet\", plus a list of what
  comes from elsewhere. Either add level and pruefungen to the data or correct line 9. Correct the two entries
  or set the unknown values to null."
 },
 {
  "number": 9,
  "title": "The README promises an emergency stop that works with a full disk and survives a restart, but not
  both hold at once",
  "severity": "low",
  "place": "README.md:17",
  "what": "\"Der Notstopp steht auf jeder Seite, wirkt auch bei voller Festplatte und übersteht einen
  Neustart.\" Pressed while the disk is full, the stop exists in memory only and is gone after a restart,
  unless it could be stored in the meantime. The button is also only there once searching is switched on for
  an app (or the state is unknown).",
  "evidence": "src/web/public/words.js:90-92 \"Er ließ sich nicht speichern und wäre nach einem Neustart
  weg.\" src/worker/searcher.ts:104, 145-148 and 248 (kept in memory, stored later). KONZEPT.md:57 and
  ANLEITUNG.md:49 state the condition \"Sobald eine Suche eingeschaltet ist\".",
  "fix": "\"Sobald eine Suche eingeschaltet ist, steht der Notstopp auf jeder Seite. Er übersteht einen
  Neustart und wirkt auch bei voller Festplatte, lässt sich dann aber erst speichern, wenn wieder Platz
  ist.\""
 },
 {
  "number": 10,
  "title": "The statement about the guessable API key leaves out that a correction of our own opened the hole,
  and under which condition it worked",
  "severity": "low",
  "place": "docs/sicherheitspruefung.md:13",
  "what": "\"Bis Runde 4 ließ er sich mit einer gestohlenen Anmeldung … Stück für Stück erraten\" sounds as if
  it had always been possible and without prior knowledge. According to the report the hole came in with the
  corrections after round 3, and the attacker also had to know several adjacent characters of the key. The
  page is too strict on one point and silent about its own mistake on the other. docs/pruefrunden.md, table of
  round 4, has the same gap.",
  "evidence": "docs/pruefberichte/runde-04.md:38 (\"knows a few adjacent characters of the key\", \"Since this
  round, 12 matching characters of the STORED key are enough\") and :46 (\"Confirmed, and new in this round:
  before it, a guess had to contain the whole key\").",
  "fix": "\"Eine Korrektur nach Runde 3 machte ihn vorübergehend erratbar: mit einer gestohlenen Anmeldung und
  einigen bekannten Zeichen des Keys. Runde 4 fand das, es ist behoben.\""
 },
 {
  "number": 11,
  "title": "\"146 Aussagen, jede doppelt geprüft\" does not say that the check found 8 of them wrong and 53
  incomplete",
  "severity": "low",
  "place": "docs/entwicklung.md:203",
  "what": "The sentence reads as if 146 statements had been confirmed. Each was checked once by a second
  agent, and only 85 were confirmed as they stood. docs/pruefrunden.md:31 shows \"–\" in the column
  \"berechtigt\". The result stands only in the English report.",
  "evidence": "Own count of the lines \"**Nachgeprüft:**\" in docs/pruefberichte/recherche.md: 85 confirmed,
  53 incomplete, 8 wrong, together 146. Wrong ones for example at lines 889, 988, 1208 and 1504.",
  "fix": "\"146 Aussagen aus deren Quellcode, jede von einem zweiten Agent nachgeprüft: 85 stimmten, 53 waren
  unvollständig, 8 falsch. Die Berichtigungen stehen dabei.\""
 },
 {
  "number": 12,
  "title": "Small figures contradict each other or the raw data",
  "severity": "low",
  "place": "docs/entwicklung.md:32",
  "what": "(a) The level table adds up to 20 + 616 + 244 = 880 answers, line 18 says 881. (b) The table has
  the main session on `max` until 11:43, but four agents of round 6 started at 11:38 with `xhigh`, although
  \"Agents übernahmen das Level, das bei ihrem Start galt\". (c) docs/tests.md:5 and :816 say 16.170 checks,
  the single tests in daten/tests.json add up to 16.169. (d) The chart testwachstum says \"bei jedem
  vollständigen Lauf\" but shows 26 bars, while docs/tests.md lists 34 full runs.",
  "evidence": "(a) docs/entwicklung.md:18 and :32-34. (b) docs/entwicklung.md:147-150, daten/laufzeiten.json:
  start 10:38:48 to 10:38:49 UTC, level xhigh. (c) Own sum over 446 tests: 16169. (d) Counted in
  docs/bilder/testwachstum-hell.svg: 14 blue and 12 orange bars. Own count in testlaeufe.json: 34 full runs,
  22 without and 12 with failures, so eight successful repeats are left out.",
  "fix": "(a, b) Recalculate the table, with the change of level at or before 11:38, or explain the missing
  answer. (c) Use one of the two sums or say that one check lies outside the single tests. (d) Caption:
  \"Wiederholungen ohne Änderung sind weggelassen\" or show all 34."
 }
]
```
