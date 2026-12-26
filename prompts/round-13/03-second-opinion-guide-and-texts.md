# Second opinion: Guide and texts

[← All prompts](../README.md) · [Report](../../docs/reports/round-13.md)

|  |  |
|---|---|
| Part of | Round 13: corrections from round 12 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 18:28 (CET) |
| Runtime | 4 min |
| of which thinking | 2 min |
| Answers / tool calls | 8 / 27 |
| Output tokens | 22,932 |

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

YOUR FOLDER: <workspace>/pruef8/anleitung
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
  '<workspace>/pruef8/anleitung' && ...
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
  "title": "Step 1 sets the name and e-mail address of the sender for one local folder only. It does not say
  so, cannot work in the given order, and is undone by the way out that step 4 recommends.",
  "severity": "medium",
  "place": "docs/ci.md:64 (step 1), together with docs/ci.md:65 and :67 (steps 2 and 4)",
  "what": "`git config user.email` without `--global` belongs to a single local repository. In step 1 that
  repository does not exist yet: `git init` only becomes necessary in step 2 and is not mentioned there.
  Somebody who follows the order literally therefore gets an error from Git, and the address already stored on
  the computer stays in force.\n\nThe same happens in step 4. If something private slipped in, the owner
  should delete the repository and create it anew \"mit einem neuen ersten Commit\". That needs a fresh local
  repository, and the settings from step 1 are gone with the old one. If another address is stored globally,
  it then stands in the new first commit and becomes public with it. This is exactly what step 1 is meant to
  prevent, and it cannot be taken back.\n\nNothing in the guide says to check the sender before the push. The
  safety net that GitHub offers for this is not mentioned either.",
  "evidence": "docs.github.com, setting-your-commit-email-address, \"Setting your email address for a single
  repository\": first change to the local repository, then `git config user.email`. This overrides the global
  setting \"in this one repository, but will not affect any other repositories\". docs.github.com,
  blocking-command-line-pushes-that-expose-your-personal-email-address: the option \"Block command line pushes
  that expose my email\" checks the most recent commit at each push. adding-locally-hosted-code-to-github
  starts with `git init -b main`. A search of docs/ci.md finds no `git init`, no `--global` and no check of
  the sender. I did not run Git, as instructed, so the error message in step 1 and the loss of the setting in
  step 4 are reasoned from this documentation. The second case only does harm if another address is stored
  globally.",
  "fix": "In step 1, also switch on „Block command line pushes that expose my email“. Move the two `git
  config` commands into step 2, after `git init -b main` in the project folder and before the first commit.
  Add: „Prüfe vor dem Hochladen mit `git log --format=\"%an %ae %cn %ce\"`, ob dort nur steht, was jeder sehen
  darf.“ In step 4 add: „Die Einstellungen aus Schritt 1 gelten nur für den alten Ordner `.git`, setze sie
  danach neu.“"
 },
 {
  "number": 2,
  "title": "Step 2 says \"hochladen\" without saying how, although the guide is meant for somebody who has
  never done it.",
  "severity": "low",
  "place": "docs/ci.md:65",
  "what": "Every later step names the menu or the button. The upload itself, the first thing the owner has to
  do, has neither a command nor a link. The obvious way in the browser does not work in one go, because the
  folder has 220 files and GitHub accepts 100 at a time. Several uploads would also mean several commits, each
  starting a full run in the private phase that uses up the allowance.",
  "evidence": "Counted 220 files in the folder as delivered. docs.github.com, adding-a-file-to-a-repository:
  \"You can upload up to 100 files to GitHub at the same time.\" pruefung.yml starts on every push to main.
  docs.github.com, adding-locally-hosted-code-to-github, lists the commands that are missing here.",
  "fix": "Add the commands to step 2: `git init -b main`, the two `git config` commands from step 1, `git add
  .`, `git commit -m \"Version 0.2\"`, `git remote add origin ADRESSE`, `git push -u origin main`. A link to
  GitHub's page on adding local code would also do."
 },
 {
  "number": 3,
  "title": "Steps 7 and 9 leave out the last click that saves, so somebody who follows them literally has
  neither the merge lock nor the release approval.",
  "severity": "low",
  "place": "docs/ci.md:73 (step 7) and docs/ci.md:75 (step 9)",
  "what": "Step 7 ends with selecting the file and then says \"Ab dann gilt auf dem Hauptzweig …\". After the
  file is selected, GitHub only shows the imported ruleset. It takes effect with \"Create\". Step 9 ends with
  entering the reviewer, but the rule is only stored with \"Save protection rules\". For step 7 the trial in
  step 8 would reveal the gap. For step 9 nothing does: the first release would run without asking anybody.",
  "evidence": "docs.github.com, managing-rulesets-for-a-repository, \"Importing a ruleset\": step 5 \"Open the
  exported JSON file\", step 6 \"Review the imported ruleset and click Create\". docs.github.com,
  manage-environments: \"Select Required reviewers\", enter the people, then \"Click Save protection rules\".
  A search of docs/ci.md for Create, Save and Speichern finds nothing.",
  "fix": "Step 7: „… auswählen und unten mit „Create“ bestätigen.“ Step 9: „… eintragen und mit „Save
  protection rules“ speichern.“"
 },
 {
  "number": 4,
  "title": "The advice on what to check before publishing stands after the click that publishes.",
  "severity": "low",
  "place": "docs/ci.md:67 (step 4)",
  "what": "The step first gives the path to \"Change visibility\", then says what everybody can see from then
  on, and only at the end what to do if something private slipped in. Whoever works through it sentence by
  sentence reads the warning when the repository is already public. Deleting it no longer helps reliably then,
  because others may have copied it. docs/pruefrunden.md:149 says that the guide states this \"vor dem
  Umstellen\". That holds for the section, not for the order within the step.",
  "evidence": "Read docs/ci.md:67 and docs/pruefrunden.md:149. docs.github.com, setting-repository-visibility,
  \"Changing from private to public\": the code is visible to everyone, anyone can fork it, and Actions
  history and logs are visible to everyone.",
  "fix": "Turn the step around: „**Öffentlich schalten.** Sieh vorher alle Commits und Protokolle durch, denn
  danach sieht sie jeder, auch ältere Fassungen, und wer will, kopiert sie. Ist etwas Privates dabei, lösche
  das Repository und … Erst dann: Settings → General → Danger Zone → Change visibility.“"
 },
 {
  "number": 5,
  "title": "The trial in step 8 does not say to wait, although at first the merge button is locked for every
  pull request.",
  "severity": "low",
  "place": "docs/ci.md:74 (step 8)",
  "what": "Directly after opening, the button is locked for the faulty pull request and for the harmless one,
  because the checks are still running. Somebody who looks at once takes the first trial as passed although it
  has shown nothing yet. With the harmless one they think the lock is broken. The trial only means something
  once \"Freigabe\" is red for the first and green for the second. The step also does not say what kind of
  mistake the check notices (a wrong word in a text is not enough), or that the faulty pull request has to be
  closed afterwards.",
  "evidence": "docs.github.com, available-rules-for-rulesets, \"Require code scanning results\": merging is
  prevented while \"a required tool's analysis is still in progress\". The ruleset also demands \"Freigabe\",
  which waits for all eight other groups of jobs (pruefung.yml, needs). Read from the documentation and the
  workflow, not tried on GitHub.",
  "fix": "„Einen Pull Request mit einem absichtlichen Fehler öffnen, etwa einem Verweis auf eine Datei, die es
  nicht gibt. Warte, bis „Freigabe“ rot ist: Der Knopf zum Übernehmen muss gesperrt bleiben. Schließe ihn.
  Danach einen harmlosen: Sobald „Freigabe“ grün ist, muss er sich übernehmen lassen.“"
 },
 {
  "number": 6,
  "title": "The list of what the merge lock demands leaves out that a pull request has to be up to date with
  main.",
  "severity": "low",
  "place": "docs/ci.md:73 (step 7), against .github/rulesets/main.json (strict_required_status_checks_policy:
  true)",
  "what": "The ruleset uses the strict form: after every merge, all other open pull requests count as out of
  date. They have to be updated and pass the whole check again before they can be merged. The page never
  mentions this. The owner will meet it as soon as Dependabot has opened several pull requests: after the
  first merge the others are locked although their \"Freigabe\" is green.",
  "evidence": "main.json contains \"strict_required_status_checks_policy\": true. docs.github.com,
  available-rules-for-rulesets, table on required status checks, row Strict: \"The topic branch must be up to
  date with the base branch before merging.\" dependabot.yml groups only the Actions, so the development
  packages come as separate pull requests. A search of docs/ci.md for \"aktuell\", \"neuest\" and \"up to
  date\" finds nothing.",
  "fix": "Add to step 7: „… und nur auf dem neuesten Stand von `main`. Nach jeder Übernahme brauchen die
  übrigen Pull Requests deshalb „Update branch“ und einen neuen Durchlauf.“"
 },
 {
  "number": 7,
  "title": "A remainder of the removed reference to the versions of the owner's own apps is still there in two
  files.",
  "severity": "low",
  "place": "docs/pruefberichte/runde-11.md:238 and prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md:71",
  "what": "Kind of detail: the versions of the owner's Radarr and Sonarr. Finding 1 on privacy in round 12
  asked for the pointer to be removed in both files. The sentences before and after it were replaced by
  markers, but a number that belongs to the removed reference was left standing between two markers. So the
  correction is not complete. docs/pruefberichte/runde-12.md:319 additionally names these lines. No address,
  name or access is revealed, and rounds 11 and 12 rated the same matter as low, but publishing cannot be
  undone.",
  "evidence": "Read both places. A search of docs and prompts finds the remainder exactly there, and nowhere
  else in this meaning. I did not check anything against the real apps.",
  "fix": "Replace the whole passage between the two markers in both files, so that one single marker is left.
  When this report is published, the place can stay, because nothing will be left there."
 },
 {
  "number": 8,
  "title": "Three details about the owner's computer and account stand unmarked in the new files of round 12,
  although the pages say that details about the computer were removed.",
  "severity": "low",
  "place": "docs/pruefberichte/runde-12.md:262; prompts/runde-12/02-pruefen-betrieb-unter-linux.md:68-69;
  prompts/runde-12/01-pruefen-einrichtung-auf-github.md:54-55",
  "what": "Kinds of detail: the type of device, its number of processors, and the kind of GitHub account
  together with the tools installed for it. Each is harmless and identifies nobody. But
  docs/pruefberichte/runde-12.md:17 and prompts/README.md:7 say that details about the computer were replaced,
  each visibly marked. That is not true for these places. Round 10 rejected a similar finding (its number 10)
  partly because the pages did not promise it. Now they do.",
  "evidence": "Searched all seven new files with a script for user folders, e-mail addresses, IP addresses,
  long numbers, drives and device words, then read the hits. Apart from these three places there was nothing
  private: the only IP address is 127.0.0.1, and the paths are replaced.",
  "fix": "Put the usual marker „[Angabe zum Computer entfernt.]“ in the first two places and a similar one in
  the third. Or change the sentence on the pages to say that only details that could identify somebody were
  removed."
 },
 {
  "number": 9,
  "title": "docs/pruefrunden.md says that statements about the first run now carry a date, but on three pages
  they do not.",
  "severity": "low",
  "place": "docs/pruefrunden.md:151; undated: docs/pruefrunden.md:129, docs/sicherheitspruefung.md:24 and :81,
  docs/fehlerprobe.md:7",
  "what": "The row on round 12 reports as done: \"Aussagen über den ersten Lauf tragen ein Datum\". Only
  README.md:59 and docs/ci.md:8 were changed that way. SICHERHEITSKONZEPT.md:135 and :142 have at least a date
  at the top of the page. The places named here have none: \"Gelaufen sind sie noch nicht\", \"Das ist noch
  nie geschehen\", \"Gelaufen ist die Prüfung noch nicht\". The push to main starts the first run at once, so
  they are out of date soon after the upload. The second opinion of round 12 had advised updating them once
  after the first run. The setup guide does not mention that either.",
  "evidence": "Searched all pages outside reports and prompts for \"noch nie\", \"noch nicht\", \"Gelaufen\",
  \"vorbereitet\" and \"26.12.2026\" and read each hit. pruefung.yml starts on push to main and runs the tests
  and the error test under Linux.",
  "fix": "Correct the row: „… und die zwei wichtigsten Aussagen über den ersten Lauf tragen ein Datum. Die
  übrigen werden nach dem ersten Lauf berichtigt.“ Name them in step 3 or 6 of docs/ci.md. Or date them now."
 },
 {
  "number": 10,
  "title": "In docs/tests.md the text around the list of full runs no longer fits the list.",
  "severity": "low",
  "place": "docs/tests.md:784 and the list below it (\"Alle 46 vollständigen Läufe\")",
  "what": "(1) \"Rot ist auch ein Lauf kurz vor Schluss. Fünf Tests scheiterten\" means the run at 15:05. That
  is number 33 of 46, about three hours before the end. Two later runs were red as well, at 17:43 with two and
  at 17:57 with one failure. The paragraph does not mention them, and somebody who looks for the red run
  shortly before the end finds those instead.\n(2) The list calls itself complete, but the run that the top of
  the page rests on (16.190 checks, 133 seconds) is not in it. The last one listed has 16.189 checks and took
  122 seconds. No page explains this.",
  "evidence": "Own script over daten/testlaeufe.json: all 46 rows match the file, the 15:05 run is number 33,
  and no run has 16190 checks. daten/tests.json: 16190 checks, 133.3 seconds, 0 failed.",
  "fix": "(1) „Rot ist auch der Lauf um 15:05 Uhr.“ and add: „Die roten Läufe um 17:43 und 17:57 Uhr gehören
  zur Probe mit wenig Rechenleistung, siehe oben“, if that is so. (2) Add the last run to the list, or say
  below it that the run at the top was recorded separately."
 },
 {
  "number": 11,
  "title": "The approval for strangers is not limited to their first pull request.",
  "severity": "low",
  "place": "docs/ci.md:100",
  "what": "\"Beim ersten Pull Request eines Fremden startet sie erst, wenn du sie auf seiner Seite
  freigibst.\" In fact GitHub asks for approval until something by this person has been merged. If the first
  pull request is closed or still open, the second one waits too. The owner, told that only the first one
  waits, may take that for a fault.",
  "evidence": "docs.github.com, managing-github-actions-settings-for-a-repository: \"Only users who have never
  had a commit or pull request merged into this repository will require approval to run workflows.\" That is
  the setting for first-time contributors, which the same page names as the default.",
  "fix": "„Solange von einem Fremden noch nichts übernommen wurde, startet sie erst, wenn du sie auf der Seite
  seines Pull Requests freigibst.“"
 }
]
```
