# Doubt: Core

[← All prompts](../README.md) · [Report](../../docs/reports/round-02.md)

|  |  |
|---|---|
| Part of | Round 2: core, plan, page, documents |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 25, 23:12 (CET) |
| Runtime | 15 min |
| of which thinking | 7 min |
| Answers / tool calls | 25 / 65 |
| Output tokens | 87,515 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Project: "Retrievarr" 0.1, a small self-hosted program for people who run Radarr and Sonarr. Those apps search
for a title once and afterwards only watch new releases, so older gaps stay open. Retrievarr reads the
libraries and shows, based on the quality profiles stored in Radarr/Sonarr, what would still be worth
searching, in which order and why. Version 0.1 is strictly read-only: a dry run, no search is triggered.
TypeScript on Bun 1.4.5, no runtime dependencies, plain JavaScript in the browser. Two processes: src/web
(page, account, sessions) and src/worker (connections, encrypted keys, reads the apps), talking through a
socket file with a fixed command list in src/shared/protocol.ts.
KONZEPT.md (German) says what it should do, SICHERHEITSKONZEPT.md which security rules it follows, README.md
how to use it.

Your own copy, the ONLY place where you may create or change files: <workspace>/runde2-core
Put scripts into <workspace>/runde2-core/scratch and run them with "bun" (there is no node, npx or bunx; "bun
test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts invented
libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Another reviewer reported the findings below about this project. Your job is to REFUTE them. For each one,
check the code yourself and, where possible, run your own small experiment instead of trusting the given
proof. A finding is real only if the described steps really lead to the described effect in this code and the
effect matters to the user or breaks a written promise. Default to not_real if the scenario cannot happen, is
already handled elsewhere, or is a deliberate and documented decision. Correct the severity if it is
exaggerated. Return exactly one verdict per finding.

Findings:
[
 {
  "title": "Language hint claims a missing audio track when the track only has no language tag (all Sonarr v4,
  Radarr 5.x to 7.0.0)",
  "severity": "medium",
  "file": "src/worker/library.ts",
  "line": 80,
  "scenario": "An MKV has a German track marked \"undetermined\" and an English track. ffprobe reports no
  language for such an MKV track, and these app versions leave it out of audioLanguages. The answer is
  audioLanguages \"eng\" with audioStreamCount 2. The program then says that German is stored but has no audio
  track, and advises correcting the language of the file. A user who follows this removes German from a good
  German file. Its score can then fall below the minimum, and the app would replace it. The file should count
  as \"cannot be judged\".",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/cases.ts`, case 1, printed language_mismatch with count 1, unchecked 0, stored
  [German, English], audio [eng]. For \"und/eng\", which Radarr sends from 7.0.1 on, the same check returns
  null, which is right. App side, read in source: Sonarr v4.0.20.3014 VideoFileInfoReader.cs lines 98 and
  102-104 counts all audio streams but drops blank languages. Radarr v6.4.4.10685 and v7.0.0.10815 do the
  same. Radarr v7.0.1.10859 is the first to write \"und\". FFmpeg libavformat/matroskadec.c lines 3487-3488
  exports the MKV language only if it is not \"und\". Not tried with a real MKV file.",
  "fix": "Also read mediaInfo.audioStreamCount, which both apps send. In toFile(), add 'und' to the audio list
  when audioLanguages names fewer entries than there are streams. Count the entries before duplicates are
  removed."
 },
 {
  "title": "Older Sonarr v4 and Radarr v5 releases: almost all files vanish silently and the page says \"Alles
  am Ziel\"",
  "severity": "medium",
  "file": "src/worker/library.ts",
  "line": 209,
  "scenario": "Sonarr before 4.0.9.2421 (for example 4.0.9.2244) does not know includeEpisodeFile on /episode
  and ignores it. Every episode with a file arrives without episodeFile and is filtered out in line 209.
  Radarr before 5.3.3 (for example 5.2.6.8376) accepts only one movieId on /moviefile, so 49 of 50 movies per
  request are dropped in line 177. No error appears, and the README names no minimum version. The check should
  fail with a clear message instead.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun test ./scratch/old-versions.test.ts` runs the whole program against servers that answer like
  these versions. Radarr with 200 movies, 100 of them below the minimum score: monitored 4, settled 4, all
  reasons 0. Sonarr with 40 episodes, 20 of them below the minimum: monitored 0, all reasons 0. In source:
  Sonarr EpisodeController.cs lacks the parameter up to v4.0.9.2386 and has it from v4.0.9.2421. Radarr
  MovieFileController.cs takes a single nullable movieId up to v5.3.2.8504 and a list from v5.3.3.8535.
  ASP.NET SimpleTypeModelBinder.cs line 57 uses only the first value. lastSearchTime is also missing before
  Radarr 5.10.3 and in Sonarr 4.0.9.2257 and older, so everything there reads \"nie gesucht\".",
  "fix": "Count the items with hasFile whose file did not arrive. A few may vanish while reading, but above a
  small share (for example 5 %) stop with a separate error such as \"app too old\". Name Radarr 5.3.3 and
  Sonarr 4.0.10 as minimum versions in the README."
 },
 {
  "title": "A file whose quality ranks above the cutoff but is not allowed in the profile is planned forever,
  although the app refuses every release",
  "severity": "medium",
  "file": "src/worker/library.ts",
  "line": 118,
  "scenario": "The profile allows qualities up to 1080p (cutoff is the 1080p group, minimum 7000, target
  11000). The file is Bluray-2160p with score -25000, for example because the profile was changed later. The
  app refuses 1080p releases because the file ranks higher, and 2160p releases because the profile does not
  allow them. The program says \"Verstößt gegen das Profil\" or \"Score zu niedrig\" and plans the search
  again in every round. The class should be null, ideally with a hint.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/decide.ts` compares loadLibrary() with a port of the app rules for 1470 combinations
  of profile and file. In 102 of them (66 violates, 36 score) the app refuses every release when propers are
  not preferred. In detail for the file above: Bluray-1080p score 12000 gives BetterQuality, Bluray-2160p
  gives QualityNotWanted, Remux-1080p gives QualityNotWanted. Source, the same in Radarr v7.1.2.11103 and
  Sonarr v4.0.20.3014: UpgradableSpecification.cs lines 43-46 and 80, plus
  QualityAllowedByProfileSpecification.cs (line 26 in Radarr, 27 in Sonarr).",
  "fix": "Read `allowed` from the profile items (including the qualities inside groups) and the quality id of
  the file. In classify(), return null when the file is not below the cutoff and its quality is not allowed.
  Show these files as a hint."
 },
 {
  "title": "PROPER and REPACK files: with the default setting the app refuses every normal release, but the
  program plans them without a word",
  "severity": "medium",
  "file": "src/worker/library.ts",
  "line": 119,
  "scenario": "The file is a WEBDL-1080p PROPER (revision 2) in English with score -25000. The quality cutoff
  is met and the minimum is 7000. \"Propers and Repacks\" is at its default, prefer and upgrade. Both apps
  refuse any release with revision 1 at this quality, however good its score. The program lists the file under
  \"Verstößt gegen das Profil\" and gives it a place in every round, although only another PROPER or REPACK
  could replace it. The user never learns that this one setting blocks the upgrade.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/decide.ts`: with the default setting, 85 of 1470 combinations are classed violates or
  score although the app takes only a proper or repack (file at revision 2, quality allowed). In detail:
  WEBDL-1080p v1 score 12000 gives BetterRevision, Bluray-1080p v1 score 12000 gives BetterRevision, v2 is
  taken. With doNotPrefer all three are taken. Source: UpgradableSpecification.cs line 72 in Sonarr
  v4.0.20.3014 and Radarr v7.1.2.11103. Default value: ConfigService.cs line 129 (Sonarr) and 153 (Radarr).
  The program already receives both facts and drops them: downloadPropersAndRepacks (library.ts line 61) and
  quality.revision (line 78).",
  "fix": "Read both fields. If the setting is not doNotPrefer, the file has a revision above 1 (or real above
  0) and the quality cutoff is met, add a hint that names the setting, and leave the file out of the plan or
  mark it there."
 },
 {
  "title": "The plan counts one search for a season of anime or specials, but Sonarr sends one query per
  episode",
  "severity": "medium",
  "file": "src/worker/plan.ts",
  "line": 54,
  "scenario": "4 of 24 aired episodes of an anime season are missing. The plan shows \"eine Suche für 4
  Folgen\" and counts it once against the limit. Sonarr's SeasonSearch for anime sends one season query plus
  one for every monitored, aired episode, finished ones included. That is 25 queries per indexer, while four
  single searches would need 4. Season 0 works in a similar way. In 0.1 only the planned numbers and days are
  wrong. In 0.2 the hourly limit that protects the indexers would not hold.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/cases.ts`, case 5, printed one season search for the anime season (4 episodes) and
  one for season 0 (6 episodes). Sonarr side, read in source v4.0.20.3014, ReleaseSearchService.cs:
  SearchSpecial from line 362 with a loop over episodes at 378, SearchAnimeSeason from line 392 with a loop at
  418. SeasonSearchService.cs passes missingOnly = false and monitoredOnly = true. SICHERHEITSKONZEPT.md line
  36 names SeasonSearch as the planned command. seriesShape (library.ts line 96) does not read seriesType.",
  "fix": "Read seriesType. Do not bundle season 0 or series of type anime, or count such a search with its
  real number of queries."
 },
 {
  "title": "Radarr: unreleased movies count as missing, and a movie long in cinemas is called \"frisch
  erschienen\"",
  "severity": "low",
  "file": "src/worker/library.ts",
  "line": 188,
  "scenario": "isAvailable depends on the minimum availability, but the program's own release date does not.
  (A) Minimum availability \"Announced\", no date, year 0: the movie is classed \"Fehlt\" and planned before
  real gaps, while Radarr leaves it out of its own missing list. (B) Minimum availability \"In Cinemas\", in
  cinemas for 60 days, digital release in 40 days: the page says \"frisch erschienen\", and the movie is not
  planned until 14 days after the digital date, although Radarr treats it as released 60 days ago. (C)
  \"Announced\" with a cinema date in 200 days: \"Fehlt\" and \"frisch erschienen\" at the same time.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/dates.ts` printed for A: missing, fresh false; for B and C: missing, fresh true. The
  plan was [\"Angekuendigt ohne Datum\", \"Echte Luecke von 2020 (2020)\"]. Source Radarr v7.1.2.11103:
  Movie.cs, IsAvailable (Announced is always available) and GetReleaseDate (uses the cinema date for In
  Cinemas). MovieRepository.cs line 254 requires a year above 0 for missing movies; this exists in 5.9.1 but
  not in 5.8.3.",
  "fix": "Use Radarr's own releaseDate field (seen from 5.10.4 on) as `released` and fall back to the present
  rule without it. Count a movie without a file as missing only if that date exists and has passed. Otherwise
  count it as not released yet."
 },
 {
  "title": "The hint \"Upgrades sind abgeschaltet\" says the app never replaces the file, but PROPER and
  REPACK releases still replace it",
  "severity": "low",
  "file": "src/web/public/words.js",
  "line": 168,
  "scenario": "The profile has upgrades switched off, the file is WEBDL-1080p, and the proper setting is at
  its default. The text says \"Radarr ersetzt sie nie, auch wenn es etwas Besseres gibt\". A WEBDL-1080p
  PROPER is still accepted and replaces the file.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/decide.ts`, block \"Upgrades off\" (port of the app rules): Bluray-1080p v1 gives
  DiskCutoffMet, WEBDL-1080p v1 with a higher score gives DiskCutoffMet, WEBDL-1080p v2 is taken. Source:
  UpgradableSpecification.cs lines 134 and 189 in Sonarr v4.0.20.3014 and Radarr v7.1.2.11103. Radarr 5.11.0
  still lacked the exception in line 189.",
  "fix": "Change the text, for example to \"ersetzt sie höchstens noch durch einen PROPER oder REPACK
  derselben Qualität\"."
 },
 {
  "title": "\"Auflösung zu niedrig\" is wrong when the file and the cutoff have the same resolution",
  "severity": "low",
  "file": "src/web/public/words.js",
  "line": 80,
  "scenario": "In a profile, Bluray-1080p is the cutoff and WEB 1080p ranks below it. For a WEBDL-1080p file
  the page shows \"Auflösung zu niedrig\" with \"WEBDL-1080p, Ziel ist Bluray-1080p\", although both are
  1080p. In both apps a quality is source plus resolution, and the cutoff is a rank in the profile.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/label.ts` printed: reason: quality | file: WEBDL-1080p | cutoff: Bluray-1080p. The
  texts are in words.js lines 80 and 139. The class itself is right; only its name makes a false statement.",
  "fix": "Call the class \"Qualität zu niedrig\" / \"Quality too low\", also in the text some_quality and in
  KONZEPT.md line 28."
 },
 {
  "title": "The language table lacks three codes that Radarr itself maps, so the hint can be false",
  "severity": "low",
  "file": "src/worker/languages.ts",
  "line": 48,
  "scenario": "A file has an audio track with the old code mol. Radarr 7.1.2 reads it as Romanian on import
  and stores \"Romanian\". The program then claims that Romanian has no audio track. The same happens with khk
  and mvf, which Radarr reads as Mongolian (line 42 of the table).",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/names.ts` checks every code of Radarr's language list and its code mapping against
  storedButNotHeard(). It printed three false claims: Romanian mol, Mongolian khk, Mongolian mvf. Source:
  Radarr v7.1.2.11103 FileNameBuilder.cs lines 83-85, used by IsoLanguages.cs and
  AugmentLanguageFromMediaInfo.cs. khk and mvf are already there in v5.28.0.10274, mol is not in v5.28.0 or
  v6.0.4.",
  "fix": "Add 'mol' to Romanian and 'khk' and 'mvf' to Mongolian."
 },
 {
  "title": "Radarr can leave out hasFile for a single movie, and the whole library is then refused",
  "severity": "low",
  "file": "src/worker/library.ts",
  "line": 87,
  "scenario": "Since 5.3.3 Radarr fills hasFile from separate statistics that it reads before the movie list.
  If an import list adds a movie between the two steps, that one movie arrives without hasFile. The program
  refuses the complete answer with \"Unerwartete Antwort. Vielleicht führt die Adresse zu einem anderen
  Programm …\" and tries again only after six hours. It should skip just this movie.",
  "evidence": "plausible_from_reading",
  "proof": "The refusal is confirmed: `bun scratch/cases.ts`, case 2, with one of three movies lacking hasFile
  printed REFUSED: unexpected_answer. The timing window comes from reading Radarr v7.1.2.11103: hasFile is
  nullable (MovieResource.cs line 60), and null values are left out of the JSON (STJson.cs). On the develop
  branch, MovieController.cs AllMovie reads the statistics first and the movies afterwards, and
  LinkMovieStatistics skips movies without an entry. I did not provoke it on a real Radarr.",
  "fix": "Use maybe(bool) for hasFile and skip a movie without the value in this check."
 },
 {
  "title": "KONZEPT.md says Sonarr results count files, but the program counts episodes",
  "severity": "low",
  "file": "KONZEPT.md",
  "line": 44,
  "scenario": "One file holds S01E01 and S01E02 and lies below the minimum score. The overview counts 2 under
  \"Verstößt gegen das Profil\", while KONZEPT.md says that Sonarr counts files here except for \"Fehlt\". The
  numbers in the table of section 3 therefore cannot be compared with the page once a library has files with
  several episodes.",
  "evidence": "confirmed_by_experiment",
  "proof": "`bun scratch/cases.ts`, case 6: violates in entries: 2, hints count: 1, searches: 1. handlers.ts
  line 59 passes all entries to countReasons(), which counts one per episode. The page labels the total as
  \"Folgen\", so page and program agree with each other.",
  "fix": "Correct the sentence in KONZEPT.md, or count each file id only once."
 }
]
```
