# Second opinion: Figures

[← All prompts](../README.md) · [Report](../../docs/reports/round-11.md)

|  |  |
|---|---|
| Part of | Round 11: corrections from round 10 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 16:06 (CET) |
| Runtime | 4 min |
| of which thinking | 2 min |
| Answers / tool calls | 12 / 27 |
| Output tokens | 25,251 |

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

The last round (round 10) had 38 findings, 36 of them real. Its report is docs/pruefberichte/runde-10.md. All
real ones are said to be corrected. You check that.

YOUR FOLDER: <workspace>/pruef6/zahlen
It is your own copy. You may run things and add temporary files there.

RULES FOR YOU
- Change nothing outside your folder, and open nothing else in <workspace>/pruef6 or above it. No git, no
  installs, no downloads of programs.
- Never contact a real Radarr or Sonarr or any other device. Only the stand-in apps (dev/fake-arr.ts), which
  tests start on 127.0.0.1.
- Never send anything about this project, its owner or this computer to a website. Do not search this computer
  for real API keys or personal data outside your folder.
- The sign-in is covered elsewhere. Leave it out.
- Your report will be published too. If you come across a private detail, name the place and what kind of
  detail it is, but do not repeat the detail itself.
- Others work on the same computer at the same time. Run single test files or single tests ("bun test
  --timeout=60000 test/searcher.test.ts -t 'words'"), never the whole suite, never all of dev/prove-tests.ts
  (single entries are fine: "bun dev/prove-tests.ts 'words of the entry'"), one run at a time, and keep your
  own scripts below a minute. The shell is Git Bash on Windows. Begin each command with: cd
  '<workspace>/pruef6/zahlen' && ...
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
  "title": "The corrected sentence on what the agents were given still leaves out round 10, although all eight
  agents there had the findings of every earlier round",
  "severity": "low",
  "place": "docs/pruefrunden.md:14",
  "what": "Step 1 \"Frische Augen\" now says: \"In den Runden 8 und 9 kamen die Befunde der Vorrunde dazu.\" A
  reader concludes that the agents of round 10 did not know earlier findings. In fact the folder of all eight
  held the complete reports of rounds 1 to 9, and the agent for the core was pointed to the report of round 9.
  The last agent of round 6 also received the results of the other reviewers of its own round. This was a
  confirmed medium finding of round 10 (Zahlen 5), and docs/pruefrunden.md:131 says \"Es steht dabei, was sie
  außerdem bekamen\".",
  "evidence": "Read prompts/runde-10/01-pruefen-kern.md:21-25 (\"The folder is the repository exactly as it is
  to be published: program, tests, German documentation, reports of earlier review rounds, all prompts\") and
  line 48 (\"round 9, report in docs/pruefberichte/runde-09.md. Its six findings are said to be fixed\", plus
  aenderungen.diff). The other prompts of round 10 that I opened (02, 04) contain the same introduction.
  prompts/runde-06/09-was-fehlt-noch.md, section \"WHAT THE OTHERS DID\", lists the findings of the others.",
  "fix": "\"In den Runden 8 bis 10 kamen Befunde früherer Runden dazu.\" Optionally add: \"Der letzte Agent
  von Runde 6 kannte die Ergebnisse der anderen.\""
 },
 {
  "number": 2,
  "title": "The answer to \"Lässt sich ein API-Key auslesen?\" names only one remaining way, although the
  security concept names two more",
  "severity": "low",
  "place": "docs/sicherheitspruefung.md:13",
  "what": "The row says that no way through page, interface, log or error message is known, and names as the
  only exception \"Wer Datenbank und Geheimnis hat, kann ihn lesen\". The next row says that no key lies in
  plain text. A reader who only looks at this page does not learn that the key can be read in the network at
  every check if the address of the app starts with http:// and the app runs on another device, or that it
  goes to the wrong place if someone controls the name service. Each sentence is true by itself, but as an
  answer to this question the row sounds better than the known state.",
  "evidence": "SICHERHEITSKONZEPT.md:89 (\"ist er bei jeder Prüfung im Netzwerk lesbar\"), :168 (\"Bei einer
  gespeicherten Verbindung geht dabei ihr Key dorthin\") and :169 (whoever poses as the app in the network
  gets the key). ANLEITUNG.md:62 says the same. A search for \"http://\", \"unverschlüsselt\" and
  \"Namensdienst\" in docs/sicherheitspruefung.md has no hit. Round 3 confirmed the missing note on http as a
  medium finding for the documents of that time (docs/pruefberichte/runde-03.md:299).",
  "fix": "Add to the row: \"Beginnt die Adresse einer App mit http://, ist er außerdem im Netzwerk lesbar,
  siehe Bekannte Grenzen.\""
 },
 {
  "number": 3,
  "title": "\"Heute gelingt nichts davon\" is too strong for filling the memory: a hostile app can still make
  the worker use more than one gigabyte",
  "severity": "low",
  "place": "docs/sicherheitspruefung.md:65",
  "what": "The new sentence above the list says that none of the attempts succeeds today, and the entry in
  line 74 says that filling the memory with huge answers worked in rounds 1, 3 and 4. According to the
  project's own list of known limits, an app that has been taken over can still make the worker hold about
  half a gigabyte permanently and well over one gigabyte for a short time during a check. The attack is
  limited, not impossible. On a small home server this makes a difference.",
  "evidence": "SICHERHEITSKONZEPT.md:170: \"dauerhaft etwa ein halbes Gigabyte Speicher zu belegen und während
  einer Prüfung kurz gut ein Gigabyte. Gemessen ist das mit 200.000 Einträgen\". For comparison, the earlier
  peaks were 2.7 GB (runde-01.md), 2,504 MB (runde-03.md) and 2,309 MB (runde-04.md), as cited in runde-10.md,
  Zahlen 3. I compared the documents and did not measure the memory again.",
  "fix": "Extend line 74: \"In den Runden 1, 3 und 4 gelang das mit riesigen Antworten. Heute ist der
  Verbrauch begrenzt, auf kurz gut ein Gigabyte.\""
 },
 {
  "number": 4,
  "title": "The head of docs/tests.md does not match the tables on the same page: 67 against 62 seconds, and
  16.183 against 16.182 checks",
  "severity": "low",
  "place": "docs/tests.md:5",
  "what": "(a) The head describes \"Stand des letzten vollständigen Laufs\" with 67 seconds. The last row of
  \"Alle 35 vollständigen Läufe\" (line 823) is the last full run and took 62 seconds. So the results of the
  single tests come from a run that is missing in the table and in daten/testlaeufe.json, although both claim
  to be complete. (b) The head says 16.183 checks, but the single tests add up to 16.182. This is the
  difference of one that round 10 confirmed (Zahlen 12c). The one line of explanation proposed there was not
  added to daten/README.md. What stands there explains only differences between runs, not within one run.",
  "evidence": "Own script: daten/tests.json has sekunden 67.1071115 and pruefungen 16183, the sum over its 451
  tests is 16182. The last entry with 24 files in daten/testlaeufe.json (2026-12-26T14:42:19Z) has 61.73
  seconds, and no entry has 67.1. To see whether both times could come from one run, I ran plan, library and
  states together with --parallel=2 and the JUnit reporter: printed 7.25 s and 694 checks, JUnit file 7.254895
  s and 693 checks. So the times of one run agree. The one missing check comes from test/states.test.ts
  (printed 351, JUnit 350).",
  "fix": "Add the run behind tests.json to testlaeufe.json and the table (then 36 runs and 205 recorded ones),
  or take the head from the run of 15:42. Add one line to daten/README.md: one check in `states` lies outside
  the single tests."
 },
 {
  "number": 5,
  "title": "Two parts of the finding about the raw data are still open: the split of the thinking time has no
  source, and one run still has a wrong 0",
  "severity": "low",
  "place": "daten/README.md:5",
  "what": "(a) The page now lists which figures come from elsewhere. The split of the main session's thinking
  time into 1:15 h for version 0.1 and 1:30 h for version 0.2 is missing there, although round 10 named it. It
  cannot be calculated from the data, so whoever recalculates finds neither the figure nor a note. (b) In the
  red run of 26.12. 15:05, \"bestanden\" is now null, but \"uebersprungen\" is still 0. README says that null
  stands where the output was cut off. All other 34 full runs have at least one skipped test, because some
  cannot run on Windows, so 0 is not a measured value.",
  "evidence": "docs/entwicklung.md:218 and :220 give 1:15 h and 1:30 h. In daten/laufzeiten.json
  \"hauptsitzung\" holds only one total denkzeitMs, and its three levels contain only times and numbers of
  answers. The list in daten/README.md:7-10 names lines of code, checks by hand, simulation, packages,
  research and design. daten/testlaeufe.json:1913-1920: tests 446, bestanden null, fehlgeschlagen 5,
  uebersprungen 0. A script over all 35 full runs finds uebersprungen 0 only there.",
  "fix": "Add a line to the list: \"die Aufteilung der Denkzeit auf Version 0.1 und 0.2: aus den
  Aufzeichnungen der Sitzung\", or put both values into laufzeiten.json. Set uebersprungen of that run to
  null."
 },
 {
  "number": 6,
  "title": "\"Er soll jeden Verdacht am laufenden Programm nachstellen\" is not what the assignments asked
  for",
  "severity": "low",
  "place": "docs/pruefrunden.md:15",
  "what": "Step 2 \"Beweisen statt behaupten\" sounds as if every finding had been reproduced on the running
  program. The assignments ask for this only where possible and expressly allow findings from reading. In
  rounds 2 to 5, 17 of 151 findings are marked as plausible from reading only. In round 10 the two medium
  findings on the workflows were \"Read, not run\", in the finding as well as in the second opinion.",
  "evidence": "prompts/runde-01/01-sicherheitspruefung.md:69 (\"Verify suspicions by experiment where you
  can\") and :78 (\"or it is only PLAUSIBLE from reading\"). prompts/runde-06/01-pruefen-suche.md:77-78
  (\"best a small test or script ... otherwise the exact lines\"). prompts/runde-07 to runde-09, first file
  each (\"Read the code first; run something only to prove a suspicion\"). prompts/runde-10 (\"Say so if
  something is only reasoned\"). Counted in the prompts of the second opinions: 134 times
  confirmed_by_experiment and 17 times plausible_from_reading. runde-10.md, CI/CD 1 and 2: \"Read, not
  run\".",
  "fix": "\"Er soll einen Verdacht möglichst am laufenden Programm nachstellen, sonst am Quellcode belegen und
  das dazusagen.\""
 },
 {
  "number": 7,
  "title": "The only recorded simulation with seven start values ran after round 10 and fits no row of the
  simulation table",
  "severity": "low",
  "place": "docs/tests.md:753",
  "what": "The table assigns \"500 bis 506, 7 von 7\" to the time \"vor Runde 10\", and for \"letzter Stand\"
  it lists only 600 to 605 with six runs per app. The raw data hold one long simulation with seven start
  values, and it was recorded about eleven minutes after round 10 had ended. Either the time in the row is
  wrong, or a run is missing in the table. A reader cannot tell which start values were tried with the last
  state.",
  "evidence": "daten/testlaeufe.json:2003-2010: 2026-12-26T14:42:39Z (15:42 German time), 7 tests, 1 file, 21
  checks, 177.97 s, all passed. That it is the simulation is reasoned: with SEEDS set, test/half-year.test.ts
  makes 3 checks per start value (as in the recorded runs with 13 tests and 39 checks), and no other test file
  takes about 25 s per test. Round 10 ended at 14:31:01Z (daten/laufzeiten.json). daten/README.md says that
  the simulation results come from their own output, so the other missing runs (400 to 413, 600 to 605) are
  not reported here.",
  "fix": "Look up the start values of the run of 15:42, then correct the note in line 753 or add a row for
  it."
 }
]
```
