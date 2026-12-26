# Second opinion: Privacy and readability

[← All prompts](../README.md) · [Report](../../docs/reports/round-12.md)

|  |  |
|---|---|
| Part of | Round 12: a last look before the upload |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 17:04 (CET) |
| Runtime | 4 min |
| of which thinking | 1 min |
| Answers / tool calls | 9 / 25 |
| Output tokens | 20,080 |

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

YOUR FOLDER: <workspace>/pruef7/leser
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
  '<workspace>/pruef7/leser' && ...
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
  "title": "The report of round 11 and the published prompt of its second opinion still point to the place
  that lets a reader narrow down the removed versions of the owner's own apps.",
  "severity": "low",
  "place": "docs/pruefberichte/runde-11.md:234-250 (also
  prompts/runde-11/05-zweitmeinung-datenschutz-und-l.md:66-76)",
  "what": "Kind of detail: the versions of the owner's Radarr and Sonarr. The numbers themselves are gone, but
  place, description, evidence, proposal and second opinion of finding 1 still name the document to look at
  and say what can be learned there. The second opinion demanded in its point 3 that this report must not
  repeat the pointer. That was done only in part. No name, address or access is revealed, but publication
  cannot be undone.",
  "evidence": "Read runde-11.md:232-250 and the prompt at the lines named, then the document they refer to.
  The line number is replaced by a marker, the name of the document and the relation are not. That the
  versions can still be narrowed down is reasoned from these texts. I did not check it against the real
  apps.",
  "fix": "In both files replace the sentences of finding 1 that name the other document or describe the
  relation by the usual marker '[Satz mit Angaben zu den Versionen der eigenen Apps entfernt.]'."
 },
 {
  "number": 2,
  "title": "One sentence in the report on the design still gives, in rounded form, a result that was removed
  four lines further down after round 11.",
  "severity": "low",
  "place": "docs/pruefberichte/entwurf.md:399",
  "what": "Kind of detail: a result calculated from the owner's real library and queue. It was removed at line
  403 because it says something about a proportion there. The description at line 399 still contains it as a
  round figure. No size, title or name comes out. The second opinion of round 11 believed that the result
  occurs nowhere else.",
  "evidence": "Read entwurf.md:397-405 and finding 3 in runde-11.md:270-286. That the figure in line 399 comes
  from the same calculation is reasoned from the context, because the design itself is not in the folder.",
  "fix": "Replace that one sentence in line 399 by '[Satz mit Angaben zur echten Bibliothek entfernt.]'."
 },
 {
  "number": 3,
  "title": "Four pages say that the API key is readable in the network 'at every check' with http://, but with
  the search switched on it is sent far more often.",
  "severity": "low",
  "place": "ANLEITUNG.md:62 (also SICHERHEITSKONZEPT.md:89, docs/sicherheitspruefung.md:13,
  src/web/public/words.js:464-465)",
  "what": "The manual defines a check as something that happens at the start, every six hours and on request.
  Someone whose app runs on another device without HTTPS therefore reads that the key crosses the network
  about four times a day. With the search switched on, every search and every look at the queue, the state of
  the app and the running command carries the key too. The statement sounds better than it is.",
  "evidence": "src/worker/arr.ts:139 sets X-Api-Key on every request. Own test with the stand-in Radarr on
  127.0.0.1, five simulated hours between two checks: 0 requests in the dry run, 180 requests with the key
  when the search was switched on (25 searches). The test file has been removed again.",
  "fix": "Write 'bei jeder Prüfung und, wenn die Suche eingeschaltet ist, mehrmals je Suche' in the four
  places, and the same in the English text."
 },
 {
  "number": 4,
  "title": "The security review page gives the memory limit without saying that it applies per app.",
  "severity": "low",
  "place": "docs/sicherheitspruefung.md:74",
  "what": "The page says that memory use is limited today to about half a gigabyte permanently and a good
  gigabyte for a short time. The limit of 200,000 entries applies to each connected app, and up to 20
  connections are allowed. With several hostile apps the use grows with each of them, so the total is not
  limited to the stated figures. SICHERHEITSKONZEPT.md:170 describes it for one app and says 'je App'.",
  "evidence": "Read src/worker/library.ts:78 (200,000 entries) and src/worker/connections.ts:11 (20
  connections). Measured with an own stand-in of 200,000 invented movies without files per app: 278 MB with
  one app, 456 MB with two, 638 MB with three (peak 823 MB). More than three apps were not measured.",
  "fix": "Insert 'je App': 'Heute ist der Verbrauch je App begrenzt: ...'."
 },
 {
  "number": 5,
  "title": "The research report says that quotes from the Radarr and Sonarr source are left out, but it
  contains literal lines of code, and their licence is not named.",
  "severity": "low",
  "place": "docs/pruefberichte/recherche.md:18",
  "what": "A reader is told that only the places are named. In fact the 'Nachgeprüft' parts quote single lines
  of code and messages from Radarr, Sonarr and .NET word for word. They are short and the file is named each
  time, so this is a wrong statement and a missing note rather than copied code. The source of Radarr and
  Sonarr is under GPL-3.0, which no page mentions.",
  "evidence": "A script found 13 different literal code lines ending in a semicolon, for example at lines 327,
  404, 459, 664, 1559, 1680, 1790 and 1844, plus an SQL statement at 1735. I compared the lines quoted at 327,
  404 and 1680 with the public Sonarr source v4.0.20.3014 (CommandController.cs, ReleaseSearchService.cs):
  they are there literally. The LICENSE files of Radarr v7.1.2.11103 and Sonarr v4.0.20.3014 are the GNU GPL
  version 3. No passage longer than one line was found.",
  "fix": "Change line 18 to: 'Längere Zitate daraus sind weggelassen. Einzelne Zeilen sind als Beleg zitiert,
  der Quellcode von Radarr und Sonarr steht unter GPL-3.0.'"
 },
 {
  "number": 6,
  "title": "No page says that Retrievarr does not belong to Radarr, Sonarr or Huntarr.",
  "severity": "low",
  "place": "README.md:11",
  "what": "The name follows the same pattern as those projects, and the program works only with Radarr and
  Sonarr. A stranger who finds the repository is not told that it is an independent project without a
  connection to their makers. Only docs/entwicklung.md:238 says that it is no fork of Huntarr or Newtarr.
  Radarr and Sonarr are not mentioned there.",
  "evidence": "Searched README.md, KONZEPT.md, ANLEITUNG.md, SECURITY.md, docs/*.md and the texts of the page
  for words such as 'abhängig', 'offiziell', 'affiliat', 'gehört nicht zu'. The only hits concern the
  independent review and dependencies.",
  "fix": "Add one sentence to README.md: 'Retrievarr ist ein eigenständiges Projekt und gehört nicht zu
  Radarr, Sonarr, Huntarr oder Newtarr.'"
 }
]
```
