# Second opinion: Setup on GitHub

[← All prompts](../README.md) · [Report](../../docs/reports/round-12.md)

|  |  |
|---|---|
| Part of | Round 12: a last look before the upload |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 17:05 (CET) |
| Runtime | 4 min |
| of which thinking | 2 min |
| Answers / tool calls | 9 / 24 |
| Output tokens | 27,242 |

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

YOUR FOLDER: <workspace>/pruef7/github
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
  '<workspace>/pruef7/github' && ...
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
  "title": "While the repository is private, both CodeQL jobs and therefore \"Freigabe\" can never turn green,
  and no page says so.",
  "severity": "medium",
  "place": "docs/ci.md:58",
  "what": "The plan is to look at and correct the first run in the private repository before publishing. On a
  free account, GitHub refuses the results of code scanning for private repositories. \"Statische Analyse
  (javascript-typescript)\" and \"Statische Analyse (actions)\" therefore end red at the upload, and
  \"Freigabe\" counts that as a failure, as intended. Nothing in the program or the workflow can correct this.
  The owner would look for a mistake that is not there. The daily check (04:23 UTC) and every pull request of
  Dependabot would be red as well, each with a full run.\n\nThe private phase also uses up a limited
  allowance: GitHub Free includes 12 USD of computing time per month, Linux costs 0.006 USD and Windows 0.010
  USD per started minute. By its time limits, one run of the 15 jobs can cost at most about 2.40 USD. I
  estimate 0.40 to 0.50 USD, so the daily check alone could use up a month's allowance. Without a payment
  method, GitHub then blocks further runs.",
  "evidence": "Read in GitHub's documentation. (1) \"If you are on a GitHub Free or GitHub Pro plan, you can
  only use code scanning on repositories that are publicly available\" (docs.github.com,
  code-security/reference/code-scanning/troubleshoot-analysis-errors/advanced-security-must-be-enabled). (2)
  Prices, rounding and the block: billing/reference/actions-runner-pricing and
  billing/concepts/product-billing/github-actions. Read in the source of codeql-action at the pinned commit
  536ab0c: api-client.ts:417-464 turns this 403 into an error, and analyze-action.ts:451 calls setFailed.
  pruefung.yml:162-189 has no exception, and pruefung.yml:236 demands \"success\" from all eight groups. I
  parsed the workflow: 15 jobs, 385 minutes of time limits, 20 of them on Windows. The estimate per run is
  reasoned from the recorded test times, not measured on GitHub.",
  "fix": "Add to docs/ci.md, before the steps: \"Solange das Repository privat ist, sind die beiden Jobs
  „Statische Analyse“ und deshalb auch „Freigabe“ immer rot: CodeQL nimmt GitHub bei kostenlosen Konten nur in
  öffentlichen Repositorys an. Alle anderen Jobs müssen grün sein. Private Läufe verbrauchen außerdem das
  monatliche Freikontingent, auch die tägliche Prüfung.\" Leave the workflow as it is: a job that is skipped
  while private would rightly fail \"Freigabe\" too."
 },
 {
  "number": 2,
  "title": "\"Einmal einrichten\" has the wrong order for the plan and does not say that three of its five
  steps need a public repository.",
  "severity": "medium",
  "place": "docs/ci.md:60",
  "what": "The section says the steps work as soon as the repository is on GitHub and are free for public
  ones. Somebody who starts with a private repository on a free account meets this:\n- Step 1 (merge lock):
  rulesets are only available in public repositories there.\n- Step 3 (private reports): exists only for
  public repositories.\n- Step 4 (environment with a reviewer): can only be configured in public
  repositories.\n- Step 5 (licence) belongs before all the others, as the text itself half admits.\n\nMissing
  altogether:\n- The branch must be called main. The workflow only starts for main, and Git may name the first
  branch differently.\n- The new repository must be created empty, without README, .gitignore or licence.\n-
  After publishing, \"Prüfung\" has to run once on main before the lock is imported. Until then main has no
  CodeQL result, and the rule blocks if the tool \"is not configured for the repository\".\n- Step 2 only
  tries a pull request with a mistake. A lock that always blocks would pass that trial too. A harmless pull
  request that can be merged is needed as well.\n- \"Prevent self-review\" must stay off in step 4, otherwise
  the only reviewer cannot approve their own release.\n\nSmall differences in names: GitHub's documentation
  now says Rulesets → Rulesets instead of Rules → Rulesets, and the button for the licence is \"Choose a
  license template\".",
  "evidence": "Compared docs/ci.md:58-72 with docs.github.com. Rulesets:
  data/reusables/gated-features/repo-rules.md in github/docs (\"available in public repositories with GitHub
  Free\"). Private reports: \"Owners and administrators of public repositories\". Environments: \"Users with
  GitHub Free plans can only configure environments for public repositories\", and required reviewers
  likewise. Self-review: deployments-and-environments. Code scanning rule: available-rules-for-rulesets, \"A
  required tool is not configured for the repository\". Menu:
  data/reusables/repositories/repo-rulesets-settings.md. pruefung.yml:8 has branches: [main]. How GitHub
  treats a pull request that has its own CodeQL result while main has none is not documented. That part is
  reasoned, and the extra run avoids the question.",
  "fix": "Put the steps in this order: 1. LICENSE into the first commit, branch main, empty private
  repository. 2. First run, all green except \"Statische Analyse\" and \"Freigabe\". 3. Settings → Danger Zone
  → Change visibility → public. 4. At once: Settings → Advanced Security → Private vulnerability reporting. 5.
  Actions → Prüfung → Run workflow on main, now everything must be green. 6. Import the ruleset. 7. Try it
  with two pull requests: one with a mistake (blocked) and a harmless one (can be merged). 8. Create the
  environment, \"Prevent self-review\" stays off. Above it: \"Die Schritte 4, 6 und 8 gehen bei einem
  kostenlosen Konto nur, wenn das Repository öffentlich ist.\""
 },
 {
  "number": 3,
  "title": "No page tells the owner what becomes visible to everybody, for good, when the private repository
  is made public.",
  "severity": "medium",
  "place": "docs/ci.md:58",
  "what": "The private phase is meant for looking and correcting. But when the repository is made public,
  everything from that phase becomes public too: every commit, including the version before a correction, with
  the name and e-mail address of its author, every pull request, and the history and logs of all runs under
  Actions. A private detail that is removed by a second commit stays readable in the first one. Overwriting
  the history does not reliably help either, because GitHub can still show old commits under their number. For
  an owner who has kept private details out of this repository, this is the one step that cannot be taken
  back.",
  "evidence": "docs.github.com, setting-repository-visibility, \"Changing from private to public\": \"Actions
  history and logs will be visible to everyone\". removing-sensitive-data-from-a-repository: after a rewrite,
  commits may still be accessible \"Directly via their commit hashes in cached views on GitHub\".
  setting-your-commit-email-address: the address set in Git \"will be visible in any future commits you
  push\", and GitHub offers a noreply address instead. A search of docs/ci.md, README.md, ANLEITUNG.md and
  SECURITY.md for noreply, Danger Zone and the commit address found nothing. The only mention of e-mail is the
  message about failed runs.",
  "fix": "Add two notes to the section. Before the first commit: \"In GitHub unter Settings → Emails „Keep my
  email addresses private“ einschalten und die dort genannte noreply-Adresse mit `git config user.email`
  eintragen. Name und Adresse stehen in jedem Commit.\" Before publishing: \"Danach sieht jeder alle Commits,
  auch ältere Fassungen, alle Pull Requests und alle Protokolle unter „Actions“. Ist in der privaten Zeit
  etwas Privates hineingeraten, lösche das Repository und lege es mit einem neuen ersten Commit neu an, statt
  es nur zu korrigieren.\""
 },
 {
  "number": 4,
  "title": "One sentence about the merge lock is wrong as soon as the repository is on GitHub, and about a
  dozen more become wrong with the first run or the licence file.",
  "severity": "medium",
  "place": "SICHERHEITSKONZEPT.md:136",
  "what": "Wrong at the upload:\n- SICHERHEITSKONZEPT.md:136 says the CI \"sperrt den Merge, sobald das
  Repository auf GitHub liegt\". It does so only after the ruleset has been imported, and on a free account
  only in a public repository. docs/ci.md:8 says it correctly.\n- docs/ci.md:60: see finding 2.\n-
  SECURITY.md:3: see finding 7.\n- README.md:11 and ANLEITUNG.md:111, \"gehört … nicht ins Internet\": the
  program is then on the internet, what is meant is access to its page.\n\nWrong after the first run:\n-
  README.md:59 \"Sie ist noch nie gelaufen\"\n- docs/ci.md:8 \"noch nie gelaufen\" and \"Unter Linux liefen
  auch die Tests noch nie\"\n- docs/sicherheitspruefung.md:24 \"Gelaufen sind sie noch nicht\"\n-
  docs/sicherheitspruefung.md:41 and :81, and SICHERHEITSKONZEPT.md:135: rights and signals only tested with
  imitated values, not under Linux\n- docs/fehlerprobe.md:7 \"Das ist noch nie geschehen\"\n-
  docs/pruefrunden.md:128 \"Gelaufen ist die Prüfung noch nicht\"\n- SICHERHEITSKONZEPT.md:142 \"Vorbereitet,
  aber noch nie gelaufen\"\n- SICHERHEITSKONZEPT.md:158 and ANLEITUNG.md:109 become ambiguous, because the
  tests then start the whole program under Linux\n\nOut of date after the first run:
  docs/sicherheitspruefung.md:50 and :51 and SICHERHEITSKONZEPT.md:141 (\"vorbereitet\").\n\nWrong after the
  licence file: docs/ci.md:66 (step 5).\n\nThe import of the lock makes no further sentence wrong.
  README.md:59, docs/ci.md:5 and docs/ci.md:8 already speak of the time after the setup.",
  "evidence": "Searched all pages outside the reports and prompts for GitHub, CI, Linux, Lizenz, \"noch nie\",
  \"noch nicht\", \"vorbereitet\", \"sobald\", Merge and Repository, and read each hit in its context. The
  workflow runs all tests, among them `start` with real Linux rights, and the whole mutation test on
  ubuntu-24.04 (pruefung.yml:44-107). dev/prove-tests.ts:45 adds the two Linux entries there. The reports and
  prompts are dated originals and should stay as they are.",
  "fix": "Tie the statements to a date instead of \"noch nie\", for example:\n- README.md:59: \"Bis zum
  26.12.2026 ist sie noch nie gelaufen, was seitdem lief, zeigt der Reiter „Actions“.\"\n- docs/ci.md:8:
  \"Stand 26.12.2026, vor dem Hochladen: Diese Workflows sind geschrieben, aber noch nie gelaufen, auch die
  Tests liefen noch nie unter Linux. Was seitdem lief, zeigt der Reiter „Actions“. Die Sperre beim Merge
  greift erst nach der Einrichtung.\"\n- The same pattern (\"Bis zum 26.12.2026 …\") for
  docs/sicherheitspruefung.md:24, :41, :81, docs/fehlerprobe.md:7 and SICHERHEITSKONZEPT.md:135, :142. In
  docs/pruefrunden.md:128: \"Gelaufen war die Prüfung damals noch nicht.\"\n- SICHERHEITSKONZEPT.md:136:
  \"Zusätzlich durchsucht die CI auf GitHub jeden Commit. Den Merge sperrt sie erst nach der Einrichtung.\"\n-
  SICHERHEITSKONZEPT.md:141 and docs/sicherheitspruefung.md:50: \"Auf GitHub sucht die CI danach, bei jedem
  Pull Request und täglich.\" docs/sicherheitspruefung.md:51: \"CI vorhanden, signierte Images kommen mit
  Docker\".\n- SICHERHEITSKONZEPT.md:158 and ANLEITUNG.md:109: \"Im Alltag wurde Retrievarr unter Linux noch
  nicht benutzt.\"\n- README.md:11 and ANLEITUNG.md:111: \"Bis dahin sollte seine Seite nicht aus dem Internet
  erreichbar sein.\"\n- docs/ci.md:66: delete the step once LICENSE is part of the first commit."
 },
 {
  "number": 5,
  "title": "Whoever switches on CodeQL's \"Default setup\" on the page that step 3 opens blocks every merge,
  and docs/ci.md does not warn of it.",
  "severity": "low",
  "place": "docs/ci.md:64",
  "what": "Step 3 sends the owner to Settings → Advanced Security. The same page offers CodeQL's default
  setup, which looks like a sensible extra. Once it is on, GitHub refuses the results of the project's own
  CodeQL jobs and disables existing CodeQL workflows. Here the CodeQL job is part of pruefung.yml, so either
  \"Freigabe\" turns red or the whole workflow no longer starts and \"Freigabe\" is never reported. In both
  cases no pull request can be merged, not even by the owner, until the default setup is switched off and the
  workflow is enabled again.",
  "evidence": "docs.github.com, troubleshoot-analysis-errors/results-different-than-expected: \"When you
  enable default setup, this disables the existing CodeQL workflow file and blocks any CodeQL API analysis
  from uploading results.\" codeql-action at commit 536ab0c, upload-lib.ts:966, contains the matching error
  message. pruefung.yml:162-189 holds the CodeQL job. Which of the two outcomes occurs for a workflow with
  other jobs in it is reasoned, not tried.",
  "fix": "Add to step 3: \"„CodeQL analysis“ auf derselben Seite **nicht** einrichten („Default setup“). Das
  übernimmt schon die eigene Prüfung, und beides zusammen sperrt jeden Merge.\""
 },
 {
  "number": 6,
  "title": "The check does not start by itself for the first pull request of a stranger, although docs/ci.md
  says it runs for every one.",
  "severity": "low",
  "place": "docs/ci.md:5",
  "what": "\"Bei jedem Pull Request prüft GitHub Actions …\" is not true for people who have never
  contributed: in public repositories GitHub waits until somebody with write access approves the run. After
  the import of the lock, such a pull request simply shows \"Freigabe\" as expected and nothing happens. An
  owner who is new to GitHub may take that for a fault. The click is also the moment to read changes under
  .github first.",
  "evidence": "docs.github.com, managing-github-actions-settings-for-a-repository, \"Controlling changes from
  forks to workflows in public repositories\": \"By default, all first-time contributors require approval to
  run workflows.\" Neither docs/ci.md nor the template for pull requests mentions it.",
  "fix": "Add below the table \"Der Weg eines Pull Requests\" or in \"Grenzen\": \"Beim ersten Pull Request
  eines Fremden startet die Prüfung erst, wenn du sie auf seiner Seite freigibst. Lies vorher, was er unter
  `.github`, in `test` und in `dev` ändert.\""
 },
 {
  "number": 7,
  "title": "SECURITY.md sends people to a button that does not exist until a later step of the setup, and
  names a tab that GitHub has renamed.",
  "severity": "low",
  "place": "SECURITY.md:3",
  "what": "The only way to report offered is \"Reiter „Security“, dann „Report a vulnerability“\". Private
  reports are off by default and can only be switched on in a public repository. Between publishing and step 3
  of docs/ci.md there is no private way at all, although SICHERHEITSKONZEPT.md:110 promises it \"ab dem ersten
  öffentlichen Tag\". The tab is now called \"Security and quality\". The promised answer within 3 days also
  depends on the owner getting a message: GitHub only notifies people who watch the repository with \"All
  Activity\" or \"Security alerts\" and have notifications switched on.",
  "evidence": "docs.github.com: privately-reporting-a-security-vulnerability (\"click Security and quality\",
  then \"Report a vulnerability\"), and configure-vulnerability-reporting/configure-for-a-repository (public
  repositories only, Enable, section \"Configuring notifications\"). Round 10 noticed the new name of the tab
  and did not count it. The order and the notification are new.",
  "fix": "SECURITY.md:3: \"Reiter „Security and quality“ (früher „Security“), dann „Report a vulnerability“\".
  docs/ci.md: make this the first step directly after publishing and add: \"Danach oben im Repository Watch →
  Custom → Security alerts, damit dich Meldungen erreichen.\""
 },
 {
  "number": 8,
  "title": "The project's own condition for a public beta cannot be met before the repository is public.",
  "severity": "low",
  "place": "SICHERHEITSKONZEPT.md:121",
  "what": "The table \"Freigabe\" demands for the \"Öffentliche Beta\" a static analysis \"ohne offene
  kritische Befunde\". Static analysis is CodeQL, and on a free account its findings can only be stored and
  viewed once the repository is public. It has never run so far. If the first public version counts as a
  public beta, the project breaks its own rule on that day. If it does not, no page says so. README.md:6 only
  calls it \"Vorabversion\".",
  "evidence": "SICHERHEITSKONZEPT.md:121 against finding 1. docs/sicherheitspruefung.md:24 says that static
  analysis has not run yet. No page defines \"Öffentliche Beta\".",
  "fix": "Change the row to: \"Öffentliche Beta | Secret-Scan, Abhängigkeits-Scan und statische Analyse sind
  auf GitHub gelaufen und haben keine offenen kritischen Befunde. Bis dahin ist auch das öffentliche
  Repository nur eine Vorabversion.\""
 },
 {
  "number": 9,
  "title": "package.json allows version 3 of the AGPL only, while three pages just say \"AGPL-3.0\".",
  "severity": "low",
  "place": "README.md:6",
  "what": "\"AGPL-3.0-only\" in package.json fits the licence text, and GitHub will show \"AGPL-3.0\". But the
  licence file itself does not say whether later versions are allowed. Its appendix even shows a sample text
  with \"any later version\". The pages people read (README.md:6, ANLEITUNG.md:130, KONZEPT.md:100) say
  \"AGPL-3.0\", which leaves that open. The \"only\" stands in a single line of package.json. The folder as it
  is today contains no licence text at all.",
  "evidence": "package.json:6 has \"AGPL-3.0-only\". There is no LICENSE in the folder. Section 14 of the AGPL
  3.0: if a program names no version, any published version may be chosen. GitHub recognises licences with
  Licensee. Its public source by default only looks at files such as LICENSE (project.rb: detect_packages:
  false) and maps \"-only\" to the plain licence (matchers/package.rb). Comparable case: mastodon/mastodon has
  \"AGPL-3.0-or-later\" in package.json, and its GitHub page shows \"AGPL-3.0 license\".",
  "fix": "Put LICENSE into the first commit, unchanged, and write in the three places \"Lizenz [AGPL-3.0, nur
  Version 3](LICENSE)\". The file and the links have to come in the same commit, because `bun run docs` fails
  for a link without a target."
 }
]
```
