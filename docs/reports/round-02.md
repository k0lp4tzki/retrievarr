# Round 2: core, plan, page, documents

[← All review rounds](../review-rounds.md)

Four reviewers with one area each. Four others try to refute every finding.

|  |  |
|---|---|
| Start | Dec 25, 22:56 (CET) |
| Duration | 49 min |
| Findings | 73, of which 68 were justified |
| Agents | 8, 2:40 h in total |
| Reasoning | level max, 1:18 h of pure thinking time |
| Tool calls | 506 |
| Prompts | [prompts/round-02](../../prompts/round-02/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Core

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Language hint claims a missing audio track when the track only has no language tag (all Sonarr v4, Radarr 5.x to 7.0.0) | medium | confirmed |
| 2 | Older Sonarr v4 and Radarr v5 releases: almost all files vanish silently and the page says "Alles am Ziel" | medium | confirmed |
| 3 | A file whose quality ranks above the cutoff but is not allowed in the profile is planned forever, although the app refuses every release | medium | confirmed |
| 4 | PROPER and REPACK files: with the default setting the app refuses every normal release, but the program plans them without a word | medium | confirmed as **low** |
| 5 | The plan counts one search for a season of anime or specials, but Sonarr sends one query per episode | medium | confirmed as **low** |
| 6 | Radarr: unreleased movies count as missing, and a movie long in cinemas is called "frisch erschienen" | low | confirmed |
| 7 | The hint "Upgrades sind abgeschaltet" says the app never replaces the file, but PROPER and REPACK releases still replace it | low | confirmed |
| 8 | "Auflösung zu niedrig" is wrong when the file and the cutoff have the same resolution | low | confirmed |
| 9 | The language table lacks three codes that Radarr itself maps, so the hint can be false | low | confirmed |
| 10 | Radarr can leave out hasFile for a single movie, and the whole library is then refused | low | confirmed |
| 11 | KONZEPT.md says Sonarr results count files, but the program counts episodes | low | confirmed |

<details>
<summary><b>1.</b> Language hint claims a missing audio track when the track only has no language tag (all Sonarr v4, Radarr 5.x to 7.0.0)</summary>

**Place:** src/worker/library.ts:80

**What happens:** An MKV has a German track marked "undetermined" and an English track. ffprobe reports no language for such an MKV track, and these app versions leave it out of audioLanguages. The answer is audioLanguages "eng" with audioStreamCount 2. The program then says that German is stored but has no audio track, and advises correcting the language of the file. A user who follows this removes German from a good German file. Its score can then fall below the minimum, and the app would replace it. The file should count as "cannot be judged".

**Evidence:** confirmed\_by\_experiment

`bun scratch/cases.ts`, case 1, printed language\_mismatch with count 1, unchecked 0, stored \[German, English\], audio \[eng\]. For "und/eng", which Radarr sends from 7.0.1 on, the same check returns null, which is right. App side, read in source: Sonarr v4.0.20.3014 VideoFileInfoReader.cs lines 98 and 102-104 counts all audio streams but drops blank languages. Radarr v6.4.4.10685 and v7.0.0.10815 do the same. Radarr v7.0.1.10859 is the first to write "und". FFmpeg libavformat/matroskadec.c lines 3487-3488 exports the MKV language only if it is not "und". Not tried with a real MKV file.

**Suggestion:** Also read mediaInfo.audioStreamCount, which both apps send. In toFile(), add 'und' to the audio list when audioLanguages names fewer entries than there are streams. Count the entries before duplicates are removed.

**Second opinion (confirmed):** The false hint appears exactly as described and advises correcting a language that is right. This breaks the program's own promise in languages.ts ("a track has no language tag: then nothing is claimed") and the page text about files that cannot be judged. One limit is missing from the report: at a normal import the media info overrides the stored languages, so the app would store only English for such a file and no hint would appear. The false hint hits files where German was stored another way: libraries taken over from Sonarr v3 (which did not read languages from the tracks), files imported while analysis was off, and languages corrected by hand. For hand-corrected files the advice is harmful, because it undoes a correct entry.

**How it was checked:** Ran the whole program with &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 1: audioLanguages "eng" with 2 tracks gives the hint, "und/eng" gives none. Read in source: VideoFileInfoReader.cs and MediaInfoResource.cs (Sonarr 4.0.20; Radarr 5.28, 6.4.4, 7.0.0, 7.0.1, 7.1.2), AggregateLanguage.cs, AugmentLanguageFromMediaInfo.cs, and FFmpeg matroskadec.c in 5.1.4, 6.1, 7.1 and 8.0, which all skip "und". Tried the proposed fix on six cases in scratch/fixes-check.ts: it removes the false claim and keeps the true ones. Not tried with a real MKV file or a real app.

</details>

<details>
<summary><b>2.</b> Older Sonarr v4 and Radarr v5 releases: almost all files vanish silently and the page says "Alles am Ziel"</summary>

**Place:** src/worker/library.ts:209

**What happens:** Sonarr before 4.0.9.2421 (for example 4.0.9.2244) does not know includeEpisodeFile on /episode and ignores it. Every episode with a file arrives without episodeFile and is filtered out in line 209. Radarr before 5.3.3 (for example 5.2.6.8376) accepts only one movieId on /moviefile, so 49 of 50 movies per request are dropped in line 177. No error appears, and the README names no minimum version. The check should fail with a clear message instead.

**Evidence:** confirmed\_by\_experiment

`bun test ./scratch/old-versions.test.ts` runs the whole program against servers that answer like these versions. Radarr with 200 movies, 100 of them below the minimum score: monitored 4, settled 4, all reasons 0. Sonarr with 40 episodes, 20 of them below the minimum: monitored 0, all reasons 0. In source: Sonarr EpisodeController.cs lacks the parameter up to v4.0.9.2386 and has it from v4.0.9.2421. Radarr MovieFileController.cs takes a single nullable movieId up to v5.3.2.8504 and a list from v5.3.3.8535. ASP.NET SimpleTypeModelBinder.cs line 57 uses only the first value. lastSearchTime is also missing before Radarr 5.10.3 and in Sonarr 4.0.9.2257 and older, so everything there reads "nie gesucht".

**Suggestion:** Count the items with hasFile whose file did not arrive. A few may vanish while reading, but above a small share (for example 5 %) stop with a separate error such as "app too old". Name Radarr 5.3.3 and Sonarr 4.0.10 as minimum versions in the README.

**Second opinion (confirmed):** Confirmed. With 1000 movies on Radarr 5.2.6 the program sees 118, and 5 instead of 300 below the minimum score. With 400 episodes on Sonarr 4.0.9.2244 it sees only the 20 missing ones. No error appears, and neither the README nor the code knows a minimum version. The page shows "Alles am Ziel" only when nothing is missing; otherwise it shows believable but wrong numbers. Only versions more than two years old are affected: the first stable releases that work are Radarr 5.3.6 and Sonarr 4.0.10 (October 2024). For those users, however, the result is almost completely wrong.

**How it was checked:** Wrote my own stand-ins from the sources of both old versions and ran &lt;workspace&gt;/runde2-core/scratch/old-apps-check.ts, and also ran the reviewer's whole-program test. Read in source: EpisodeController.cs in six Sonarr versions, MovieFileController.cs in six Radarr versions, SimpleTypeModelBinder.cs (first value only), and MovieFileResource.cs of 5.2.6 (it has all required fields, so no error is triggered). Looked up the release dates on GitHub.

**Suggestion of the second opinion:** Compare the version number instead of using a 5 % share. The share would refuse a current app with a small library as soon as one file vanishes (1 of 15 is already 7 %). loadLibrary() already has the version, so compare it there and stop with a separate scan error such as "app too old". Do not do it in identify(), because the connection test deliberately gives the same answer for every failure. Sensible minimum versions, also for the README: Radarr 5.10.4 and Sonarr 4.0.10. Radarr only sends the last search time from 5.10.3 on; before that, everything would read "nie gesucht".

</details>

<details>
<summary><b>3.</b> A file whose quality ranks above the cutoff but is not allowed in the profile is planned forever, although the app refuses every release</summary>

**Place:** src/worker/library.ts:118

**What happens:** The profile allows qualities up to 1080p (cutoff is the 1080p group, minimum 7000, target 11000). The file is Bluray-2160p with score -25000, for example because the profile was changed later. The app refuses 1080p releases because the file ranks higher, and 2160p releases because the profile does not allow them. The program says "Verstößt gegen das Profil" or "Score zu niedrig" and plans the search again in every round. The class should be null, ideally with a hint.

**Evidence:** confirmed\_by\_experiment

`bun scratch/decide.ts` compares loadLibrary() with a port of the app rules for 1470 combinations of profile and file. In 102 of them (66 violates, 36 score) the app refuses every release when propers are not preferred. In detail for the file above: Bluray-1080p score 12000 gives BetterQuality, Bluray-2160p gives QualityNotWanted, Remux-1080p gives QualityNotWanted. Source, the same in Radarr v7.1.2.11103 and Sonarr v4.0.20.3014: UpgradableSpecification.cs lines 43-46 and 80, plus QualityAllowedByProfileSpecification.cs (line 26 in Radarr, 27 in Sonarr).

**Suggestion:** Read `allowed` from the profile items (including the qualities inside groups) and the quality id of the file. In classify(), return null when the file is not below the cutoff and its quality is not allowed. Show these files as a hint.

**Second opinion (confirmed):** Confirmed. Lower qualities are refused because the file ranks higher, and its own quality is refused because the profile does not allow it. The code says it leaves out what the app would turn down anyway, and this case is missed. KONZEPT.md section 7 does not cover it: there a matching release can still exist, here none can. It happens in ordinary setups, for example a Remux or 4K file in a profile where these qualities were simply unticked. Nothing is damaged, and the waiting times planned for 0.2 would limit the repeats, but the entry can never be resolved and the user is not told why. The proposed condition is exact. The hint is a necessary part of the fix, because null alone would count the file as "Am Ziel".

**How it was checked:** Wrote my own port of the app rules line by line from UpgradableSpecification.cs, UpgradeDiskSpecification.cs, UpgradeAllowedSpecification.cs, QualityAllowedByProfileSpecification.cs and QualityProfile.cs (Sonarr 4.0.20). A diff showed that UpgradableSpecification.cs is the same in Radarr 7.1.2 except for a parameter name and a log text. &lt;workspace&gt;/runde2-core/scratch/rules-check.ts compared 40,960 combinations with classify(). With propers not preferred, the app takes nothing in all 2176 planned cases that meet the proposed condition, and in no other planned case. With the default setting, a PROPER of a higher allowed quality is still possible in some of them.

</details>

<details>
<summary><b>4.</b> PROPER and REPACK files: with the default setting the app refuses every normal release, but the program plans them without a word</summary>

**Place:** src/worker/library.ts:119

**What happens:** The file is a WEBDL-1080p PROPER (revision 2) in English with score -25000. The quality cutoff is met and the minimum is 7000. "Propers and Repacks" is at its default, prefer and upgrade. Both apps refuse any release with revision 1 at this quality, however good its score. The program lists the file under "Verstößt gegen das Profil" and gives it a place in every round, although only another PROPER or REPACK could replace it. The user never learns that this one setting blocks the upgrade.

**Evidence:** confirmed\_by\_experiment

`bun scratch/decide.ts`: with the default setting, 85 of 1470 combinations are classed violates or score although the app takes only a proper or repack (file at revision 2, quality allowed). In detail: WEBDL-1080p v1 score 12000 gives BetterRevision, Bluray-1080p v1 score 12000 gives BetterRevision, v2 is taken. With doNotPrefer all three are taken. Source: UpgradableSpecification.cs line 72 in Sonarr v4.0.20.3014 and Radarr v7.1.2.11103. Default value: ConfigService.cs line 129 (Sonarr) and 153 (Radarr). The program already receives both facts and drops them: downloadPropersAndRepacks (library.ts line 61) and quality.revision (line 78).

**Suggestion:** Read both fields. If the setting is not doNotPrefer, the file has a revision above 1 (or real above 0) and the quality cutoff is met, add a hint that names the setting, and leave the file out of the plan or mark it there.

**Second opinion (confirmed as low):** The app behaves as described: with the default setting, a PROPER file at or above the quality cutoff is only replaced by another PROPER or REPACK. The program's statements are not wrong, though. The file really is below the required score, and a search can still succeed. No written promise is broken; what is missing is a hint. That hint would be useful, because a single global setting blocks the upgrade and the hints page is meant for exactly such settings. Only a small part of a library is affected, and nobody who has set propers to "do not prefer". Therefore low instead of medium.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/rules-check.ts (own port of the app rules): in all 2112 planned cases of this kind the app takes only a PROPER or REPACK with the default setting, and also normal releases with doNotPrefer. The single cases also show that doNotUpgrade blocks in the same way and that a PROPER below the quality cutoff is not affected. Read in source: Revision.cs, QualityModelComparer.cs, QualityParser.cs, and the default value in ConfigService.cs of both apps.

**Suggestion of the second opinion:** Only add the hint, with the number of files and the name of the setting. Leave class and plan unchanged: removing these files from the plan would hide searches that can still succeed. Condition: setting is not doNotPrefer, file is not below the quality cutoff, and revision version is above 1 or real is above 0.

</details>

<details>
<summary><b>5.</b> The plan counts one search for a season of anime or specials, but Sonarr sends one query per episode</summary>

**Place:** src/worker/plan.ts:54

**What happens:** 4 of 24 aired episodes of an anime season are missing. The plan shows "eine Suche für 4 Folgen" and counts it once against the limit. Sonarr's SeasonSearch for anime sends one season query plus one for every monitored, aired episode, finished ones included. That is 25 queries per indexer, while four single searches would need 4. Season 0 works in a similar way. In 0.1 only the planned numbers and days are wrong. In 0.2 the hourly limit that protects the indexers would not hold.

**Evidence:** confirmed\_by\_experiment

`bun scratch/cases.ts`, case 5, printed one season search for the anime season (4 episodes) and one for season 0 (6 episodes). Sonarr side, read in source v4.0.20.3014, ReleaseSearchService.cs: SearchSpecial from line 362 with a loop over episodes at 378, SearchAnimeSeason from line 392 with a loop at 418. SeasonSearchService.cs passes missingOnly = false and monitoredOnly = true. SICHERHEITSKONZEPT.md line 36 names SeasonSearch as the planned command. seriesShape (library.ts line 96) does not read seriesType.

**Suggestion:** Read seriesType. Do not bundle season 0 or series of type anime, or count such a search with its real number of queries.

**Second opinion (confirmed as low):** The Sonarr side is right. A season search for an anime season with 24 aired episodes, 4 of them open, leads to 25 queries per indexer, while four single searches need 4. For 30 specials with 6 open it is 31 against 12. Bundling therefore achieves the opposite of its purpose here. In version 0.1, however, nothing is triggered. The displayed number is even correct as a count of started search commands, only the load behind it is far higher. Therefore low for 0.1. It must be solved before 0.2, because otherwise the hourly and daily limits do not protect the indexers as SICHERHEITSKONZEPT.md section 7 promises. The first option of the fix (do not bundle season 0 and anime) is the simpler one and is enough.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 5, through the whole program: the page shows "eine Suche für 4 Folgen" for the anime season and one search for 6 specials. Read in source (Sonarr 4.0.20): ReleaseSearchService.cs (SeasonSearch, SearchAnimeSeason, SearchSpecial), SeasonSearchService.cs (missingOnly false, monitoredOnly true), NewznabRequestGenerator.cs and SeriesResource.cs (seriesType is sent). The query numbers are counted from the source (scratch/fixes-check.ts), not measured on a real Sonarr.

</details>

<details>
<summary><b>6.</b> Radarr: unreleased movies count as missing, and a movie long in cinemas is called "frisch erschienen"</summary>

**Place:** src/worker/library.ts:188

**What happens:** isAvailable depends on the minimum availability, but the program's own release date does not. (A) Minimum availability "Announced", no date, year 0: the movie is classed "Fehlt" and planned before real gaps, while Radarr leaves it out of its own missing list. (B) Minimum availability "In Cinemas", in cinemas for 60 days, digital release in 40 days: the page says "frisch erschienen", and the movie is not planned until 14 days after the digital date, although Radarr treats it as released 60 days ago. (C) "Announced" with a cinema date in 200 days: "Fehlt" and "frisch erschienen" at the same time.

**Evidence:** confirmed\_by\_experiment

`bun scratch/dates.ts` printed for A: missing, fresh false; for B and C: missing, fresh true. The plan was \["Angekuendigt ohne Datum", "Echte Luecke von 2020 (2020)"\]. Source Radarr v7.1.2.11103: Movie.cs, IsAvailable (Announced is always available) and GetReleaseDate (uses the cinema date for In Cinemas). MovieRepository.cs line 254 requires a year above 0 for missing movies; this exists in 5.9.1 but not in 5.8.3.

**Suggestion:** Use Radarr's own releaseDate field (seen from 5.10.4 on) as `released` and fall back to the present rule without it. Count a movie without a file as missing only if that date exists and has passed. Otherwise count it as not released yet.

**Second opinion (confirmed):** All three cases are confirmed. The page shows, for example, "Erschienen 13.07.2027 frisch erschienen" for a movie that is still 200 days away. This contradicts KONZEPT.md, which defines missing as released and without a file. It is not exotic: "Announced" was the preset in Radarr's own add dialog in older versions such as 5.2.6. The effect is small: wrong labels, a slightly too high number for "Fehlt", and a pointless planned search only for movies without any date. The proposed fix goes wrong for old movies without any date.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 6, through the whole program with the texts of the real page. Read in source (Radarr 7.1.2): IsAvailable and GetReleaseDate in Movie.cs, MoviesWithoutFilesBuilder in MovieRepository.cs (year above 0), SkyHookProxy.cs, and addMovieActions.js in 5.2.6 ("announced") and 7.1.2 ("released"). Tried the proposed rule on six kinds of movies in scratch/fixes-check.ts.

**Suggestion of the second opinion:** Use releaseDate as proposed, but do not treat a missing date as "not released yet" in general. A film from 1962 without any date and with "Announced" is in Radarr's own missing list and is planned correctly today; the proposed rule would show it as "Erscheint noch" and never search it. Better: if there is a date, it must have passed; if there is none, the year must be above 0 and not later than the current year. isAvailable stays a condition in both cases.

</details>

<details>
<summary><b>7.</b> The hint "Upgrades sind abgeschaltet" says the app never replaces the file, but PROPER and REPACK releases still replace it</summary>

**Place:** src/web/public/words.js:168

**What happens:** The profile has upgrades switched off, the file is WEBDL-1080p, and the proper setting is at its default. The text says "Radarr ersetzt sie nie, auch wenn es etwas Besseres gibt". A WEBDL-1080p PROPER is still accepted and replaces the file.

**Evidence:** confirmed\_by\_experiment

`bun scratch/decide.ts`, block "Upgrades off" (port of the app rules): Bluray-1080p v1 gives DiskCutoffMet, WEBDL-1080p v1 with a higher score gives DiskCutoffMet, WEBDL-1080p v2 is taken. Source: UpgradableSpecification.cs lines 134 and 189 in Sonarr v4.0.20.3014 and Radarr v7.1.2.11103. Radarr 5.11.0 still lacked the exception in line 189.

**Suggestion:** Change the text, for example to "ersetzt sie höchstens noch durch einen PROPER oder REPACK derselben Qualität".

**Second opinion (confirmed):** The word "nie" is not correct. With upgrades switched off and the default setting for propers, both apps still accept a PROPER or REPACK of the same quality. The exception is narrow: a better quality or a better score is refused, and with "do not prefer" the PROPER is refused as well. The advice in the hint stays right, so only the text is affected. The proposed wording with "höchstens" is correct for every setting.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/rules-check.ts, both blocks for case 7 (own port of the app rules): Bluray-1080p and a higher score give DiskCutoffMet, a WEBDL-1080p v2 is taken, and with doNotPrefer it gives UpgradesNotAllowed. Read UpgradableSpecification.cs and UpgradeAllowedSpecification.cs in Sonarr 4.0.20 and UpgradableSpecification.cs in Radarr 7.1.2. The German text was printed from the real page file in scratch/verify.test.ts.

</details>

<details>
<summary><b>8.</b> "Auflösung zu niedrig" is wrong when the file and the cutoff have the same resolution</summary>

**Place:** src/web/public/words.js:80

**What happens:** In a profile, Bluray-1080p is the cutoff and WEB 1080p ranks below it. For a WEBDL-1080p file the page shows "Auflösung zu niedrig" with "WEBDL-1080p, Ziel ist Bluray-1080p", although both are 1080p. In both apps a quality is source plus resolution, and the cutoff is a rank in the profile.

**Evidence:** confirmed\_by\_experiment

`bun scratch/label.ts` printed: reason: quality \| file: WEBDL-1080p \| cutoff: Bluray-1080p. The texts are in words.js lines 80 and 139. The class itself is right; only its name makes a false statement.

**Suggestion:** Call the class "Qualität zu niedrig" / "Quality too low", also in the text some\_quality and in KONZEPT.md line 28.

**Second opinion (confirmed):** The page shows "Auflösung zu niedrig" next to "WEBDL-1080p, Ziel ist Bluray-1080p", which contradicts itself. The sorting is right, only the name is wrong. It is more frequent than the report suggests: Radarr's own profile HD-1080p and the widely used TRaSH guide profile "HD Bluray + WEB" both have Bluray-1080p as cutoff with WEB 1080p below it. With upgrades allowed, WEB-1080p files that are not below the minimum score get this label. The consequence is still only a wrong name, because the detail beside it is correct.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 8: whole program with a profile modelled on Radarr's HD-1080p and the texts of the real page. Read QualityProfileService.cs and Quality.cs (Radarr 7.1.2) and the public profile file hd-bluray-web.json of the TRaSH guides. The wording is in words.js lines 80 and 143 and in KONZEPT.md line 28.

</details>

<details>
<summary><b>9.</b> The language table lacks three codes that Radarr itself maps, so the hint can be false</summary>

**Place:** src/worker/languages.ts:48

**What happens:** A file has an audio track with the old code mol. Radarr 7.1.2 reads it as Romanian on import and stores "Romanian". The program then claims that Romanian has no audio track. The same happens with khk and mvf, which Radarr reads as Mongolian (line 42 of the table).

**Evidence:** confirmed\_by\_experiment

`bun scratch/names.ts` checks every code of Radarr's language list and its code mapping against storedButNotHeard(). It printed three false claims: Romanian mol, Mongolian khk, Mongolian mvf. Source: Radarr v7.1.2.11103 FileNameBuilder.cs lines 83-85, used by IsoLanguages.cs and AugmentLanguageFromMediaInfo.cs. khk and mvf are already there in v5.28.0.10274, mol is not in v5.28.0 or v6.0.4.

**Suggestion:** Add 'mol' to Romanian and 'khk' and 'mvf' to Mongolian.

**Second opinion (confirmed):** Correct. Radarr 7.1.2 maps mol to Romanian and khk and mvf to Mongolian, stores that language at import, and still sends the original code of the track in audioLanguages. The program then claims that the language has no audio track. This is very rare, because such codes hardly occur, but the claim is false and the fix consists of three entries.

**How it was checked:** Read the code table in FileNameBuilder.cs (lines 83 to 85), IsoLanguages.cs, AugmentLanguageFromMediaInfo.cs and MediaInfoResource.cs of Radarr 7.1.2. Ran the reviewer's comparison of all codes, which finds exactly these three false claims, and called storedButNotHeard() with the three codes myself in &lt;workspace&gt;/runde2-core/scratch/fixes-check.ts.

</details>

<details>
<summary><b>10.</b> Radarr can leave out hasFile for a single movie, and the whole library is then refused</summary>

**Place:** src/worker/library.ts:87

**What happens:** Since 5.3.3 Radarr fills hasFile from separate statistics that it reads before the movie list. If an import list adds a movie between the two steps, that one movie arrives without hasFile. The program refuses the complete answer with "Unerwartete Antwort. Vielleicht führt die Adresse zu einem anderen Programm …" and tries again only after six hours. It should skip just this movie.

**Evidence:** plausible\_from\_reading

The refusal is confirmed: `bun scratch/cases.ts`, case 2, with one of three movies lacking hasFile printed REFUSED: unexpected\_answer. The timing window comes from reading Radarr v7.1.2.11103: hasFile is nullable (MovieResource.cs line 60), and null values are left out of the JSON (STJson.cs). On the develop branch, MovieController.cs AllMovie reads the statistics first and the movies afterwards, and LinkMovieStatistics skips movies without an entry. I did not provoke it on a real Radarr.

**Suggestion:** Use maybe(bool) for hasFile and skip a movie without the value in this check.

**Second opinion (confirmed):** The refusal is confirmed: one of 300 movies without hasFile makes the whole check fail, with the misleading text about another program or a login page. The time window exists in Radarr 7.1.2: the file statistics are read first and the movies afterwards, a movie without statistics gets no hasFile, and empty values are left out of the answer. The window is probably very short, so this will be very rare. It heals with the next check or a click on "Jetzt prüfen", and an older result stays visible. It still counts, because the project's own rule, covered by a test in library.test.ts, is that a file that vanishes while reading must not stop the check. When fixing it, the movie must really be skipped: an empty value alone would count it as "Fehlt".

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 10, through the whole program. Read in source: AllMovie and LinkMovieStatistics in MovieController.cs, MovieResource.cs, MovieStatisticsRepository.cs (all Radarr 7.1.2), and STJson.cs (read in Sonarr's version). hasFile is nullable from 5.3.3 on. The time window itself was not provoked on a real Radarr.

</details>

<details>
<summary><b>11.</b> KONZEPT.md says Sonarr results count files, but the program counts episodes</summary>

**Place:** KONZEPT.md:44

**What happens:** One file holds S01E01 and S01E02 and lies below the minimum score. The overview counts 2 under "Verstößt gegen das Profil", while KONZEPT.md says that Sonarr counts files here except for "Fehlt". The numbers in the table of section 3 therefore cannot be compared with the page once a library has files with several episodes.

**Evidence:** confirmed\_by\_experiment

`bun scratch/cases.ts`, case 6: violates in entries: 2, hints count: 1, searches: 1. handlers.ts line 59 passes all entries to countReasons(), which counts one per episode. The page labels the total as "Folgen", so page and program agree with each other.

**Suggestion:** Correct the sentence in KONZEPT.md, or count each file id only once.

**Second opinion (confirmed):** The program counts every episode, also when two episodes share one file. KONZEPT.md line 44 says the opposite for a table that is headed as the result of version 0.1, and then calls the &lt;number&gt; hits of class A "Folgen" in the same paragraph. Only the document is affected; page and program agree with each other. The numbers differ only in libraries with files that hold several episodes. Whether the numbers in the table were counted by file or by episode cannot be told from the project.

**How it was checked:** &lt;workspace&gt;/runde2-core/scratch/verify.test.ts, case 11: one file with two episodes gives "2 von 2 Folgen noch nicht am Ziel" and "Verstößt gegen das Profil: 2", but one planned search. Read countReasons() in plan.ts, its use in handlers.ts line 59, and KONZEPT.md lines 35 to 44.

**Suggestion of the second opinion:** Only correct the sentence in KONZEPT.md. Do not take the second option (counting each file once): the overview says "x von y Folgen", and open, upcoming and on target must add up to the monitored episodes, which flow.test.ts also checks.

</details>

## Plan

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Older Sonarr and Radarr versions: items with a file vanish from the result without any message | medium | confirmed |
| 2 | Movies whose release is still ahead are shown as missing and as 'frisch erschienen' | medium | confirmed as **low** |
| 3 | Files far below the profile count as 'Am Ziel' when the profile has upgrades switched off | medium | confirmed as **low** |
| 4 | Specials are planned as one search, but Sonarr runs one search per episode for them | medium | confirmed |
| 5 | 'Alles am Ziel' also counts items that are not released yet | low | confirmed |
| 6 | The hints page says 'Keine Auffälligkeiten.' for apps that were never read | low | confirmed |
| 7 | When a check ends between two pages, 'Weitere anzeigen' repeats rows and skips others | low | confirmed |
| 8 | After one reason runs out, the shares of the remaining ones are off for up to 11 searches | low | **rejected** |
| 9 | A season row says 'nie gesucht' when only one of its episodes was never searched | low | confirmed |
| 10 | Double episodes count once for the season limit, but the texts promise episodes | low | confirmed |
| 11 | An app that is in the form and in the configuration is listed and planned twice | low | confirmed |
| 12 | A season with more than 2000 open episodes shows two different numbers in one row | low | **rejected** |

<details>
<summary><b>1.</b> Older Sonarr and Radarr versions: items with a file vanish from the result without any message</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/library.ts:209

**What happens:** Sonarr up to 4.0.9 (the stable release until 26 October 2024) ignores includeEpisodeFile and answers hasFile: true without episodeFile. Line 209 then drops every episode that has a file. Radarr up to 5.2.6 accepts only one movieId, so a batch of fifty returns one file, and line 177 drops the other movies. The check still ends as 'done', without an error or a hint. Expected: a clear error, or a note that items could not be read. Related: Sonarr up to 4.0.9 and Radarr up to 5.9.1 do not send lastSearchTime. Every title then reads 'nie gesucht', and only the release date decides the order.

**Evidence:** confirmed\_by\_experiment

Ran &lt;workspace&gt;/runde2-plan/scratch/old-versions.test.ts: the whole program against fakes that answer like these versions. Radarr (truth: 500 monitored, 100 violate) gave monitored 108, violates 2, missing 100. Sonarr (truth: 130 monitored, 90 violate) gave monitored 40, violates 0, missing 40. Both: state done, error null, hints \[\]. How the versions answer comes from their public source: Sonarr v4.0.9.2244 against v4.0.10.2544, Radarr v5.2.6.8376 against v5.3.6.8612, and v5.9.1.9070 against v5.10.4.9218 for the last search. I did not run a real old version. That Radarr uses the first of several movieId values is from reading only.

**Suggestion:** Compare status.version in identify() with a minimum (Sonarr 4.0.10, Radarr 5.10.4), refuse older versions with an error code of their own, and name the minimum in README.md. Or count the dropped items and let the check fail when there are more than a few.

**Second opinion (confirmed):** Confirmed. In the public source, Sonarr 4.0.9 has no includeEpisodeFile parameter and sends hasFile without episodeFile. Radarr 5.2.6 takes a single movieId, and ASP.NET fills it with the first of several values. Lines 177 and 209 then drop these items, the check ends as 'done', and no hint appears. With my own fakes, 240 monitored movies became 44 and 60 violations became 2. The missing last search is also confirmed: with a fake Radarr 5.9.1, none of the first 50 rows has one. README.md names no minimum version. Medium fits because the whole result is wrong without any sign, but only for versions that were replaced in February 2024 (Radarr) and October 2024 (Sonarr). Sonarr 3 fails with an error, because its profiles have no minimum score. \[Sentence about the library of the owner removed.\]

**How it was checked:** Read the endpoints and resources of Sonarr v4.0.9.2244 and v4.0.10.2544 and of Radarr v5.2.6, v5.3.6, v5.9.1 and v5.10.4, their release dates, and the ASP.NET SimpleTypeModelBinder in the public source. Wrote my own fakes for five versions: &lt;workspace&gt;/runde2-plan/scratch/refute/old.test.ts. Tried two places for the version check in a separate copy (scratch/refute/fix). No real old version was run.

**Suggestion of the second opinion:** Do not put the check into identify(). The connection form uses that function too and turns every error into 'no\_contact'. Tried: someone with Sonarr 4.0.9 only gets 'Keine Verbindung', and nothing is saved. Put it into loadLibrary() right after identify(): if (Bun.semver.order(version.split('.').slice(0, 3).join('.'), OLDEST\[target.kind\]) &lt; 0) throw new ArrError('too\_old'), with Radarr 5.10.4 and Sonarr 4.0.10. Add 'too\_old' to SCAN\_ERRORS, a text error\_too\_old, and the minimum versions to README.md. Tried: the connection is saved, its scan state carries 'too\_old', and the existing tests pass. Counting dropped items is not enough, because it does not notice the missing last search.

</details>

<details>
<summary><b>2.</b> Movies whose release is still ahead are shown as missing and as 'frisch erschienen'</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/library.ts:187

**What happens:** A movie with minimum availability 'Announced' or 'In Cinemas' has isAvailable: true in Radarr although its digital release is two months away. Retrievarr counts it under 'Fehlt' and as fresh. The overview says '1 Film ist frisch erschienen und bleibt vorerst Radarr überlassen', and the list shows '23.02.2027 frisch erschienen'. With 0 days for new releases the text stays the same, so no setting helps. KONZEPT.md section 3 defines 'Fehlt' as monitored, released and without a file, so the movie belongs under 'Erscheint noch'.

**Evidence:** confirmed\_by\_experiment

Case A in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts, with freshDays 14 and with 0: missing 1, upcoming 0, fresh 1, searches 0, released 2027-02-23, fresh true. &lt;workspace&gt;/runde2-plan/scratch/page.test.ts runs the real page code and printed the quoted texts. Radarr's public source confirms that 'Announced' is always available.

**Suggestion:** In movies(): available: movie.isAvailable &amp;&amp; (released === null \|\| released &lt;= now), with now passed in as it is for episodes. Tried in my copy: the movie becomes 'upcoming', and the plan, library and flow tests still pass.

**Second opinion (confirmed as low):** Confirmed, also for a common case: a movie in cinemas for 20 days, minimum availability 'In Cinemas', disc in 45 days. A library with one really missing movie shows 'Fehlt 5' and '4 Filme sind frisch erschienen', with dates in 2027. That contradicts 'überwacht, erschienen, keine Datei' in KONZEPT.md section 3. Low instead of medium, because only a number and a text are wrong. No search is ever planned for these movies, whatever the setting for new releases. It also needs 'Announced' or 'In Cinemas', while Radarr's add dialog defaults to 'Released'. \[Sentence about the library of the owner removed.\]

**How it was checked:** Ran the real page code with my own library: &lt;workspace&gt;/runde2-plan/scratch/refute/a.test.ts. Read Movie.IsAvailable() and the add dialog default in Radarr's public source. Counted the existing local movie dump, counts only. Applied the proposed fix in a separate copy: the card then says 'Fehlt 1' and 'Erscheint noch 4', and the 52 existing plan, library, flow and arr tests pass.

</details>

<details>
<summary><b>3.</b> Files far below the profile count as 'Am Ziel' when the profile has upgrades switched off</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/handlers.ts:57

**What happens:** Five movies have a score of -30000 (minimum 7000) and a quality below the cutoff, in a profile without upgrades. The overview says 'Alles am Ziel: 5 Filme' and 'Am Ziel 5, 100 %'. Planning no search is right, but the target is not reached. Expected: a line of its own, for example 'Upgrades abgeschaltet'.

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/page.test.ts printed for this app: 'Alles am Ziel: 5 Filme', 'Am Ziel', '5', '100 %', 'Es wäre keine Suche geplant.' Case C in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: settled 5, while the hints report upgrades\_off for the same 5 files.

**Suggestion:** Count items with a file, without upgrades in the profile, and below the cutoff or the target score as a separate total. Take them out of settled and give them their own line on the overview.

**Second opinion (confirmed as low):** Confirmed: with upgrades off, seven files, four of them with score -30000, read 'Alles am Ziel: 7 Filme' and '100 %'. Not searching them is a written decision (KONZEPT.md section 3), but 'Am Ziel' is the wrong label. Low instead of medium: the plan is right, the overview links to the hints, and the hint there names the profile and the number of files. \[Sentence about the library of the owner removed.\]

**How it was checked:** Ran the real page code (&lt;workspace&gt;/runde2-plan/scratch/refute/a.test.ts, app 'B Upgrades aus'). Read QualityCutoffNotMet in the public source of Radarr and Sonarr. Counted profiles and files in the local dumps, counts only. Tried the variant described under better\_fix in a separate copy.

**Suggestion of the second opinion:** The condition 'below the cutoff' does not work here. With upgrades off, Radarr and Sonarr compare with the lowest allowed quality instead of the cutoff. A 720p file with a 1080p cutoff therefore arrives with qualityCutoffNotMet: false and would stay under 'Am Ziel'. Simpler: one line 'Upgrades abgeschaltet' for every item with a file in such a profile, without judging it, linked to the hints. In handlers.ts: locked = entries.filter((entry) =&gt; entry.file &amp;&amp; !entry.profile.upgrades).length, subtracted from settled. Tried, it works. The test 'the overview adds up' then has to include the new number, which is also true for the original proposal.

</details>

<details>
<summary><b>4.</b> Specials are planned as one search, but Sonarr runs one search per episode for them</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/plan.ts:54

**What happens:** Season 0 with 30 missing specials becomes one row: 'Specials, eine Suche für 30 Folgen'. For season 0 Sonarr does not run a season search. It runs one special search with a query per episode title, then a single search for each episode. The plan counts 1 where Sonarr runs about 31. Number of searches and days are too low, and in 0.2 the limits per hour and per day would not hold. A similar case is anime: while a season has not fully aired, Sonarr also searches each episode, and Retrievarr does not read the series type.

**Evidence:** plausible\_from\_reading

The plan side is confirmed: &lt;workspace&gt;/runde2-plan/scratch/page.test.ts printed 'Extras Specials, eine Suche für 30 Folgen'. The Sonarr side is read from its public source (develop branch, ReleaseSearchService.cs), not run: SeasonSearch hands season 0 to SearchSpecial, which loops over all episodes and starts a single search for each.

**Suggestion:** Never group season 0: if (entries\[0\]?.season !== 0 &amp;&amp; units.length &gt;= seasonFrom). Tried in my copy, the existing tests still pass.

**Second opinion (confirmed):** Confirmed on both sides. The plan shows one search for all specials of a series. According to Sonarr's source, a season search for season 0 runs one special search with a query per episode title, then one search for every monitored special, even for those that already have a file. Example with 20 series: the plan counts 40 searches in one day, while Sonarr would run 340, up to 50 within an hour at the setting '5 per hour'. Medium fits because the plan itself is wrong and the limits of 0.2 will rely on this count. In 0.1 nothing is searched, so there is no harm yet, but it has to be fixed before 0.2. It only affects people who monitor specials: \[Sentence about the library of the owner removed.\] The remark about anime is also right.

**How it was checked:** Read SeasonSearchService.cs and ReleaseSearchService.cs (SeasonSearch, SearchSpecial, SearchAnimeSeason, Dispatch) on Sonarr's develop branch; Sonarr itself was not run. Compared the plan with a small port of that logic: &lt;workspace&gt;/runde2-plan/scratch/refute/specials.ts. With the proposed fix the plan counts 260 searches over 6 days, at most 10 runs per hour, and normal seasons stay grouped. The existing plan, library, flow and arr tests pass.

</details>

<details>
<summary><b>5.</b> 'Alles am Ziel' also counts items that are not released yet</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/web/public/app.js:237

**What happens:** Eight monitored episodes, all airing in the coming weeks. The card says 'Alles am Ziel: 8 Folgen', and right below 'Erscheint noch 8, 100 %'. The two lines contradict each other, because the headline uses all monitored items.

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/page.test.ts printed for the app 'C bald': 'Alles am Ziel: 8 Folgen', 'Erscheint noch', '8', '100 %'. The totals were settled 0, upcoming 8.

**Suggestion:** Pass settled instead of monitored to allDone, and show a neutral text such as 'Nichts offen' when settled is 0.

**Second opinion (confirmed):** Confirmed, also in the normal case and not only when everything is still ahead: with 112 finished and 8 upcoming episodes the card says 'Alles am Ziel: 120 Folgen', and right below 'Erscheint noch 8' and 'Am Ziel 112'. This can happen in any library with nothing open and something upcoming. Only the number in the headline is wrong.

**How it was checked:** Ran the real page code (&lt;workspace&gt;/runde2-plan/scratch/refute/a.test.ts, app 'C normal'). Applied the proposed fix in a separate copy: 'Alles am Ziel: 112 Folgen', and 'Nichts offen' when nothing is settled.

</details>

<details>
<summary><b>6.</b> The hints page says 'Keine Auffälligkeiten.' for apps that were never read</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/web/public/app.js:395

**What happens:** Results are kept in memory only. After a start, until the first check has ended, or when that check fails (wrong key, app offline), the hints page says 'Keine Auffälligkeiten.' for the app. Nothing has been checked at that point. 'Als Nächstes' and 'Offen' correctly say 'Noch kein Ergebnis' in the same case.

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/page.test.ts, after a restart with every app offline: 'Keine Auffälligkeiten.' for all five apps, two of which have a profile without upgrades. Case Q in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: state failed, error key\_rejected, totals null, hints \[\].

**Suggestion:** Load overview instead of connections.list on this page and show t('noResultYet') when totals is null.

**Second opinion (confirmed):** Confirmed. An app with three real hints shows 'Keine Auffälligkeiten.' after a restart, both while the first check is running and after it has failed. That is a false all-clear. At the same moment 'Offen' correctly says 'Noch kein Ergebnis'. Low, because the overview reports the failed check and the page is right again after the next successful one.

**How it was checked:** Ran the real page code before the restart, during the first check and after a failed check: &lt;workspace&gt;/runde2-plan/scratch/refute/b.test.ts. Applied the proposed fix in a separate copy: the page then says 'Noch kein Ergebnis' in both cases, and an app that was read still says 'Keine Auffälligkeiten.'

</details>

<details>
<summary><b>7.</b> When a check ends between two pages, 'Weitere anzeigen' repeats rows and skips others</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/web/public/app.js:141

**What happens:** 120 missing movies, page 1 of 'Als Nächstes' is open. Radarr has searched the first ten itself, and a check ends (every six hours, or started by hand). 'Weitere anzeigen' now adds pages 2 and 3 of the new order to page 1 of the old one. Ten movies appear twice and ten never appear, without any notice. 'Offen' is built the same way (from reading only).

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/more.test.ts presses the real button in the real page code and printed: '120 Suchen wären geplant ... rows 120 \| different 110 \| shown twice 10 \| never shown 10 Film 050 ... Film 059'.

**Suggestion:** Send checkedAt with every page of plan and findings. If it differs from the first page, load the list again from page 1.

**Second opinion (confirmed):** Confirmed, and now also shown for 'Offen'. In an everyday order of steps the effect is smaller than described: press 'Jetzt prüfen', open the list at once, press 'Weitere anzeigen' after the check has ended. With four movies loaded in the meantime, one movie never appears in the plan and the headline still says 180 instead of 176. In 'Offen', three loaded movies on page 1 lead to three missing rows. Ten repeated and ten missing rows need ten changes on the first page. Nothing is searched from this list, and opening the page again corrects it.

**How it was checked:** Pressed the real button in the real page code while a check ended, for the plan and for 'Offen', plus a control run without a check in between that showed every row: &lt;workspace&gt;/runde2-plan/scratch/refute/paging.test.ts. Also repeated the reviewer's test. The proposed fix was not tried.

</details>

<details>
<summary><b>8.</b> After one reason runs out, the shares of the remaining ones are off for up to 11 searches</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/plan.ts:107

**What happens:** Weights 10, 10, 1, 1 with 15, 15, 40 and 40 searches. When the first two reasons are used up, 'Auflösung' and 'Score' have equal weights and should alternate. Instead the list has 11 'Score' searches in a row first, because the credits still come from the larger total. With the default 4, 3, 2, 1 the effect is small: at worst 4 of one kind in a row where 2 to 1 is due.

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/shares.ts (v, m, q, s = the four reasons) printed for 15,15,40,40: 'vmvmvmqvmvmsvmvmvmvmvmvmvmvmqvmvmsssssssssssqsqsqs...'. In 12000 random cases the worst was weights 1,1,10,7: 'violates in searches 104..113: 0 of 10, share 1/2'.

**Suggestion:** Set all credits to 0 when the number of open reasons changes. Tried in my copy: the longest run falls from 11 to 1, the largest deviation from 5.0 to 1.3 searches, and the existing tests still pass.

**Second opinion (rejected):** The calculation reproduces, but the effect does not matter and breaks no written promise. Compared with credits that start again, with the default shares no search moved by more than 4 places in 6000 random cases. That is 0.08 days at 50 searches a day, and the average is 0.36 places. With arbitrary weights it was at most 25 places, half a day, in 12000 cases, with an average of 0.45. With the Radarr numbers from KONZEPT.md it is 2 places. Every search is still planned exactly once. The promise that many missing titles never push out the upgrades holds: with the default shares there were at most 5 missing ones in a row while an upgrade was waiting. The proposed reset is correct and passes the plan tests, but it is not needed.

**How it was checked:** Measured the shift of every single search between the current code and a version with the reset: &lt;workspace&gt;/runde2-plan/scratch/refute/shares.ts. Ran the existing plan tests with the reset in a separate copy.

</details>

<details>
<summary><b>9.</b> A season row says 'nie gesucht' when only one of its episodes was never searched</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/plan.ts:75

**What happens:** A season has 20 missing episodes: 19 were searched yesterday, one never. The row says 'nie gesucht' and stands ahead of a season that was last searched 900 days ago. The place follows the rule 'never searched first', but the text is wrong for 19 of 20 episodes. In a running series this can return with each new episode.

**Evidence:** confirmed\_by\_experiment

Case D in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: \[\[1,'Laufende Serie','season',20,'nie gesucht'\],\[2,'Seit Jahren offen','season',20,'vor 900 Tagen'\]\]. The rendered page shows the same text for such a season.

**Suggestion:** Send the number of never searched episodes with a season search and write for example '1 von 20 nie gesucht'. Decide whether a single episode should be enough for the first place.

**Second opinion (confirmed):** Confirmed: a season with six episodes searched six days ago and one never searched reads 'nie gesucht' and stands ahead of a season last searched 700 days ago. The place follows the written rule 'Zuerst, was noch nie gesucht wurde', so only the text is wrong, here for six of seven episodes. Sonarr stores the last search per episode, so every newly aired episode that stays missing brings the text back.

**How it was checked:** Ran the real page code (&lt;workspace&gt;/runde2-plan/scratch/refute/b.test.ts, series 'Laufend' and 'Lange her'). Read in Sonarr's public source (Dispatch) that the last search is stored for each episode. Tried the smaller text change in a separate copy.

**Suggestion of the second opinion:** A text is enough, no new field is needed. In planRow() (app.js line 293), write 'mindestens eine Folge nie gesucht' instead of 'nie gesucht' when scope is 'season'. That is also true when none of the episodes was ever searched. Tried, it works. The order can stay as it is, because it follows KONZEPT.md.

</details>

<details>
<summary><b>10.</b> Double episodes count once for the season limit, but the texts promise episodes</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/web/public/words.js:237

**What happens:** A season has 6 open episodes in 3 double files, and the limit is 4. The plan lists 3 single searches. The setting is called 'Ganze Staffel suchen ab (Folgen)' and says that one search is enough once this many episodes are open. KONZEPT.md section 4 says the same. The test at plan.test.ts line 159 shows that counting files is intended, so the texts need the change.

**Evidence:** confirmed\_by\_experiment

Case P in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: open violates 6, seasonFrom 4, plan \[\['episode',\[1,2\]\],\['episode',\[3,4\]\],\['episode',\[5,6\]\]\].

**Suggestion:** Add to the hint and to KONZEPT.md: 'Eine Datei mit mehreren Folgen zählt einmal.'

**Second opinion (confirmed):** Confirmed. Counting files is intended, as the comment and the test show. But the setting, its hint and KONZEPT.md section 4 all speak of episodes: six open episodes in three files give three searches at a limit of four. So a written promise does not match the code. It is not rare here: \[Sentence about the library of the owner removed.\] The proposed sentence in the hint and in KONZEPT.md is enough, the code can stay.

**How it was checked:** Ran two cases through the real page code: five open episodes in four files are grouped, six in three files are not (&lt;workspace&gt;/runde2-plan/scratch/refute/b.test.ts). Compared the texts in words.js lines 236 and 237 and in KONZEPT.md. \[Sentence about the library of the owner removed.\]

</details>

<details>
<summary><b>11.</b> An app that is in the form and in the configuration is listed and planned twice</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/worker/connections.ts:38

**What happens:** Someone connects Radarr on the page and later sets RADARR\_URL with a key file for the same address. After the restart both connections stand side by side with the same items, each with its own plan of 50 searches a day. Adding a duplicate by hand is refused with already\_connected, but the start does not check this. From 0.2 on, the limit per app would count twice for one app.

**Evidence:** confirmed\_by\_experiment

Case K in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: one connection from 'config' and one from 'form', both with the same address, both monitored 30, searches 30, perDay 50.

**Suggestion:** In list(), leave out stored connections whose kind and address equal a fixed one, and write a line to the log.

**Second opinion (confirmed):** Confirmed in this copy: both connections are listed, and each gets its own plan of 50 searches a day. In 0.1 this only means that the app is read twice, and the connection from the form can be deleted on the page. In the live project next to this copy (&lt;workspace&gt;/rtv) it can no longer happen, because the route through RADARR\_URL and a key file has been removed there.

**How it was checked:** Repeated case K, then applied the proposed filter in a separate copy and looked into the database: &lt;workspace&gt;/runde2-plan/scratch/refute/fix/probe11.test.ts. Searched the source and documents of the live project for the variables, read only: no matches.

**Suggestion of the second opinion:** Do not filter in list(). Tried: the connection from the form disappears from the page, but its encrypted key stays in the database, and nobody can see or delete it on the page any more. An address written as localhost instead of 127.0.0.1 is still listed twice. Better is to remove the configuration route completely, as the live project already has. That also fits the user's wish that a stored key is encrypted, because a key file is plain text. Then nothing is left to do for this finding.

</details>

<details>
<summary><b>12.</b> A season with more than 2000 open episodes shows two different numbers in one row</summary>

**Place:** &lt;workspace&gt;/runde2-plan/src/shared/protocol.ts:178

**What happens:** A daily show has 2600 missing episodes in one season. The row says 'eine Suche für 2.000 Folgen' and next to it '2.600 fehlen', because the list of episodes is cut at 2000 and the counts are not.

**Evidence:** confirmed\_by\_experiment

&lt;workspace&gt;/runde2-plan/scratch/page.test.ts printed 'Taeglich Staffel 1, eine Suche für 2.000 Folgen Fehlt 2.600 fehlen'. Case B in &lt;workspace&gt;/runde2-plan/scratch/e2e.test.ts: 2000 episodes, counts.missing 2600.

**Suggestion:** For whole seasons, use the sum of counts instead of episodes.length at app.js line 286.

**Second opinion (rejected):** The two numbers do appear with an invented season of 2600 missing episodes, but such a season does not occur in practice. I looked up more than 20 long-running series in the public catalogue that Sonarr uses. The largest season has 408 episodes, although some of these series have over 11000 in total. \[Sentence about the library of the owner removed.\] Cutting long lists that are only displayed is also intended, see first() in schema.ts. Using the sum of counts would be harmless, but it solves nothing that happens.

**How it was checked:** Repeated case B and the page test. Read the largest season of long-running soaps, news and quiz shows from Sonarr's public catalogue, sending only series names: &lt;workspace&gt;/runde2-plan/scratch/refute/seasons.ts. A few searches returned another series of the same name; I did not count those. Read the largest season from the local Sonarr dump, counts only.

</details>

## Page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The connection form recommends a key file as "safer" without saying that the key then lies there in plain text | medium | confirmed |
| 2 | Connecting the first app seems to do nothing when the address already ends in #/overview | medium | confirmed |
| 3 | The hints page says "Keine Auffälligkeiten" for an app that was never checked | medium | confirmed |
| 4 | "Als Nächstes" and "Offen" stay on "Noch kein Ergebnis" after the check is done, and clicking the menu entry again does nothing | medium | confirmed |
| 5 | "Gespeichert." stays visible after later changes, so "Voreinstellung einsetzen" looks saved but is not | medium | confirmed as **low** |
| 6 | "Alles am Ziel" is shown when it is not true: unreleased titles, nothing monitored, or upgrades switched off | medium | confirmed as **low** |
| 7 | "Auflösung zu niedrig" is wrong for files that already have the right resolution | medium | confirmed |
| 8 | While a check runs, keyboard focus is thrown back to the heading every 1.5 seconds | medium | confirmed as **low** |
| 9 | "Abbrechen" does not cancel: the connection is saved anyway and the page jumps | medium | confirmed as **low** |
| 10 | Every typed search makes a screen reader read out the whole table | medium | confirmed as **low** |
| 11 | A late answer from the page just left resets the form on the new page | low | confirmed |
| 12 | A late answer of "Offen" rewrites the address of another page, which then switches by itself | low | confirmed |
| 13 | After a check in the meantime, "Weitere anzeigen" silently skips entries | low | confirmed |
| 14 | Movies that are not out yet are labelled "frisch erschienen" with a date in the future | low | confirmed |
| 15 | A whole season is called "nie gesucht" as soon as one of its episodes was never searched | low | confirmed |
| 16 | "Geprüft gerade eben" stays on the screen for hours | low | confirmed |
| 17 | "gestern", "letzten Monat" and "letztes Jahr" are often wrong by one | low | confirmed |
| 18 | Singular forms are missing: "noch 1 Minuten", "1 minutes", "1 file … them" | low | confirmed |
| 19 | German grammar: "der Stand von 25.12.2026" | low | confirmed |
| 20 | Behind a reverse proxy, a stopped Retrievarr is reported as an internal error with a reference to the log | low | confirmed |
| 21 | Tapping the menu entry of the open page does nothing, and on a phone the menu stays open | low | confirmed |
| 22 | On low screens the last menu entries, including "Abmelden", are cut off and cannot be scrolled to | low | confirmed |
| 23 | Opening the page by the server's name shows a line of code instead of a page | low | confirmed |
| 24 | A password that is too long is refused as too short | low | confirmed |

<details>
<summary><b>1.</b> The connection form recommends a key file as "safer" without saying that the key then lies there in plain text</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/words.js:221

**What happens:** Open the page from another device without HTTPS (the usual home setup) and click "Verbindung hinzufügen". The note says: "Sicherer ist HTTPS oder ein Key als Datei auf dem Server." / "HTTPS or a key file on the server is safer." A user who follows this ends up with the only method that leaves the API key unencrypted on disk. README.md calls entering the key on the page "empfohlen" (stored encrypted) and marks the key file as "Klartext". The page should not steer people to plain-text storage without saying so, especially as the user explicitly wants stored keys to be encrypted.

**Evidence:** confirmed\_by\_experiment

Ran &lt;workspace&gt;/runde2-page/scratch/s12-key-advice.ts with the page believing it is at 192.168.1.10. The dialog printed: "Er wird verschlüsselt gespeichert und nie wieder angezeigt." followed by "Diese Seite ist nicht verschlüsselt. Wer im selben Netzwerk ist, könnte den API-Key mitlesen. Sicherer ist HTTPS oder ein Key als Datei auf dem Server." README.md line 32: "Key-Datei \| in der Datei, die du selbst anlegst \| **Klartext**". SICHERHEITSKONZEPT.md line 81 says the same.

**Suggestion:** Change the text, for example: "Sicherer ist HTTPS. Ein Key als Datei auf dem Server geht auch, steht dort aber im Klartext." / "HTTPS is safer. A key file on the server works too, but holds the key in plain text."

**Second opinion (confirmed):** The advice is right about how the key travels, but it does not say that a key file is the only method that leaves the key unencrypted on disk. That is exactly what the user does not want, and the README recommends the opposite (entering the key on the page). Keys entered in the form are stored correctly: I found the key in no data file and not in the log. The effect is softened by the README, which is needed to set up a key file and calls it plain text twice. Medium is fair because this touches the user's one explicit wish.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/m-key.ts in German and English (real app.js in my own browser stand-in, real server code). The advice appears when the page is opened as 192.168.1.10, not as 127.0.0.1, and never mentions plain text. After connecting through the form I searched every file in the data folder and the log for the key, also as base64, hex and reversed: not found. Compared with README.md lines 31, 32 and 54 and SICHERHEITSKONZEPT.md line 81.

</details>

<details>
<summary><b>2.</b> Connecting the first app seems to do nothing when the address already ends in #/overview</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:518

**What happens:** New user, no connection yet. Click "Übersicht" in the menu once (or look at another page and come back), then "Verbindung hinzufügen" on the welcome card, fill in the form, "Verbinden". The window closes, but the page still says "Verbinde Radarr oder Sonarr", without any message. A second attempt is refused with "Diese App ist schon verbunden." Expected: the overview shows the new app and its running check. Cause: location.hash is set to the value it already has, which triggers no hashchange.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s1-first-connection.ts (real app.js in Bun with a small DOM stub, real web and worker code, fake Radarr). With hash #/overview the welcome card was unchanged 0.7 s and 4.7 s after "Verbinden", while the server listed \["Radarr"\], and the second attempt printed "Diese App ist schon verbunden." With an empty hash or from #/plan the overview appeared correctly. The stub follows the HTML standard: setting the same hash fires no event.

**Suggestion:** Line 517: if (before \|\| \['#/connections', '#/overview'\].includes(location.hash)) await show({ stay: true });

**Second opinion (confirmed):** Setting location.hash to the value it already has fires no hashchange (HTML standard), so the welcome card stays although the app is connected and checked. It happens after clicking 'Übersicht' in the menu or after visiting another page and coming back. It does not happen on the very first visit with an empty address, from 'Verbindungen' or from 'Als Nächstes'. A second try is refused with 'Diese App ist schon verbunden.', which confuses a new user even more. Nothing is lost, and reloading helps.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/a-first.ts for five ways to reach the button (real app.js in my own browser stand-in, real server, fake Radarr). Two of the five stayed on the welcome card after 0.6 s and 5.6 s while the server already listed Radarr as checked. With the proposed line in a copy of the page, the running check showed after 0.6 s and the result after 5.6 s.

</details>

<details>
<summary><b>3.</b> The hints page says "Keine Auffälligkeiten" for an app that was never checked</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:395

**What happens:** Open "Hinweise" while the first check is still running, or when an app has never been reachable since the program started. Its card says "Keine Auffälligkeiten." / "Nothing unusual.", although nothing has been looked at. Expected: say that there is no result yet.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s3-long-check.ts with a "Radarr 4K" at an unreachable address and a Sonarr whose first check was still running. The hints page printed "Radarr 4K / Keine Auffälligkeiten. / Sonarr / Keine Auffälligkeiten." The code only tests own.length &gt; 0 and uses connections.list, which carries no check state.

**Suggestion:** Use run('overview') instead of run('connections.list') and show t('noResultYet') when the app's totals are null.

**Second opinion (confirmed):** The page gives an all-clear although nothing was looked at. During a first check this is brief. It lasts longer after a server restart: results are kept in memory only, and if Retrievarr starts before Radarr, the first check fails and the next automatic one comes six hours later. In that state my test showed 'Keine Auffälligkeiten.', and after 'Jetzt prüfen' three hints appeared. The overview does show the failed check, which limits the damage, but a false all-clear on the page meant for problems justifies medium.

**How it was checked:** Ran d-first-check.ts, d-off.ts and d2-reboot.ts in &lt;workspace&gt;/runde2-page/scratch/v: hints page during the first check, for an app that was never reachable, and with Radarr starting later than Retrievarr. Read src/worker/scanner.ts (results in memory, check every six hours, no retry). Tested the proposed fix in a copy of the page.

**Suggestion of the second opinion:** The proposed change is right but incomplete. With it alone, the page stays on 'Noch kein Ergebnis' after the check has finished (tested with r2-during.ts). Also call again(1500) in hints() while an app without a result is waiting or running, as proposed for 'Als Nächstes'.

</details>

<details>
<summary><b>4.</b> "Als Nächstes" and "Offen" stay on "Noch kein Ergebnis" after the check is done, and clicking the menu entry again does nothing</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:278

**What happens:** Connect an app or start the program, then open "Als Nächstes" during the first check: "Noch kein Ergebnis. Die erste Prüfung läuft oder ist fehlgeschlagen." The check finishes, but the page never changes. Clicking "Als Nächstes" again has no effect because the address is the same. The user concludes that the check failed. The text also leaves open which of the two is true, although the answer already contains scan.state and scan.error. Line 345 has the same problem on "Offen".

**Evidence:** confirmed\_by\_experiment

Ran scratch/s11-last.ts with one app. After the check was done and the menu entry was clicked again: still "Noch kein Ergebnis. Die erste Prüfung läuft oder ist fehlgeschlagen.", "requests caused by the click: 0". After a detour through "Übersicht" the plan appeared at once. scratch/s3-long-check.ts showed the same 4 s after the server reported "done".

**Suggestion:** In plan() and open(): without totals, call again(1500) while the state is waiting or running, and show the error\_… text when it is failed.

**Second opinion (confirmed):** Both pages keep the old text after the check has finished, and the text suggests a failure. One correction: clicking the menu entry again does nothing only on 'Als Nächstes'. On 'Offen' it works, because that page rewrites its address to #/open?app=…, so the click is a real change of address. Medium is fair because a new user can hit this in the first minutes and the obvious remedy fails on 'Als Nächstes'. Visiting another page or reloading helps.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/r2-during.ts for both pages (real app.js in my own browser stand-in). 3 s after the server reported 'done' both still showed 'Noch kein Ergebnis'. Second click: 'Als Nächstes' 0 requests and no change, 'Offen' 2 requests and 60 hits. With the proposed fix in a copy, both pages updated by themselves.

</details>

<details>
<summary><b>5.</b> "Gespeichert." stays visible after later changes, so "Voreinstellung einsetzen" looks saved but is not</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:585

**What happens:** Einstellungen: save something, "Gespeichert." appears. Then click "Voreinstellung einsetzen" (or change a field). The fields show the new values and "Gespeichert." is still next to the buttons. The user leaves, and the old values remain in force. Expected: the message disappears as soon as something changes.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s4-cancel-and-saved.ts. After "Speichern": message "Gespeichert.", server perDay 120. After "Voreinstellung einsetzen": field perDay = 50, message still "Gespeichert.", server still perDay 120. shared.js clears the message only when the form is sent again (line 242).

**Suggestion:** In form() in shared.js, clear the status on every input event of the form, and in the defaults handler as well. Better there: "Eingesetzt, noch nicht gespeichert."

**Second opinion (confirmed as low):** The message is cleared only when the form is sent again. It therefore stays after 'Voreinstellung einsetzen', after typing, and even when the browser refuses a value. Low instead of medium: it needs an earlier save during the same visit, and in version 0.1 the settings only shape a preview, no search is started. Once the program really searches, this would be medium.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/e-saved.ts (real app.js in my own browser stand-in). After saving and clicking 'Voreinstellung einsetzen': field 50, server still 120, message 'Gespeichert.'. The same after typing another value and after entering 500, which the browser refuses. With the proposed fix in a copy, the message disappeared or said that nothing is saved yet.

</details>

<details>
<summary><b>6.</b> "Alles am Ziel" is shown when it is not true: unreleased titles, nothing monitored, or upgrades switched off</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:237

**What happens:** (a) 3 movies are fine, 2 are not released: the headline says "Alles am Ziel: 5 Filme", the table right below says "Erscheint noch 2 (40 %)", "Am Ziel 3 (60 %)". (b) 40 movies, none monitored: "Alles am Ziel: 0 Filme", and nothing on the overview says that only monitored titles count. (c) Upgrades are off in the profile and all files have score -25,000 with 7,000 required: "Alles am Ziel: 5 Filme", "Am Ziel 5 (100 %)". Only the hints page tells the truth there.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s6-labels.ts, which printed exactly these three cards. The headline uses monitored whenever no reason counts, and items with upgrades off are counted as settled (src/worker/handlers.ts line 57).

**Suggestion:** For open === 0 use the settled count and name the rest, e.g. "Nichts offen: 3 von 5 Filmen am Ziel, 2 erscheinen noch". For 0 say "Nichts überwacht". Give files with upgrades off their own line or call the group "Am Ziel oder Upgrades abgeschaltet".

**Second opinion (confirmed as low):** All three cards appear as described. Low instead of medium: the headline shows only when nothing is open, and in case (a) the table below it gives the right numbers. In case (c) it is a documented decision not to search when upgrades are off, and the overview links to the hint that says so. What remains is wrong wording, not a wrong result.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/f-labels.ts, which printed all three cards (real app.js in my own browser stand-in, fake Radarr). Read app.js line 237, src/worker/handlers.ts lines 42 to 64, src/worker/library.ts lines 113 to 120, the paragraph in KONZEPT.md on switched-off upgrades, and test/library.test.ts lines 38 to 41.

**Suggestion of the second opinion:** Changing two texts is enough, without new counts or an extra line. Headline: 'Nichts offen: 5 Filme überwacht' / 'Nothing open: 5 movies monitored', which is also right for 0. Group: 'Nichts zu tun' / 'Nothing to do' instead of 'Am Ziel'.

</details>

<details>
<summary><b>7.</b> "Auflösung zu niedrig" is wrong for files that already have the right resolution</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/words.js:80

**What happens:** Radarr with a profile whose cutoff is Bluray-1080p, as in Radarr's own default profile "HD-1080p". Every WEB 1080p movie is listed as "Auflösung zu niedrig" / "Resolution too low", with "WEBDL-1080p, Ziel ist Bluray-1080p" next to it. The resolution is the same, only the source differs. The user looks for a resolution problem that does not exist. This affects the overview, the plan, the open list, the filter and the shares in the settings.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s6-labels.ts with cutoff Bluray-1080p and a WEBDL-1080p file below the cutoff. The plan printed "Aus dem Netz (2020) \| Auflösung zu niedrig WEBDL-1080p, Ziel ist Bluray-1080p". Radarr's public source (QualityProfileService.cs) sets the cutoff of the default profile HD-1080p to Bluray1080p. The class comes from qualityCutoffNotMet, which is about quality, not resolution.

**Suggestion:** Lines 80 and 143: "Qualität zu niedrig" / "Quality too low" and "mit zu niedriger Qualität" / "with too low quality".

**Second opinion (confirmed):** The class means 'below the quality cutoff', and that also covers the source, not only the resolution. A WEBDL-1080p file with the target Bluray-1080p is called 'Auflösung zu niedrig'. The plan shows the target next to it, but the 'Offen' list does not. One correction: with Radarr's untouched default profile nothing is listed, because upgrades are off there. The label appears once upgrades are allowed, for example with the common TRaSH profile 'HD Bluray + WEB'. Medium is fair because it is a main label on several pages. KONZEPT.md uses the same term but defines it as 'below the quality cutoff', so the term should be changed there too.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/f-labels.ts with a cutoff of Bluray-1080p: with upgrades on, WEBDL-1080p files were listed as 'Auflösung zu niedrig' (6 of 10 movies in my data), with upgrades off none. Read Radarr's public source for the default profile and the cutoff check, and the public TRaSH profile. No real Radarr was used.

</details>

<details>
<summary><b>8.</b> While a check runs, keyboard focus is thrown back to the heading every 1.5 seconds</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:76

**What happens:** Use "Übersicht" or "Verbindungen" with the keyboard while a check runs (allowed to take up to 30 minutes). Tab to "Plan ansehen" or "Bearbeiten": after at most 1.5 s the page is rebuilt and the focus is on the heading again, over and over. Links further down can hardly be reached, and a screen reader starts again at the heading each time. A mouse click that falls into the rebuild is lost too (this last point is reasoning, not tested).

**Evidence:** confirmed\_by\_experiment

Ran scratch/s3-long-check.ts with the focus on "Plan ansehen" and Sonarr still being checked. After 2.0 s, 3.5 s and 5.0 s the focus was on "&lt;h1&gt; Übersicht"; the page moved it four times in 6 s. The stub follows the standard: a removed element loses the focus. Not tried in a real browser or with a real screen reader.

**Suggestion:** On a stay refresh, remember the position of the focused element among the focusable elements in main and focus the same one afterwards; use the heading only if it no longer exists.

**Second opinion (confirmed as low):** The effect is real and contradicts the comment on show(), which promises not to move the focus. Low instead of medium: it affects only keyboard and screen reader users, only on 'Übersicht' and 'Verbindungen', and only while a check runs, which usually takes seconds to about a minute. The side menu is not affected, and nothing moves once the check is over.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/c-focus.ts (real app.js in my own browser stand-in). With Tab every 0.7 s, 'Plan ansehen' was reached 0 times in 12 steps and the page moved the focus 5 times. A resting focus was moved 3 times in 4 s. Then ran the same script against copies with the proposed fix and with my variant. Not tried in a real browser or with a screen reader.

**Suggestion of the second opinion:** The proposed fix makes the links reachable, but the page is still rebuilt and the link focused again every 1.5 s (3 times in 4 s in my test), so clicks and text selection can still get lost. Better: on a stay refresh, compare the new parts with the shown ones (isEqualNode) and leave the page alone if nothing changed. Put the focus back to the same position only when something did change. Tested: no interruption while tabbing, and the focus stayed on the link when the result arrived.

</details>

<details>
<summary><b>9.</b> "Abbrechen" does not cancel: the connection is saved anyway and the page jumps</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:515

**What happens:** "Verbindung hinzufügen", "Verbinden". The app needs a few seconds to answer (server waking up, up to 10 s are allowed). The user presses "Abbrechen" or Escape and goes on to "Einstellungen". When the app answers, the connection and its API key are stored after all, and the user is moved to "Übersicht"; what was typed in the settings is gone. The same happens when editing: the change is saved although it was cancelled.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s4-cancel-and-saved.ts with a fake Radarr that answered late. After "Abbrechen": window closed, server lists only Sonarr. After the answer: server lists "Radarr (new)", page shown changed from "Einstellungen" to "Übersicht". Cancelling only closes the window; send() continues with close() and location.hash.

**Suggestion:** While the request runs, disable "Abbrechen" and stop Escape (preventDefault on the dialog's cancel event), so that the window stays until the answer is there, 10 s at most.

**Second opinion (confirmed as low):** Cancelling only closes the window. When the app answers, the connection is stored, the page jumps to 'Übersicht' and typed values are lost. A cancelled edit is saved as well. Low instead of medium: it needs correct data and an app that answers slowly enough to cancel in between. The result is visible, the key is stored encrypted, and the connection can be removed. With a wrong address nothing was stored and the page stayed.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/b-cancel.ts with a fake Radarr that answers late: 'Abbrechen', Escape, a cancelled edit, and an address that never answers. Ran b2-escape.ts against a copy with the proposed fix, and b-cancel.ts against a copy with my variant. Read the rules for repeated close requests in the HTML standard.

**Suggestion of the second opinion:** The proposed fix has a gap: a page cannot prevent a second Escape without another user action in between (HTML standard). In my test the second Escape closed the window, the connection was stored and the page jumped. In addition, set closedby="none" on the dialog while sending. When the answer arrives and the window is closed anyway, do not navigate, and remove a newly created connection again. I tested this last part: the connection was gone and the page stayed. An edit cannot be undone this way, because the page does not know the old key.

</details>

<details>
<summary><b>10.</b> Every typed search makes a screen reader read out the whole table</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:316

**What happens:** "Offen" with a screen reader: type one letter into "Titel suchen". The live region is the container around the complete result, so not only "126 Treffer" is announced but all 50 rows with five columns, again after every pause in typing. "Weitere anzeigen" adds 50 more rows to the same region. Expected: only the number of matches is announced.

**Evidence:** plausible\_from\_reading

Ran scratch/s10-live.ts with the demo library. After one letter, 51 table rows with 753 words were inserted into the aria-live="polite" element (about 4 minutes of speech), after "Show more" 101 rows. The default of aria-relevant is "additions text", so all added text counts. Not tried with a real screen reader.

**Suggestion:** Put aria-live only on the line with the number of matches, keep that element in place and change its text; leave the table outside of it.

**Second opinion (confirmed as low):** The live region encloses the whole result, and by default all added text counts as an announcement, so every pause in typing adds the full table. Low instead of medium: it affects only screen reader users, the speech can be interrupted, and the search itself works. How much is really read out depends on the screen reader, which neither of us tested.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/g-live.ts (real app.js in my own browser stand-in). Typing 'd' added 405 words to the region by my count (the reviewer counted 753), and 'Weitere anzeigen' added 50 more rows. With the proposed fix in a copy, each search added only the number of hits, for example '89 Treffer'. The default of aria-relevant is taken from the ARIA specification.

</details>

<details>
<summary><b>11.</b> A late answer from the page just left resets the form on the new page</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:81

**What happens:** A check is running and "Übersicht" or "Verbindungen" refreshes itself every 1.5 s. Click "Einstellungen" or "Konto" at the moment a refresh is on the way and start typing. The late answer starts a new timer that belongs to the page now open: 1.5 s later that page is rebuilt, the typed values are gone and the focus is on the heading. The user may then save the old values without noticing.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s2-late-answers.ts settings, with the overview answer delayed by 300 ms on purpose. 0.1 s after the click: perDay = 120, focus in the field. After 2.3 s: perDay = 50, focus on the heading. Without delay, the overview took 13 ms at rest and up to 116 ms during a check with 30,000 episodes on this PC (scratch/s8-speed.ts), so on a fast computer it is rare, on a small server or over a slow line more likely.

**Suggestion:** Take const mine = visit at the start of overview() and connections(), before the first await, and pass it to again().

**Second opinion (confirmed):** again() reads the visit counter only when the late answer arrives, so the new timer belongs to the page opened in the meantime and rebuilds it once. Low is right: it can only happen during a check and only if the click falls into the short time a refresh is on its way. With answers delayed by 60 ms I expect about 5 % of clicks, and it hit none of 8 random clicks.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/h-late.ts with answers delayed by 60 ms (real app.js in my own browser stand-in). With a click at the right moment, the typed value was back to 50 after about 1.6 s and the focus was on the heading, once per visit. With the proposed fix in a copy, the typed value and the focus stayed.

</details>

<details>
<summary><b>12.</b> A late answer of "Offen" rewrites the address of another page, which then switches by itself</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:338

**What happens:** Slow server: click "Offen" and, before it appears, "Übersicht". The overview is shown, but the address says #/open?app=…. The next refresh, "Jetzt prüfen" or reloading the page then opens "Offen", although the user never asked for it.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s2-late-answers.ts open, with the overview answer delayed by 300 ms on purpose. Output: "page shown: Übersicht \| address: #/open?app=config-radarr-1", and after "Jetzt prüfen": "page shown: Offen".

**Suggestion:** Remember visit at the start of open() and leave load() before history.replaceState if it has changed.

**Second opinion (confirmed):** The effect is as described: the page shows 'Übersicht', the address says #/open?app=…, and the next refresh opens 'Offen'. I found a second way that needs no slow server: type into 'Titel suchen' and click another menu entry within 250 ms, because the delayed search then starts on the new page. Both need quick clicks, and one more click repairs it, so low is right.

**How it was checked:** Ran h-open.ts and h2-typing.ts in &lt;workspace&gt;/runde2-page/scratch/v (real app.js in my own browser stand-in). It happened with answers 20, 60 and 200 ms slower and a second click within that time, and without any delay when leaving 100 or 200 ms after typing. It did not happen when the second click came later. With the proposed check at the start of load(), none of the cases occurred.

</details>

<details>
<summary><b>13.</b> After a check in the meantime, "Weitere anzeigen" silently skips entries</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:142

**What happens:** "Offen" shows the first 50 of 60. Radarr loads five of them, and a check runs (every six hours or by hand). Click "Weitere anzeigen": the second page is cut from the new, shorter list. Five entries that are still missing never appear, five finished ones stay visible, the text still says "60 Treffer" while 55 rows are shown, and the button is gone. If the list has grown, entries appear twice.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s7-paging.ts. Open: "60 Treffer", 55 rows shown, button gone, "still missing in Radarr but not in the list: Film 51 … Film 55". Plan: "55 Suchen wären geplant", 50 rows shown, Film 56 to 60 missing. The duplicate case follows from the same offset and was not run.

**Suggestion:** In pager(), remember the first total. If a later page reports another one, load the list again from page 1.

**Second opinion (confirmed):** The next page is cut from the new list, so entries are missing or shown twice and the number above no longer fits. Low is right: a check has to finish between opening the list and clicking the button, nothing is searched or changed because of it, and opening the page again repairs it.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/i-paging.ts. Five entries done in between: 5 open ones missing, the headline says 130 and 125 rows are shown. Three new ones: the 3 new ones missing and 3 others shown twice. As many done as new: 3 missing with an unchanged total. Then ran the same script against a copy with the proposed fix.

**Suggestion of the second opinion:** Comparing totals misses the case in which as many entries are done as new ones appear. With the proposed fix, 3 open entries were still missing and 3 finished ones still shown. Compare the time of the check instead: send checkedAt with every page, or read scan.checkedAt from the overview before loading more, and start again from page 1 if it has changed.

</details>

<details>
<summary><b>14.</b> Movies that are not out yet are labelled "frisch erschienen" with a date in the future</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:381

**What happens:** A movie is in cinemas, and its minimum availability in Radarr is "In Cinemas" or "Announced", so Radarr counts it as available. The digital release is in 60 days. "Offen" shows under "Erschienen": "23.02.2027 frisch erschienen" / "just came out". The overview says "1 Film ist frisch erschienen und bleibt vorerst Radarr überlassen." Both are wrong.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s6-labels.ts, app "1 Kino": "Im Kino (2020) \| Fehlt \| – \| vor 5 Tagen \| 23.02.2027 frisch erschienen". isFresh() in src/worker/plan.ts line 25 only tests released &gt; now - freshDays, which is also true for the future. The availability was set in the fake data; no real Radarr was used.

**Suggestion:** If released is in the future, show "noch nicht erschienen" / "not out yet" instead of "frisch erschienen", and word the sentence on the overview so that it covers both.

**Second opinion (confirmed):** isFresh() is also true for dates in the future, so the list says 'frisch erschienen' next to a future date, and the sentence on the overview says the same. Leaving these movies out of the plan is deliberate and covered by a test, so only the wording is wrong. It needs a movie that Radarr already counts as available before its release date.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/f-cinema.ts in German and English: '22.10.2027 frisch erschienen' and '3 Filme sind frisch erschienen…'. Read src/worker/plan.ts lines 25 to 27, test/plan.test.ts lines 115 to 123, and Radarr's public source for when a movie counts as available. No real Radarr was used.

**Suggestion of the second opinion:** Slightly smaller, without a case distinction: use a wording that fits both, for example 'noch zu neu' / 'still too new' in the list, and the same idea in the sentence on the overview.

</details>

<details>
<summary><b>15.</b> A whole season is called "nie gesucht" as soon as one of its episodes was never searched</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/worker/plan.ts:75

**What happens:** Ten episodes of a season are open; nine were searched yesterday, one new episode never. "Als Nächstes" shows "Staffel 2, eine Suche für 10 Folgen … nie gesucht" / "never searched", while Sonarr shows a last search for nine of them. The order is intended, the statement is not true.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s11-last.ts: "Hafenkante Staffel 2, eine Suche für 10 Folgen \| Fehlt 10 fehlen \| nie gesucht" with nine of ten episodes searched one day before.

**Suggestion:** Send with a season how many of its episodes were never searched and write, for example, "1 von 10 nie gesucht". The order can stay as it is.

**Second opinion (confirmed):** The plan uses the oldest search of the season for the order, which is intended, but shows it as if it applied to the whole season. A season with nine of ten episodes searched yesterday reads exactly like one that was never searched. The same inaccuracy exists with a date: nine episodes searched yesterday and one 100 days ago read 'zuletzt vor 3 Monaten'. Only the text is affected.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/o-season.ts with three seasons of ten episodes each and compared the plan with the last searches in the 'Offen' list. Read src/worker/plan.ts lines 58 to 80.

**Suggestion of the second opinion:** Smaller, without changing the worker or the protocol, and it also covers the date case. For a season write 'mindestens eine Folge nie gesucht' / 'at least one episode never searched', and otherwise 'älteste Suche vor 3 Monaten' / 'oldest search 3 months ago'.

</details>

<details>
<summary><b>16.</b> "Geprüft gerade eben" stays on the screen for hours</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:158

**What happens:** Leave the overview open in a tab and come back in the evening. It still says "Geprüft gerade eben" with the numbers from the morning, although the program has checked again since. The page only refreshes itself while a check it knows about is running.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s9-misc.ts with the clock moved forward by 8 hours: still "Radarr 9.9.9 · Geprüft gerade eben". After leaving the page and coming back: "Geprüft vor 8 Stunden".

**Suggestion:** Refresh "Übersicht" and "Verbindungen" with show({ stay: true }) when the tab becomes visible again (visibilitychange).

**Second opinion (confirmed):** The page refreshes itself only while it knows of a running check. A tab left open keeps the old numbers and the words 'gerade eben', even after later automatic checks. Low is right: opening the page again corrects it, and nothing is decided on the basis of this text alone.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/j2-tab.ts with the clock moved forward by 7 hours (real app.js in my own browser stand-in): the text did not change and no requests were sent, even when the tab was shown again. With the proposed fix in a copy it said 'vor 7 Stunden' after showing the tab, and the settings page was left alone.

</details>

<details>
<summary><b>17.</b> "gestern", "letzten Monat" and "letztes Jahr" are often wrong by one</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/words.js:8

**What happens:** Elapsed time is rounded down and then expressed with calendar words. A search on Wednesday at 23:00 reads "zuletzt gestern" on Friday at 22:00. On 31 December, a search from 1 December reads "letzten Monat", and on 25 December one from 28 October does too. In January 2027, December 2025 reads "letztes Jahr". "zuletzt letzten Monat" is also awkward German.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s5-words.ts in both languages. For these times it printed "zuletzt gestern" / "searched yesterday", "zuletzt letzten Monat" / "searched last month" (twice) and "zuletzt letztes Jahr" / "searched last year".

**Suggestion:** Use { numeric: 'always' }: "vor 1 Tag", "vor 1 Monat", "vor 1 Jahr".

**Second opinion (confirmed):** ago() rounds elapsed time down and then uses calendar words, which do not match the calendar in about half of the cases. In German, 'vorgestern' has the same problem. The error is at most one step, and the order of the plan is not affected, so low is right.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/k-words.ts, which calls the real ago() for 60,000 random times and compares the words with the calendar. Wrong: 'gestern' 49 %, 'vorgestern' 51 %, 'letzten Monat' 47 %, 'letztes Jahr' 52 %, and about the same in English. The proposed setting gives 'vor 1 Tag', 'vor 1 Monat' and 'vor 1 Jahr'.

</details>

<details>
<summary><b>18.</b> Singular forms are missing: "noch 1 Minuten", "1 minutes", "1 file … them"</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/shared.js:134

**What happens:** After too many wrong passwords, the last minute of the waiting time reads "Bitte warte noch 1 Minuten." / "Please wait 1 minutes." On the English hints page a single file reads "Affected: 1 file with “Archive”. Radarr never replaces them" and "For 1 file a language is stored … rates them wrongly" (words.js lines 168 to 177).

**Evidence:** confirmed\_by\_experiment

Ran scratch/s5-words.ts. For 60, 20 and 1 seconds: "Bitte warte noch 1 Minuten." / "Please wait 1 minutes." The two English hint texts were printed as quoted.

**Suggestion:** Choose the word by number (1 Minute / 1 minute), and use "it" for one file in the two English texts.

**Second opinion (confirmed):** The waiting time always uses the plural, and it reads '1 Minuten' for the whole last minute. The two English hint texts say 'them' for a single file. This is purely a language mistake, and the German hint texts are correct.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/k-words.ts in both languages with 61, 60 and 1 seconds and with one affected file. Read shared.js lines 133 to 136 and words.js lines 168 to 177.

</details>

<details>
<summary><b>19.</b> German grammar: "der Stand von 25.12.2026"</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/words.js:102

**What happens:** When a check fails and an older result exists, the overview shows "Zu sehen ist der Stand von 25.12.2026, 22:55." Correct is "vom".

**Evidence:** confirmed\_by\_experiment

Ran scratch/s5-words.ts: "Zu sehen ist der Stand von 25.12.2026, 22:55."

**Suggestion:** "Zu sehen ist der Stand vom …"

**Second opinion (confirmed):** The sentence appears on the overview when a check fails and an older result exists. Correct German is 'vom'. It is only a language mistake, and the English sentence is fine.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/k-words.ts, which printed 'Zu sehen ist der Stand von 25.12.2026, 22:55.' Read words.js line 102 and the place in app.js that uses it (line 177).

</details>

<details>
<summary><b>20.</b> Behind a reverse proxy, a stopped Retrievarr is reported as an internal error with a reference to the log</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/shared.js:110

**What happens:** With the recommended setup (HTTPS through a reverse proxy) Retrievarr is not running. The proxy answers 502 with an HTML page. The open page says "Da ist etwas schiefgegangen. Näheres steht im Log.", but the log contains nothing. Without a proxy the fitting text appears: "Retrievarr antwortet nicht. Läuft das Programm noch?"

**Evidence:** confirmed\_by\_experiment

Ran scratch/s9-misc.ts with a simulated 502 answer containing HTML: "Da ist etwas schiefgegangen. Näheres steht im Log." Every answer that is not JSON becomes 'internal'.

**Suggestion:** .catch(() =&gt; ({ error: response.status &gt;= 502 ? 'offline' : 'internal' }))

**Second opinion (confirmed):** Every answer that is not JSON becomes 'internal', including the error page of a proxy. The user is sent to a log that contains nothing about it, although a fitting text exists. Low is right: it only affects the wording while the program is down anyway.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/j-misc.ts with a small local proxy of my own that answers 502 with an HTML page once its target is gone. The page said 'Da ist etwas schiefgegangen. Näheres steht im Log.' and the program's log had no new line. Without the proxy the fitting text appeared. With the proposed fix in a copy it also appeared behind the proxy.

</details>

<details>
<summary><b>21.</b> Tapping the menu entry of the open page does nothing, and on a phone the menu stays open</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/app.js:85

**What happens:** On a phone, open the menu and tap the page you are already on: the menu stays open and nothing reloads. On a computer the same click does not refresh the page either, which is why users stay stuck on "Noch kein Ergebnis". Cause: closing the menu and loading depend on hashchange, which does not fire for the same address.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s9-misc.ts: after tapping the current entry aria-expanded was still "true"; after tapping another entry it was "false". scratch/s11-last.ts: "requests caused by the click: 0".

**Suggestion:** Give the menu links an onclick that closes the menu and calls show() when link.hash === location.hash.

**Second opinion (confirmed):** True for every page except 'Offen'. That page rewrites its address to #/open?app=…, so there the second tap reloads the page and closes the menu. On the others nothing happens and the phone menu stays open. This is also why 'Als Nächstes' cannot be refreshed with a second click. Low is right: the menu can be closed with its button.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/r-again.ts for all seven pages, and j-misc.ts for 'Übersicht' with the address #/overview (real app.js in my own browser stand-in). Apart from 'Offen': 0 requests and the menu still open. With the proposed fix in a copy, all seven pages reloaded and the menu closed.

</details>

<details>
<summary><b>22.</b> On low screens the last menu entries, including "Abmelden", are cut off and cannot be scrolled to</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/style.css:757

**What happens:** Phone in landscape (about 300 to 360 px high) or strong browser zoom: the open menu sticks to the top (position: sticky) and is about 409 px high. "Konto" and "Abmelden" lie below the edge, and scrolling moves the page but not the menu; they only appear at the very end of the page. With more than 800 px width the side bar needs about 485 px, so on a laptop at 150 % zoom (about 433 px high) "Abmelden" is cut off.

**Evidence:** plausible\_from\_reading

Calculated from style.css, not seen in a browser. Small layout: 21 (padding, border) + 40 (first row) + 8 + 292 (7 entries of 40 px, 6 gaps of 2 px) + 8 + 40 = 409 px. Wide layout: 48 (padding) + 28 + 48 (gaps) + 292 + 69 = 485 px. .side has top: 0 and sticky, but neither a maximum height nor overflow.

**Suggestion:** Add max-height: 100vh; overflow-y: auto; to .side.

**Second opinion (confirmed):** The side bar is sticky, has no overflow rule and needs more height than low screens offer. My own calculation gives the same 485 px (wide layout) and 409 px (small layout). Two corrections: the entries can be reached at the very end of the page, so they are awkward rather than unreachable, and larger phones held sideways (over 800 px wide) get the wide layout, where even more is cut off. I calculated this but did not see it in a browser.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/n-css.ts, which reads the sizes from style.css and the entries from app.js. Cut off: 52 px on a 1366x768 laptop at 150 %, 145 px on a phone of 844x340, 89 px on one of 667x320. An upright phone and the laptop at 100 % fit.

**Suggestion of the second opinion:** Right idea, with one addition: on phones 100vh can include the area behind the address bar. Use max-height: 100vh followed by max-height: 100dvh, plus overflow-y: auto. Not tested in a browser.

</details>

<details>
<summary><b>23.</b> Opening the page by the server's name shows a line of code instead of a page</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/server.ts:246

**What happens:** RETRIEVARR\_HOST is set to the server's IP address as described in the README, and someone types http://nas:7387 instead of the IP address. The browser shows {"error":"unknown\_host","hint":"Set RETRIEVARR\_PUBLIC\_URL to the address you use."}, in English only. The refusal itself is intended and right, but a user who is not a programmer cannot tell what to do. The README section on access from other devices does not mention names either.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s9-misc.ts with the header Host: nas:7387: status 421, content type application/json, the text above.

**Suggestion:** For GET requests answer 421 with a short plain text in German and English: names only work once RETRIEVARR\_PUBLIC\_URL is set, until then use the IP address. Add one sentence to the README.

**Second opinion (confirmed):** The refusal itself is deliberate, protects against foreign domains and is covered by tests. The hint in the answer is also correct. But someone who types http://nas:7387 sees raw JSON in English only, and the README section on access from other devices does not mention names. Only the presentation needs to change.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/j-misc.ts with different Host headers: nas:7387 gives 421 with application/json, while localhost and an IP address give the normal page. Read src/web/server.ts lines 245 to 247, the README section, and test/websites.test.ts, which checks only the status 421, so a readable text would not break it.

</details>

<details>
<summary><b>24.</b> A password that is too long is refused as too short</summary>

**Place:** &lt;workspace&gt;/runde2-page/src/web/public/shared.js:158

**What happens:** Someone uses a generated password with more than 200 characters when creating the account or changing the password. The answer is "Das Passwort braucht mindestens 12 Zeichen." / "The password needs at least 12 characters." Nothing mentions the upper limit of 200. Rare, but the message is wrong.

**Evidence:** confirmed\_by\_experiment

Ran scratch/s9-misc.ts with 201 characters as the new password: exactly this message. The field has no maxlength, and the server allows 12 to 200 characters (server.ts line 85).

**Suggestion:** Change the text to "Das Passwort braucht 12 bis 200 Zeichen." / "The password needs 12 to 200 characters." Do not add maxlength: browsers would silently cut off a pasted password.

**Second opinion (confirmed):** The server allows 12 to 200 characters but has only one message for both limits, and that message names only the lower one. It is very rare in practice, but the message is wrong and the upper limit is mentioned nowhere.

**How it was checked:** Ran &lt;workspace&gt;/runde2-page/scratch/v/j-misc.ts: 201 characters gave 'Das Passwort braucht mindestens 12 Zeichen.', while 11 characters are already refused by the browser. Read src/web/server.ts line 85 and shared.js line 158.

</details>

## Documents

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The named test would not notice an API key in the web process's log | medium | confirmed as **low** |
| 2 | The key crosses the network in clear text at every check if the app address is http:// | medium | confirmed as **low** |
| 3 | After five wrong passwords, the new code from reset-login is refused for up to 15 minutes | medium | confirmed as **low** |
| 4 | reset-login as printed resets the wrong folder and reports success if RETRIEVARR\_DATA was set at the start | medium | confirmed |
| 5 | The recommended HTTPS way fails with nginx defaults, and the error points to the wrong cause | medium | confirmed |
| 6 | 'Dateirechte werden geprüft' is not proven by the test start | medium | confirmed as **low** |
| 7 | Rows 10 and 18: daily scan and stopped build or merge do not exist, but the table shows both as covered | low | confirmed |
| 8 | 'Keine freien Adressen oder Aufrufe' is wrong for creating and changing connections | low | confirmed |
| 9 | 'Von deren Antwort erfährt niemand etwas' is wrong for stored connections | low | confirmed |
| 10 | 'Eingaben mit ../ werden abgelehnt' is wrong: they are accepted and tidied up | low | confirmed |
| 11 | No test proves the login limit per account | low | confirmed |
| 12 | 'Öffentlich sind nur …' leaves out the setup | low | **rejected** |
| 13 | 'Keine Telemetrie und keine Verbindungen außer …': Bun's crash reports are not switched off | low | confirmed |
| 14 | The check 'Geheimnis nicht im Datenordner' only compares the text of the paths | low | confirmed |
| 15 | The list 'Bekannte Grenzen' omits that version 0.1 has no containers and no separate users | low | **rejected** |
| 16 | A deleted connection stays in the database side file although the page says it is forgotten | low | confirmed |
| 17 | 'Kennt keine Keys' only holds for stored keys | low | confirmed |
| 18 | The demo contacts the user's own Radarr if RADARR\_2\_URL is set | low | confirmed |
| 19 | A key directly in a variable is not always refused | low | confirmed |
| 20 | With an IPv6 address, the start shows an address that cannot be opened | low | confirmed |
| 21 | prove-tests does not work 'nacheinander' in one copy | low | confirmed |
| 22 | Version 0.1 counts episodes for Sonarr, not files | low | confirmed |
| 23 | A season search starts at four files or missing episodes, not at four open episodes | low | confirmed |
| 24 | Class A has an exception that the concept does not mention | low | confirmed |
| 25 | Some later functions are described as present and assigned to no version | low | **rejected** |
| 26 | The log can show part of a known secret | low | confirmed |

<details>
<summary><b>1.</b> The named test would not notice an API key in the web process's log</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:125

**What happens:** SK 125 ('Kein Key in Antworten, Log und Dateien') and README 37 name tests as proof. In the tests, web and worker share one process and therefore one list of known secrets (src/shared/log.ts). The worker registers the key, so it is hidden in web log lines too. In the real program the web process has its own, empty list. If someone logs the input of a finished command there, the full key is printed and no test fails. Nothing leaks today, but the claim is unproven for the process that receives every typed key.

**Evidence:** confirmed\_by\_experiment

In a copy I added log('command\_done', { command, input: JSON.stringify(input) }) after worker.run(...) in src/web/server.ts:230. The complete suite: exit 0, 139 pass, 1 skip, 0 fail. The same copy started with src/start.ts, one connection created through the API: output contained 'web command\_done command="connections.create" input="{...\"key\":\"&lt;the complete key&gt;\"}"'.

**Suggestion:** In test/start.test.ts ('both processes together'), also create an account and a connection through the page and search the output for that key. Call keepOutOfLog(key) in the web process before passing it on. Add this mistake to dev/prove-tests.ts.

**Second opinion (confirmed as low):** The gap in the proof exists: in the tests, web and worker share one list of known secrets, in the real program the web process has its own empty list. Low instead of medium because nothing leaks today: the web process only logs the start, the setup hint and the text of crashed requests.

**How it was checked:** Own copy with a log line for the finished command in src/web/server.ts: complete suite exit 0, 139 pass, 1 skip, 0 fail. The real program from the same copy printed the complete key. I then extended 'both processes together' in test/start.test.ts by an account and a typed key: it passes on the unchanged program and fails on the broken copy.

**Suggestion of the second opinion:** Only extend the start test and add the mistake to dev/prove-tests.ts. Do not call keepOutOfLog in the web process: the list in src/shared/log.ts has no way to remove an entry, so every typed key would stay in the memory of that process until it ends. That contradicts SICHERHEITSKONZEPT line 80 ('wird dort nicht gespeichert') and weakens the separation of the processes.

</details>

<details>
<summary><b>2.</b> The key crosses the network in clear text at every check if the app address is http://</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:80

**What happens:** The text says that without HTTPS the key is readable 'in diesem Moment', meaning while it is typed in. README 61 also only covers the way to the page. With an app on another device and an http:// address (the form suggests 10.0.0.5:7878), the worker sends the key in clear text with every request: at the start, every six hours and on request. HTTPS in front of Retrievarr does not change that. No document mentions it.

**Evidence:** confirmed\_by\_experiment

A plain TCP listener as the app received: 'GET /any/free/path/api/v3/system/status HTTP/1.1 \| X-Api-Key: &lt;key&gt;'. 5 such requests while connecting, 4 more at the next check. grep over README and SICHERHEITSKONZEPT finds no sentence about the way from the worker to the app.

**Suggestion:** Add one sentence to SK section 6 and to the README section 'Wo der API-Key liegt': with an http:// app address, the key travels readable through the network at every check; if the app runs on another device, only HTTPS there helps.

**Second opinion (confirmed as low):** True and not mentioned anywhere: line 80 and README 61 only cover the way between browser and page. Low instead of medium because it is a missing sentence, not a hole of its own: it only matters if the app runs on another device with an http:// address, and the program cannot avoid it there. From general knowledge, not tested here: the web pages of Radarr and Sonarr send the same key over the same unencrypted way. The sentence is still worth adding, because it touches the user's question about clear text directly.

**How it was checked:** Plain TCP listener as the app: 5 requests while connecting and 4 at the next check, all with a readable X-Api-Key. Searched README, SICHERHEITSKONZEPT and the page texts: no sentence about the way from the worker to the app.

</details>

<details>
<summary><b>3.</b> After five wrong passwords, the new code from reset-login is refused for up to 15 minutes</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:71

**What happens:** The usual case of a forgotten password: five attempts, then blocked, then 'bun run reset-login'. The page now asks for the setup code, but answers 'Zu viele Versuche', because setup and login share the same counters (src/web/auth.ts:68 and 161). A restart clears the block but also makes the code from reset-login invalid. The README mentions neither.

**Evidence:** confirmed\_by\_experiment

With 'bun run start' running: attempts 403 403 403 403 403 429; reset-login exit 0 with a new code; setup with that code: 429 {"error":"too\_many\_attempts","seconds":898}. After a restart: code from reset-login 403, newly printed code 200.

**Suggestion:** Give the setup code its own counter (it has 80 random bits). Or add to the README: if 'Zu viele Versuche' appears, restart the program and use the code shown then.

**Second opinion (confirmed as low):** Happens exactly as described in the usual case of a forgotten password. Low instead of medium: the page says how long to wait, the same code works after the 15 minutes, and a restart prints a new working code at once. Nothing is lost.

**How it was checked:** Running program: 5 x 403, then 429; reset-login exit 0; setup with its code 429 with 898 seconds. After a restart the code from reset-login gives 403 and the newly printed one 200. With a moved clock, the same code is accepted after 15 minutes.

**Suggestion of the second opinion:** Separate counters alone are not enough: when I separated them completely, the code was accepted but the login right after it was still refused for 900 seconds. Working version, two places in src/web/auth.ts: #take gets a prefix such as 'setup ' for both counters and setup() uses it, while this.#forgive(address) in setup() stays as it is and so clears the counters of the login. With that, code and login work at once, guessing codes still ends after 5 attempts, and the tests login, guessing, races, sessions and start pass. The README sentence about restarting is the even smaller alternative.

</details>

<details>
<summary><b>4.</b> reset-login as printed resets the wrong folder and reports success if RETRIEVARR_DATA was set at the start</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:68

**What happens:** The program runs with RETRIEVARR\_DATA (for example set by a service). The user types 'bun run reset-login' as written. The command silently creates a new database in the project folder and prints a code that never works. The real account, its password and all sessions stay valid. Someone who wants to lock out an intruder this way believes it worked.

**Evidence:** confirmed\_by\_experiment

Program started with RETRIEVARR\_DATA in the scratch folder, reset-login without it: exit 0, output 'Einrichtungscode / setup code: HV37-...', new files 'data/web/web.db' in the project. That code at the running program: 401. Login with the old password: 200.

**Suggestion:** src/reset-login.ts: print the folder, and stop with an error if it contains no account. README: use the same environment variables as at the start.

**Second opinion (confirmed):** Confirmed. The command prints a code and ends with exit 0 although nothing was reset, so password and sessions stay valid. Medium is right for a false success in a security command, but only with a data folder that is not the default. The user can notice it because the page still shows the login instead of the setup.

**How it was checked:** Program started with RETRIEVARR\_DATA, reset-login without it: exit 0, new data/web/web.db in the project, no folder named. The code at the running program gives 401, the old session and the old password still give 200.

**Suggestion of the second opinion:** Do not treat a missing account as an error: after a successful reset there is no account, so a second reset-login (first code lost) would be refused with a misleading message. I tried it: exit 1. Better: check before opening whether web.db exists in the folder, stop with the folder name if it does not, and always print the folder. Tried: the second run gives a new code, the forgotten variable gives exit 1, and no empty database is created in the project.

</details>

<details>
<summary><b>5.</b> The recommended HTTPS way fails with nginx defaults, and the error points to the wrong cause</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:60

**What happens:** The README names only RETRIEVARR\_PUBLIC\_URL and RETRIEVARR\_TRUSTED\_PROXIES. By default nginx sends its upstream address as Host, so every page answers 421 with the hint to set RETRIEVARR\_PUBLIC\_URL, which is already set. nginx also passes on an X-Forwarded-For sent by the visitor unless configured otherwise. A visitor can then invent addresses and gets 30 attempts instead of 5. And if the proxy runs on another device or in a container, it cannot reach 127.0.0.1 without RETRIEVARR\_HOST.

**Evidence:** confirmed\_by\_experiment

Started with exactly these two variables. Host '127.0.0.1:port': 421 {"error":"unknown\_host","hint":"Set RETRIEVARR\_PUBLIC\_URL to the address you use."}. Host 'retrievarr.example.org': 200. With a trusted proxy and self-chosen X-Forwarded-For values, 30 of 30 wrong attempts were answered with 403, none with 429. nginx documentation: default 'proxy\_set\_header Host $proxy\_host'. I did not run nginx itself.

**Suggestion:** Add to the README: the proxy must pass on Host (nginx: proxy\_set\_header Host $http\_host) and set X-Forwarded-For itself ($proxy\_add\_x\_forwarded\_for). For a proxy on another device, also set RETRIEVARR\_HOST. Mention the Host header in the 421 hint.

**Second opinion (confirmed):** Whoever follows README line 60 to the letter with a plain nginx gets 421 on every page and a hint to set a variable that is already set. It fails closed, and the limit per account still holds. Caddy passes Host on by default and is not affected.

**How it was checked:** Own small proxy that follows the documented nginx header rules (nginx itself was not run), program started with exactly the two variables: /, /login and /style.css give 421, only /health 200. With Host passed on but a forged X-Forwarded-For: 30 x 403, then 429. With Host and the real address appended: 5 x 403, then 429. Read the nginx and Caddy documentation.

**Suggestion of the second opinion:** The Host and X-Forwarded-For lines and the better 421 hint are right. The advice to set RETRIEVARR\_HOST for a proxy on another device needs a warning: Retrievarr itself only speaks HTTP, so password and typed API key would then cross the network readable between proxy and Retrievarr, while the page shows HTTPS and gives no warning (src/web/public/shared.js:264 only looks at the browser's address). Recommend a proxy on the same computer.

</details>

<details>
<summary><b>6.</b> 'Dateirechte werden geprüft' is not proven by the test start</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:123

**What happens:** Row 9 demands 'Rechte werden beim Start geprüft', and section 10 makes these tests a condition for 0.1. The test only checks the pure function judgeRights, and on Linux privateDir for one folder. The latter is skipped on Windows, the only system tried so far. If the checks of master.key, worker.db and web.db disappeared, nobody would notice.

**Evidence:** confirmed\_by\_experiment

In copies: (a) all three privateFile(file) calls removed from vault.ts, worker/store.ts and web/store.ts: 139 pass, 1 skip, 0 fail. (b) all three error exits in privateDir and privateFile removed: 139 pass, 1 skip, 0 fail. grep: privateFile appears in no test, so Linux would not notice (a) either.

**Suggestion:** Add a Linux test that starts the program with rights that are too open and then checks modes 0600 and 0700 of master.key, both databases and both folders. Until it has run once, write in row 9: so far only the judging function is tested.

**Second opinion (confirmed as low):** The gap in the proof is real: the checks of master.key and both databases can disappear without any test noticing. Low instead of medium because the protection exists and worked in my simulation, new files are additionally protected by the umask and the mode they are created with, and line 136 openly says that Linux has not been tried.

**How it was checked:** Three copies, complete suite each: all privateFile calls removed; all rights errors removed; umask and create mode removed as well. Each time exit 0, 139 pass. In addition a test with simulated Linux rights: open files and folders are set to 0600 and 0700, and the start stops if that fails or the folder belongs to someone else. Real Linux was not available.

</details>

<details>
<summary><b>7.</b> Rows 10 and 18: daily scan and stopped build or merge do not exist, but the table shows both as covered</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:129

**What happens:** Section 4 demands for no. 18 'täglicher Scan' and 'Bekannte kritische Lücke stoppt den Build' (line 61), and for no. 10 'Secret-Scan blockiert den Merge' (line 53). Section 11 lists the test source for both. That test looks for fixed versions and key patterns, it cannot notice a known vulnerability. Row 19 honestly says 'fehlt noch', rows 10 and 18 do not. Only the beta row in section 10 hints at it.

**Evidence:** confirmed\_by\_experiment

There is no .github folder or other automation in the project. test/source.test.ts:27-39 only checks version numbers, imports, scripts and that bun.lock exists. A scan happens only if someone runs 'bun run check' by hand (package.json: '... &amp;&amp; bun audit').

**Suggestion:** Row 18: 'Täglicher Scan und Abbruch fehlen noch, bis dahin prüft bun run check von Hand'. Row 10: 'Sperre beim Merge fehlt noch'.

**Second opinion (confirmed):** The column 'Was er zeigt' is honest about the test, and section 10 plans the scans for the beta. But row 19 is marked 'fehlt noch' while rows 10 and 18 are not, although their measures (daily scan, stopped build, blocked merge) are missing too. In a security status table that reads as done. With no runtime dependencies the risk is small.

**How it was checked:** Compared sections 4, 10 and 11. The project has no automation folder and no container files. test/source.test.ts checks fixed versions and key patterns, and only 'bun run check' runs bun audit, by hand.

</details>

<details>
<summary><b>8.</b> 'Keine freien Adressen oder Aufrufe' is wrong for creating and changing connections</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:35

**What happens:** connections.create and connections.update take a free address with host, port and leading path, and the worker contacts it at once. Whoever takes over the web process can therefore make the worker send GET requests to addresses in the home network, limited by the ten failures and the blocked ranges. The comment in src/shared/protocol.ts:3 ('none that takes a free path') has the same mistake.

**Evidence:** confirmed\_by\_experiment

POST /api/connections.create with url '127.0.0.1:&lt;port&gt;/any/free/path' led to 'GET /any/free/path/api/v3/system/status' at my listener. protocol.ts:219 and 223: 'url: address' is any text up to 200 characters.

**Suggestion:** Write: no free calls; a free address only when creating or changing a connection, within the limits of section 5. Adjust the comment in protocol.ts.

**Second opinion (confirmed):** Host, port and leading path are free when a connection is created or changed, and the worker contacts the address at once. Only the end of the path, the method GET and the missing query are fixed. The sentence describes what a web process that was taken over can do, so it should be right. Section 5 already limits the effect.

**How it was checked:** connections.create with 127.0.0.1:port/any/free/path led to GET /any/free/path/api/v3/system/status at my own listener. Addresses with ?, # or user:password@ were refused with 409.

</details>

<details>
<summary><b>9.</b> 'Von deren Antwort erfährt niemand etwas' is wrong for stored connections</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:138

**What happens:** If the name of a stored connection later leads to a blocked address, the overview shows a precise error to the signed-in user: not reachable, too slow, key rejected (401 or 403), unexpected answer, or another app. That reveals whether something runs there and roughly how it answers. The stored key is sent there as well, which the text does not say.

**Evidence:** confirmed\_by\_experiment

One stored connection, different servers behind the same address, then scan.start: nobody listens =&gt; unreachable; answers 401 =&gt; key\_rejected; 404 =&gt; unexpected\_answer; JSON of another app =&gt; wrong\_app. I did not manipulate name resolution itself; the changed target follows from the sentence in the document.

**Suggestion:** Write: nobody learns the content of the answer, only the rough kind of error; the key of this connection is sent there.

**Second opinion (confirmed):** For a stored connection, the signed-in user sees the kind of error, and the stored key goes to whoever now answers at that address. The content of the answer is not shown, so the effect is small. With http:// this applies to any server behind the changed name, not only to blocked addresses.

**How it was checked:** One stored connection, different servers behind the same address: nobody gives unreachable, 401 key\_rejected, 404 and plain text unexpected\_answer, another app wrong\_app. The stored key arrived in all cases where a server answered. I did not manipulate name resolution itself.

</details>

<details>
<summary><b>10.</b> 'Eingaben mit ../ werden abgelehnt' is wrong: they are accepted and tidied up</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:55

**What happens:** A connection with the name '../../etc' and the address 'http://host/a/../' is created without an error. This is harmless because no file path is ever built from input. But the mandatory test of row 12 does not exist as described, and the test named in line 126 even demands acceptance.

**Evidence:** confirmed\_by\_experiment

connections.create =&gt; 200, stored as name '../../etc', url 'http://127.0.0.1:65494'. cleanAddress('http://host/../../etc') =&gt; 'http://host/etc'. test/arr.test.ts:233 lists 'http://host/a/%2e%2e/x' among the accepted addresses.

**Suggestion:** Change row 12 to: '../' in addresses is resolved before the check, and no input becomes a file path.

**Second opinion (confirmed):** Harmless, because no input ever becomes a file path, but the mandatory test in row 12 does not exist as described. Only row 12 needs a change: 'führen zu nichts' in section 11 is correct.

**How it was checked:** A connection named ../../etc with the address .../a/../ was created with 200, the name stored unchanged and the address without the path. cleanAddress turns http://host/../../etc into http://host/etc. test/arr.test.ts lists such an address as accepted.

</details>

<details>
<summary><b>11.</b> No test proves the login limit per account</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:70

**What happens:** The document promises 'Begrenzung je Konto'. It works, but the matching test in test/guessing.test.ts:31 only checks a Throttle it builds itself, not the login. If the limit disappeared from the login, guessing from many addresses would be unlimited and no test would fail. dev/prove-tests.ts has no such mistake in its list either.

**Evidence:** confirmed\_by\_experiment

Removed ' \|\| this.#byAccount.take('account', now)' from src/web/auth.ts:161 in a copy: 139 pass, 1 skip, 0 fail. Unchanged program: 6 addresses with 5 wrong attempts each, then the right password from a new address =&gt; 429 (894 seconds), so the protection itself is there.

**Suggestion:** Add exactly this sequence as a test (trustedProxies plus X-Forwarded-For) and add the mistake to dev/prove-tests.ts.

**Second opinion (confirmed):** The limit works, but it could disappear without any test noticing, and dev/prove-tests.ts does not contain this mistake either.

**How it was checked:** Removed the account limit from src/web/auth.ts in a copy: complete suite exit 0, 139 pass. In the unchanged program, the right password from a new address gives 429 after 30 wrong attempts. The proposed test, written and tried: passes on the unchanged program, fails without the limit, and takes about 8 seconds, within the 20 seconds allowed in bunfig.toml.

</details>

<details>
<summary><b>12.</b> 'Öffentlich sind nur …' leaves out the setup</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:20

**What happens:** Until the account exists, the setup page and POST /api/setup can also be reached without a login. Only the setup code protects them. The complete list in rule 1 does not mention this.

**Evidence:** confirmed\_by\_experiment

POST /api/setup without cookie and token, with the code from the log: 200. src/web/server.ts:171 has its own access level 'setup', and test/routes.test.ts:31 lists it separately.

**Suggestion:** Add: until the account exists, also the setup, which needs the code from the log.

**Second opinion (rejected):** The setup is not public: it needs the one-time code from the log and has its own access level in the code, separate from the public ones. The same document says so in row 7 (line 50) and again in line 120, and README 23 and 24 explain it. No reader gets a wrong picture that matters.

**How it was checked:** Running program without a login: before the account exists, setup with a wrong code gives 403 and every other command except login 401. After the account exists, setup gives 401 as well. Read the access levels in src/web/server.ts:171 and 249.

</details>

<details>
<summary><b>13.</b> 'Keine Telemetrie und keine Verbindungen außer …': Bun's crash reports are not switched off</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:73

**What happens:** If the Bun runtime crashes, it sends an anonymous crash report to bun.report by default. bunfig.toml does not switch this off. Even a user who has set DO\_NOT\_TRACK is not protected, because src/start.ts does not pass this variable on to the two processes.

**Evidence:** plausible\_from\_reading

Bun documentation for bunfig: telemetry is on by default, currently controls anonymous crash reports and equals DO\_NOT\_TRACK. bun.exe 1.4.5 contains 'https://bun.report' and the command "Invoke-RestMethod -Uri '.../ack'". bunfig.toml has no telemetry entry. splitEnvironment({PATH, DO\_NOT\_TRACK, BUN\_ENABLE\_CRASH\_REPORTING}) returns only PATH. I did not trigger a crash, because that could have contacted a foreign server.

**Suggestion:** Add 'telemetry = false' to bunfig.toml, and let test/source.test.ts check for it.

**Second opinion (confirmed):** Now shown by experiment, not only from reading: when Bun crashes, it tries to start another program, and it no longer does with telemetry = false or DO\_NOT\_TRACK. DO\_NOT\_TRACK set by the user does not reach the two processes. Low because it only happens when Bun itself crashes, and according to its documentation the report is anonymous.

**How it was checked:** Provoked a crash in a child process inside a Windows job that allows only one process, so nothing could be sent, and counted the blocked starts. bunfig.toml as it is: 1. With telemetry = false: 0. DO\_NOT\_TRACK passed directly: 0. DO\_NOT\_TRACK through splitEnvironment of src/start.ts: 1. Controls without a crash and with an ordinary program start behaved as expected. bun.exe contains the address bun.report and the matching PowerShell command.

</details>

<details>
<summary><b>14.</b> The check 'Geheimnis nicht im Datenordner' only compares the text of the paths</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:78

**What happens:** The promise 'Liegt es darin, startet das Programm nicht' (also README 34) fails in two cases: the key folder is a link into the data folder, or the subfolder's name starts with two dots. Then a backup of the data folder contains the secret and the keys together, without a warning.

**Evidence:** confirmed\_by\_experiment

Junction key -&gt; data/inner: readWorkerConfig accepts it, and Vault.open creates master.key inside the data folder (existsSync true). RETRIEVARR\_DATA=/srv/data with RETRIEVARR\_KEY\_FILE=/srv/data/..key/master.key: accepted. Cause: src/shared/config.ts:95 checks startsWith('..').

**Suggestion:** Compare the real paths (realpathSync of the nearest existing folder) and only treat '..' or '..' plus separator as outside.

**Second opinion (confirmed):** Both cases happen, and the promise 'Liegt es darin, startet das Programm nicht' then fails without a warning. Both need an unusual choice by the person who sets up the program, so low is right.

**How it was checked:** readWorkerConfig accepts /srv/data/..key/master.key, /srv/data/..secret and a junction that points into the data folder. Vault.open then created master.key below the data folder. Treating only '..' or '..' plus separator as outside refuses the names with dots and still accepts real outside folders.

</details>

<details>
<summary><b>15.</b> The list 'Bekannte Grenzen' omits that version 0.1 has no containers and no separate users</summary>

**Place:** &lt;workspace&gt;/runde2-docs/SICHERHEITSKONZEPT.md:134

**What happens:** Line 34 says 'Dafür laufen beide in eigenen Containern', line 52 says 'Nur Container', and section 8 describes an example configuration. None of this exists in 0.1. README 75 and 77 say so openly, but the section on the state of 0.1 in the security concept does not. Whoever reads only this document assumes a separation that is missing.

**Evidence:** confirmed\_by\_experiment

The project contains no Dockerfile and no compose file. src/start.ts:3 says 'Both run as the same user here'. Lines 134-138 name only Windows rights, Linux, the login block and name resolution.

**Suggestion:** Add one point to the list: version 0.1 runs without containers and with the same user for both processes, so the separation in section 3 and all of section 8 do not apply yet.

**Second opinion (rejected):** The same document states it: line 34 says that without containers both processes have the same user and the separation is missing, and line 130 says that the Docker image is still to come. README 75 and 77 name it as the first limit of 0.1, and KONZEPT line 85 puts the image into 1.0. The project contains no container files, so nobody can run 0.1 in containers and wrongly rely on them.

**How it was checked:** Read lines 34, 52, 92 to 94, 130 and 134 to 138 in context, README 75 and 77 and KONZEPT 85. Searched the project for container files: none.

</details>

<details>
<summary><b>16.</b> A deleted connection stays in the database side file although the page says it is forgotten</summary>

**Place:** &lt;workspace&gt;/runde2-docs/src/web/public/words.js:206

**What happens:** The delete dialog promises 'Retrievarr vergisst Adresse, API-Key und Ergebnis'. After deleting, worker.db-wal still holds the address in clear text and the encrypted key while the program runs. A backup of the data folder contains both. 'PRAGMA secure\_delete = ON' (src/worker/store.ts:24) does not cover this file. The key is never stored readable.

**Evidence:** confirmed\_by\_experiment

After connections.delete (200, list empty), a search in the data folder: sealed key in worker/worker.db-wal, address in worker/worker.db-wal, readable key in no file. After 'PRAGMA wal\_checkpoint(TRUNCATE)' the sealed key was gone and the side file had 0 bytes.

**Suggestion:** Run 'PRAGMA wal\_checkpoint(TRUNCATE)' at the end of WorkerStore.remove(), and after save() when a key is replaced.

**Second opinion (confirmed):** Address in clear text and the encrypted key stay in worker.db-wal while the program runs. The key itself is never readable there. An orderly end of the process removes the rest. After the program was killed under Windows it stayed, even after the next start.

**How it was checked:** Full program: after deleting, both were found in the side file, and also the old values after a changed address and key. With the proposed wal\_checkpoint(TRUNCATE) in remove() and save() they were gone at once and the program kept answering. PRAGMA journal\_mode = DELETE instead of WAL has the same effect with one changed word; the tests secrets, races, flow and arr pass with it.

</details>

<details>
<summary><b>17.</b> 'Kennt keine Keys' only holds for stored keys</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:92

**What happens:** Line 92 says the web process knows no keys. Line 75 says that with separate containers it could not read them even if taken over. But with the recommended way (line 31) every key passes through this process in clear text. A process that has been taken over can read each key entered from then on, containers or not. SK 80 describes this correctly, the README contradicts it.

**Evidence:** confirmed\_by\_experiment

A log line added to the web process printed the complete key from connections.create (see first finding). src/web/server.ts:230 passes the checked input, including key, to the worker.

**Suggestion:** Line 75: 'die gespeicherten Keys'. Line 92: 'Kann gespeicherte Keys nicht öffnen; ein eingegebener Key läuft einmal durch'.

**Second opinion (confirmed):** A typed key passes through the web process in clear text, as SICHERHEITSKONZEPT line 80 correctly says. README 75 and 92 claim more than that. The drawing in SICHERHEITSKONZEPT line 29 ('kennt keine Keys') has the same wording and should change with them.

**How it was checked:** A log line added to the web process in a copy printed the complete key from connections.create. src/web/server.ts passes the checked input including the key to the worker.

</details>

<details>
<summary><b>18.</b> The demo contacts the user's own Radarr if RADARR_2_URL is set</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:11

**What happens:** README ('ohne echtes Radarr oder Sonarr') and dev/demo.ts:2 ('without touching a real Radarr or Sonarr') promise invented data only. The demo passes on the whole environment and only overwrites the first connection of each app. With RADARR\_2\_URL and RADARR\_2\_API\_KEY\_FILE set for the real installation, the demo reads that app and shows its library.

**Evidence:** confirmed\_by\_experiment

'bun run demo' with both variables pointing to a separate fake server: the overview shows 'Radarr 2 http://127.0.0.1:65500 done', and that server received 4 requests with the right key. Without the variables: 0 requests.

**Suggestion:** In dev/demo.ts, remove all names starting with RADARR or SONARR from process.env before adding the demo's own.

**Second opinion (confirmed):** The README and the comment in dev/demo.ts promise a demo without a real Radarr or Sonarr. With these variables set in the same environment, the demo reads the real app. It only reads, and the case is rare.

**How it was checked:** Demo with RADARR\_2\_URL and RADARR\_2\_API\_KEY\_FILE pointing to my own fake server: 'Radarr 2 done' and 8 GET requests with the right key there. Without the variables: 0. With names starting with RADARR or SONARR removed in dev/demo.ts: 0.

</details>

<details>
<summary><b>19.</b> A key directly in a variable is not always refused</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:54

**What happens:** 'Ein Key direkt in einer Variablen wird abgelehnt' only holds for numbers 1 to 5. With RADARR\_6\_URL and RADARR\_6\_API\_KEY the program starts without a message and without the connection. The key stays readable in the environment, and the user does not learn why the sixth app is missing.

**Evidence:** confirmed\_by\_experiment

'bun run start' with RADARR\_URL and RADARR\_API\_KEY: exit 1, 'RADARR\_API\_KEY is not supported'. With RADARR\_6\_URL and RADARR\_6\_API\_KEY: keeps running, 'worker started connections=0', no hint.

**Suggestion:** In readFixedApps, refuse every name of the form RADARR\_&lt;number&gt;\_URL, \_API\_KEY or \_API\_KEY\_FILE (and SONARR) outside 2 to 5.

**Second opinion (confirmed):** With a number outside 2 to 5, the program starts without the connection and without a hint, and the key stays readable in the environment. The more likely case is RADARR\_1\_URL, when someone starts counting at 1. The proposed rule covers that too.

**How it was checked:** RADARR\_API\_KEY and RADARR\_5\_API\_KEY: exit 1 with a message. RADARR\_6\_URL with a key, and RADARR\_1\_URL with a key or a key file: keeps running with connections=0 and no hint. With the proposed rule in a copy, 1, 6 and 10 stop with a message, unrelated names such as RADARR\_HOME still start, and the complete suite passes.

</details>

<details>
<summary><b>20.</b> With an IPv6 address, the start shows an address that cannot be opened</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:23

**What happens:** The README says the address of the page appears at the first start. With RETRIEVARR\_HOST=::1 (any IP address is allowed) the square brackets are missing.

**Evidence:** confirmed\_by\_experiment

Output: 'web setup\_needed page="http://::1:49184"'. new URL('http://::1:49184') =&gt; Invalid URL, with brackets =&gt; valid.

**Suggestion:** src/web/server.ts:328: put IPv6 addresses in square brackets.

**Second opinion (confirmed):** The brackets are missing, so the address shown at the first start is invalid. The page itself works.

**How it was checked:** RETRIEVARR\_HOST=::1 shows http://::1:PORT, and :: shows http://:::PORT; both are invalid URLs. With brackets the login page answers 200. With the one-line repair in a copy, the shown address opens.

</details>

<details>
<summary><b>21.</b> prove-tests does not work 'nacheinander' in one copy</summary>

**Place:** &lt;workspace&gt;/runde2-docs/README.md:88

**What happens:** The README describes one copy and one mistake after the other. In fact, a computer with 16 processors works on 14 copies with 14 test runs at the same time. On a small server this is a surprising load.

**Evidence:** plausible\_from\_reading

dev/prove-tests.ts:11: 'const PARALLEL = Math.max(2, availableParallelism() - 2)'; line 151: every mistake gets its own copy(String(index)).

**Suggestion:** Write: 'baut in eigenen Kopien typische Fehler ein, mehrere gleichzeitig'.

**Second opinion (confirmed):** The README sentence is wrong in both parts: every mistake gets its own copy, and several run at once. The claimed effect on a small server is exaggerated, because up to 4 processors only two test runs happen at the same time. It is a wording error in a tool for developers.

**How it was checked:** Started dev/prove-tests.ts with two chosen mistakes in a copy and watched its folders: two copies existed at the same time. By the formula there are 2 lanes for up to 4 processors, 6 for 8 and 14 for 16.

</details>

<details>
<summary><b>22.</b> Version 0.1 counts episodes for Sonarr, not files</summary>

**Place:** &lt;workspace&gt;/runde2-docs/KONZEPT.md:44

**What happens:** The table is headed 'Ergebnis von Version 0.1', and the note says 'Sonarr zählt hier Dateien, bei Fehlt Folgen'. The page counts episodes in every class. A file with two episodes counts twice. Whoever compares the page with the table can therefore get different numbers.

**Evidence:** confirmed\_by\_experiment

Fake Sonarr with one file for two episodes, score below the minimum: the overview shows violates = 2. Cause: countReasons in src/worker/plan.ts:29 runs over episodes.

**Suggestion:** Either take the numbers from the page and write 'Folgen', or add that the page counts double episodes twice.

**Second opinion (confirmed):** The note under 'Ergebnis von Version 0.1' does not match what the program shows. The difference only appears with files that contain several episodes. I cannot tell how the printed numbers were counted, so only replacing the word 'Dateien' would be a guess: take the numbers from the page.

**How it was checked:** Fake Sonarr with one file for two episodes below the minimum: the overview shows violates = 2, while the plan contains 1 search.

</details>

<details>
<summary><b>23.</b> A season search starts at four files or missing episodes, not at four open episodes</summary>

**Place:** &lt;workspace&gt;/runde2-docs/KONZEPT.md:48

**What happens:** 'Sind in einer Staffel mindestens 4 Folgen offen, wird sie mit einer Suche abgedeckt.' With six open episodes in three double files, the plan contains three single searches. The hint on the settings page (words.js:237) says the same as the document.

**Evidence:** confirmed\_by\_experiment

buildPlan with 6 open episodes in 3 files and the default settings =&gt; \['episode 1,2', 'episode 3,4', 'episode 5,6'\]. test/plan.test.ts:159 demands exactly this.

**Suggestion:** Add: a file with several episodes counts once.

**Second opinion (confirmed):** The behaviour is deliberate in code and test, but the concept and the hint on the settings page say 'Folgen' without the exception. The effect is small: a few more single searches for series with double files.

**How it was checked:** buildPlan with the default settings and six open episodes: one file each gives one season search, three double files give three single searches, six missing episodes give one season search.

</details>

<details>
<summary><b>24.</b> Class A has an exception that the concept does not mention</summary>

**Place:** &lt;workspace&gt;/runde2-docs/KONZEPT.md:26

**What happens:** 'Datei liegt unter dem Mindest-Score' does not always lead to class A. If the target score is not above the file's score and the resolution fits, the file counts as on target, for example with minimum 7000, target 0 and score 5000. The user sees no hint about it.

**Evidence:** confirmed\_by\_experiment

classify({ score 5000, minScore 7000, targetScore 0, belowCutoff false }) =&gt; null. src/worker/library.ts:117 checks the target before the minimum, and test/library.test.ts:43 demands it.

**Suggestion:** Add: except when cutoff and target score are already reached, because the app would then turn down every release.

**Second opinion (confirmed):** The rule in the code is sensible and tested, but it is only explained there. The concept promises class A for every file below the minimum score, and the user gets no hint in this case. It only happens if the target score in the profile is below the minimum.

**How it was checked:** classify with minimum 7000, target 0 and score 5000 gives no reason. With the cutoff not reached, or with a target of at least 7000, it gives 'violates'. Read src/worker/library.ts and the matching test.

</details>

<details>
<summary><b>25.</b> Some later functions are described as present and assigned to no version</summary>

**Place:** &lt;workspace&gt;/runde2-docs/KONZEPT.md:57

**What happens:** Line 3 says version 0.1 is built, and section 5 describes in the present tense what the user sees. Emergency stop, history and quiet hours can be found in section 8. 'Wie viel Budget ist übrig' (57), 'Pausen zwischen den Suchen' (49) and the whole point 'Rücksicht' (52) appear in no version. The quoted example in line 58 also reads differently on the page: 'Score -33.500, verlangt sind mindestens 7.000'.

**Evidence:** plausible\_from\_reading

grep for Notstopp, Verlauf, Budget, Ruhezeit, Warteschlange and disk space in src finds no such function. Section 8 (lines 80-86) does not name the three points. words.js:135 contains the real text.

**Suggestion:** Start sections 4 and 5 with a sentence pointing to section 8, and add the three missing points to 0.2 or 0.3 there.

**Second opinion (rejected):** KONZEPT.md describes what the program should do, and its section 8 assigns the versions: 0.1 is 'Nur lesend', limits and emergency stop come with 0.2, quiet hours with 0.3. The pauses are part of the point 'Limits' in line 49, and the remaining budget follows from the limits. README line 5 says clearly that 0.1 triggers nothing. The text in line 58 is introduced with 'zum Beispiel'. Only the check for a full queue, disk space and app errors has no version, which is a small planning gap without effect in 0.1.

**How it was checked:** Compared sections 4, 5 and 8 of KONZEPT.md with README line 5, and searched src for the later functions: none is present, and no text claims that 0.1 contains them.

</details>

<details>
<summary><b>26.</b> The log can show part of a known secret</summary>

**Place:** &lt;workspace&gt;/runde2-docs/src/shared/log.ts:7

**What happens:** The comment promises 'From now on it can no longer appear in the log'. Each value is first cut to 300 characters and only then searched for secrets. If a long error text is cut in the middle of a key, the first part of it stays readable. I found no place in the program that currently produces such a text.

**Evidence:** confirmed\_by\_experiment

keepOutOfLog(32-character key), then log('scan\_crashed', { error: 280 characters + key }): the line ends with 'abcdef0123456789abcd', 20 of 32 characters. With the key at the beginning: '\[hidden\]'.

**Suggestion:** Hide first, then cut: JSON.stringify(redact(value).slice(0, 300)).

**Second opinion (confirmed):** The safety net does not keep its stated guarantee when a value is cut in the middle of a secret. I also found no place in the program that produces such a text today, so low is right.

**How it was checked:** Known 32-character key after 269, 280 and 299 other characters: 31, 20 and 1 characters of it stay readable; with up to 268 characters before it, it is hidden completely. With the proposed order (hide first, then cut) nothing of the key remains, and the complete suite passes.

</details>

## What was checked, even without a finding

<details>
<summary>Core</summary>

- Classes in general: I ported the app rules (UpgradableSpecification, UpgradeDisk, UpgradeAllowed, QualityAllowedByProfile, CustomFormatAllowedByProfile) and compared 1470 combinations of profile and file with loadLibrary(). Apart from the two reported kinds, all agree.
- This includes upgrades switched off, a target below the minimum, cutoff met with the minimum missed, and a score exactly at the target.
- Upgrade rules compared for Radarr 5.0.3, 5.4.6, 5.11.0, 5.28.0, 6.0.4 and 7.1.2 and for Sonarr 4.0.0, 4.0.4, 4.0.9, 4.0.10 and 4.0.20. I found no version difference that adds another wrong class.
- Cutoff ids of quality groups are resolved correctly, and qualityCutoffNotMet is computed by the app from the current profile.
- Strict shapes: the movie, movie file, episode and episode file fields I compared across Radarr 5.0.3 to 7.1.2 and Sonarr 4.0.0 to 4.0.20 exist and are filled. The only exception is hasFile (reported). Zero and false are written to the JSON; only null values and an id of 0 are left out.
- moviefile with several movieId values works from Radarr 5.3.3 to 7.1.2. The score there is computed with each movie's own profile.
- Refused completely: Sonarr v3 (its profile has no scores) and Radarr 4.0 to 4.3 as soon as a monitored movie has a file (no customFormatScore). By their fields, no Radarr 5 to 7 and no Sonarr 4 is refused as a whole. Radarr 4.7.5 would lose files silently, like the old versions reported.
- Monitoring: Sonarr's rules look only at the flags of the series and the episode, not of the season, so ignoring the season flag is right.
- Specials: Sonarr includes season 0 in its missing list. Its own cutoff-unmet list leaves season 0 out, but the decision rules accept upgrades there, so the class is right.
- Episodes without an air date are never missing in Sonarr either. Sonarr also waits for the runtime of an episode to pass, which makes no difference with the 14 day rule.
- A movie with a file that is not yet available: Radarr skips the availability check for searches started by the user, so classing it by its file is right.
- A file with several episodes leads to one search and one hint entry.
- Language names: every name in the lists of Radarr 5.0.3 and 7.1.2 and Sonarr 4.0.0 and 4.0.20 is known to the table, and Unknown, Original and Any never lead to a claim. The codes of Radarr 7.1.2 are accepted except for the three reported.
- Limits of this check: app behaviour comes from public source code and emulated answers, not from running real Radarr or Sonarr. I did not measure whether the 100 MB limit is enough for a movie list with well over 10,000 movies.
- The existing library, plan and arr tests still pass (42 of 42). My scripts are in &lt;workspace&gt;/runde2-core/scratch, and none of my processes is still running.

</details>

<details>
<summary>Plan</summary>

- Coverage: 1500 random rounds with two connections each (113056 items, 30821 searches). Every wanted item was in exactly one search, and nothing switched off, fresh or on target was planned.
- Season searches: they start exactly at the chosen number of open units (one file counts once), tested with limits from 2 to 50, shared files, and two series with the same name.
- Totals: the four reasons plus settled plus upcoming always equal monitored. Every total on the overview equals the list behind it, for each reason and for all together.
- Paging of plan and findings: no gaps and no repeats, as long as the result does not change in between.
- Fresh items: overview, findings and plan always agree, also one millisecond before and after the border, without a date, and with a date in the future.
- Order inside one reason: never searched first, then the oldest search, then the newest release. The order of the app's answer changes nothing, except between two series with the same name and equal dates.
- Days and limits: perDay and perHour times 24 are applied correctly, no day has too many searches, and the last row's day equals the stated number of days. All weights 0 gives an empty plan with 0 days.
- Shares while all reasons are still open: at most 1.5 searches away from the exact share in any stretch, for all tested weights from 1 to 10.
- Concurrency: up to 60 random runs with 60 steps each (create, change, rename, delete, double checks, failing apps). No result of an old address or key was shown, no check stayed open, nothing was stored twice, and a failing app did not affect others.
- Fifty checks of the same app started at once lead to a single reading.
- Abort handling: silent and stalling apps end in time, also under forced garbage collection. Deleting a connection and the total time limit both end a running check. Connecting a silent app answers no\_contact after 10 seconds.
- Counter for failed attempts: 120000 steps against a model gave 32 differences. All seen ones let one attempt through slightly early, by my reasoning at most 10 seconds, because release takes back the newest entry instead of its own. Harmless.
- Very large libraries: 200000 episodes, and one season with 50000 episodes, are planned in under 0.3 seconds without an error.
- API key (the user's question, checked by reading only): the worker database stores keys only encrypted with AES-256-GCM, and no command output has a field for a key. Plain text exists only in key files that the user creates for connections from the configuration. The secret for decrypting lies readable in key/master.key.

</details>

<details>
<summary>Page</summary>

- Method and limits: the real app.js, shared.js and words.js ran in Bun with a small self-written DOM stub against the real web and worker code and the fake Radarr/Sonarr. No real browser and no real screen reader were used; layout was judged from the CSS only. All scripts are in &lt;workspace&gt;/runde2-page/scratch. No project file was changed, and all processes I started have ended.
- API key on the page: after connecting, it was not on the page, not in browser storage and not in the address. The list only says "API-Key hinterlegt". The sentence that it is stored encrypted matches the code in src/worker/connections.ts and vault.ts (read). For connections from a key file the page does not claim encryption.
- Text from Radarr/Sonarr stays text: the demo title with &lt;img onerror&gt; and &lt;script&gt; appears literally in the list. Elements are built from text nodes only, links are built with URLSearchParams, and no text from the apps ends up in an attribute that could run code or lead to an address.
- Every refusal, scan error, hint, event and reason has a German and an English text (checked by script). Only unknown\_host, json\_only, too\_large and invalid\_json have none; the page's own requests do not cause them in normal use, and the general message would appear.
- Every fixed text key used in app.js exists in words.js.
- Typed search with answers in the wrong order: a slow answer for "a" does not replace the later one for "annab" (tested).
- Changing pages with slow answers: the content of the page opened last is right (tested). Only the address and the refresh timer are affected, see findings.
- Session ended elsewhere while a form is open: "Bitte melde dich neu an.", the token is removed and the login page opens (tested). The marker against endless jumping between login page and program holds (read).
- First connection from the empty address and from "Als Nächstes": leads to the overview with the new app (tested).
- Pressing twice: buttons are switched off while a request runs, and a switched-off submit button also blocks Enter in a field (read).
- German singular and plural for movies, episodes, files, searches, days and hints is right apart from the minutes. Small shares read "&lt; 1 %" instead of 0 %.
- The German and English texts say the same in every pair apart from the singular forms reported. The wording for version 0.1 is right: searches are always described as what would happen, and the settings say that real searches come later.
- Labels and structure (read): every field has a label and its hint is linked to it, headings go from h1 to h3 without gaps, colour marks always come with text, and the dialog is named by its heading and closes with Escape.
- When the worker or the program does not answer, each page shows a message and "Noch einmal versuchen" (error view tested with a simulated 502, the rest read).

</details>

<details>
<summary>Documents</summary>

- API key on disk: after connecting through the form, the readable key is in no file of the data folder; it is stored only sealed, at first in worker.db-wal, and the output of the program does not contain it
- README 5: read only. The client has only GET and a fixed list of paths; there is no code that starts a search
- README 9: the program runs without installed packages (tested without node\_modules on Bun 1.4.5)
- README 13-25: 'bun run demo' and 'bun run start' work as written; page address and setup code appear; setup, login and overview answer 200
- README 23: the old setup code is refused after a restart, the new one works
- README 34: the start stops with exit 1 if the key file has a plain path inside the data folder
- README 36: after deleting master.key the page reports key\_unreadable, a new file is created, and entering the key again repairs the connection
- README 42: an unknown RETRIEVARR\_ name stops the start; a stray .env file is ignored
- README 44-52: all seven variables exist, defaults (127.0.0.1, port 7387, data, key/master.key) match the code, and no others are read
- README 54: address plus key file works, numbers 2 to 5 work, RADARR\_API\_KEY is refused without repeating the key
- README 58 and 93: only one listening port, on 127.0.0.1, belongs to the page; the worker has no network port
- README 71: reset-login with the right data folder ends account and sessions, keeps connections and works while the program runs
- README 75-78: limits on same user, Windows rights, missing Docker image and missing second factor are stated correctly
- KONZEPT 22-33: only monitored items, upgrades switched off in the profile, shares 4:3:2:1, weight 0 as off switch, 14 days for new releases
- KONZEPT 49: defaults 5 and 50, maximum 20 and 200, per app, enforced on the server
- KONZEPT 60-67: all four hints and both languages exist
- SK 41: the public Huntarr report lists 20 numbered findings and names 21 in its summary; the numbering of the table matches it
- SK 22, 23: no switch turns the login off; no command returns a key; the page shows only 'hinterlegt'
- SK 67-69: content policy, no CORS, SameSite=Strict, origin check, token for every query and change, only checksums stored, 7 days and 24 hours
- SK 71: same answer for every failed connection, ten failures in ten minutes, no redirects, metadata addresses blocked, also in other spellings
- SK 77-79: AES-256-GCM, bound to connection and address; a changed address in the database makes the key unreadable; a new address needs the key again
- SK 116-129: for rows 1-8, 12-17 and the root check in row 20, the named test files contain tests that fail without the protection
- SK 132: all 74 mistakes built in by dev/prove-tests.ts are noticed (run with one worker)
- SK 137: 30 wrong attempts from six addresses block new logins for about 15 minutes, open sessions continue
- Source comment on system proxies is true: without the protection a request goes to the proxy, with it the worker contacts the app directly
- Baseline: 139 tests pass, 1 is skipped (closing an open data folder, not on Windows)
- NOT checked: 'bun install', type check and 'bun audit' (need the internet), everything on Linux, and the numbers of the real library in KONZEPT 35-48

</details>
