# Round 24: the distance between searches in the settings

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: the settings page with its tests, and whether everything that is claimed about the distance is true.

|  |  |
|---|---|
| Start | Dec 29, 09:10 (CET) |
| Duration | 29 min |
| Findings | 5, of which 5 were justified |
| Agents | 4, 0:43 h in total |
| Reasoning | level xhigh, 0:06 h of pure thinking time |
| Tool calls | 109 |
| Prompts | [prompts/round-24](../../prompts/round-24/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Settings page

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Every keystroke in any settings field makes all five live texts report a change, although nothing changed | medium | confirmed as **low** |
| 2 | The pace jumps to the right edge as soon as it wraps | low | confirmed |
| 3 | No test notices a wrong English pace | low | confirmed |

<details>
<summary><b>1.</b> Every keystroke in any settings field makes all five live texts report a change, although nothing changed</summary>

**Place:** src/web/public/app.js:1119

**What happens:** Someone with a screen reader types 60 into "Suchen in 24 Stunden" (or changes downloads, free space, days, episodes). update() now runs for every input of the form and writes textContent of all four shares and the pace each time. An &lt;output&gt; is a polite, atomic live region, and Chromium replaces the text node even if the text is the same. So each key reports "40 %", "30 %", "20 %", "10 %" and "eine alle 12 Minuten" as changed, and a screen reader may read them all out over what is being typed. Before this change, these fields reported nothing.

**Evidence:** Recorded EVENT\_OBJECT\_LIVEREGIONCHANGED (0x8019) of an own invisible Edge while typing 6 and 0 into field-perDay, then 7 into field-perHour. New page: five events per key, 15 in all. Old page (diff reversed): none. Copy with a comparison before writing: exactly one, for the pace when it really changed. In Chromium 156 a MutationObserver shows the same: one key in field-minFree gives five childList records with identical old and new text ("40 %" to "40 %" and so on). No real screen reader was run.

**Suggestion:** Write only what has changed, as tick() in charts.js line 49 already does: const say = (node, text) =&gt; { if (node.textContent !== text) node.textContent = text; }; and use it for the shares and the pace in update(). With this, the settings tests in page.test.ts and the two matching tests in states.test.ts still pass, and the text that the new prove-tests entry replaces stays the same.

**Second opinion (confirmed as low):** Reproduced with the demo and an own headless Edge 159. One key in field-minFree or field-perDay gives five childList records with identical old and new text. A key in field-perHour gives one real change plus the four unchanged shares. This is not caused by the MutationObserver: in a separate run without one, a WinEvent hook recorded five 0x8019 (EVENT\_OBJECT\_LIVEREGIONCHANGED) for one key in field-minFree. By the code, the fields outside the shares triggered nothing before this change. A key in one share already rewrote all four shares.

Medium is exaggerated, for three reasons. Nothing breaks and nothing is visible, only screen readers are concerned, and not all of them. NVDA's source (ia2LiveRegions.cpp) does not handle 0x8019, and it ignores show events when the parent exposes text. With unchanged text, Edge sent no IA2 'text inserted' event for the outputs. So NVDA with Edge or Chrome most likely stays silent for unchanged texts. Other cases probably do read them out. Firefox deliberately does not reuse the text node while its accessibility service runs (FragmentOrElement::SetTextContentInternal), so NVDA with Firefox is a candidate, and so are screen readers that follow the live region event itself. No real screen reader was run, by the reporter or by me, so this part is inferred from source. The fix is tiny and worth doing, because otherwise the useful pace can be announced together with four unrelated percentages.

**Suggestion of the second opinion:** The proposed fix is right and I found no simpler one: write only if the text differs, as tick() in charts.js does. In settings(): const say = (node, text) =&gt; { if (node.textContent !== text) node.textContent = text; }; and use it for the shares and the pace in update(). Tried in my copy: no DOM record and no live region event for minFree, no DOM record for perDay, and exactly one of each for perHour. states.test.ts (47), page.test.ts (19) and both type checks pass. The text that the prove-tests entry replaces (isAllowed ? t('pace', perHour) : '') stays the same.

</details>

<details>
<summary><b>2.</b> The pace jumps to the right edge as soon as it wraps</summary>

**Place:** src/web/public/style.css:1178

**What happens:** The rule output { text-align: right } was made for the column of the shares and now also applies to the pace. With text enlarged to 200 % (for example text-only zoom), "etwa eine alle 9 Minuten" needs two lines. They then stand at the right edge, away from the field, while label, input and hint are on the left. This happens in an ordinary window of 1100 pixels and also at 320 pixels.

**Evidence:** Simulated with a root font size of 32px. At 1100 pixels the field is 337 wide and the output becomes 337x96, at 320 pixels it is 254x96. Screenshots at both widths show the two lines aligned right. At normal text size it does not happen (172 pixels wide, 254 available at 320).

**Suggestion:** Move text-align: right from output to .shares output, or add .beside output { text-align: left; }.

**Second opinion (confirmed):** Reproduced in headless Edge with 'etwa eine alle 9 Minuten'. With a root font size of 32px at 1100 pixels, the output takes the full field width (305 to 643) and its two lines start at 424 and 524, while label, input and hint start at 305. The screenshot shows it clearly out of line. The same happens at 320 pixels from a root size of 24px (lines start at 108 and 183 instead of 33), and at 320 and 360 pixels with 32px. At 16px it does not happen, not even at 280 pixels, and at 320 pixels with 20px it still fits on one line. So it only affects people who enlarge the text alone or set a large default font in the browser. Ordinary page zoom should hardly trigger it, because the layout narrows but the text still fits. It is purely cosmetic: nothing is cut off and there is no horizontal scrolling. The cause is as described: the bare output rule was written for the column of the shares.

**Suggestion of the second opinion:** Move text-align: right out of the general output rule into .shares output { text-align: right; }. That is better than a counter-rule for .beside, because the alignment belongs only to that column. Tried in my copy: both lines then start at the left edge of the field at every size where the text wraps, and the one-line positions are unchanged.

</details>

<details>
<summary><b>3.</b> No test notices a wrong English pace</summary>

**Place:** test/states.test.ts:544

**What happens:** The calculation is written out separately in the German and the English text, but both new tests look only at the German one. If the English text used the wrong number, the page would say "one every 4 minutes" for 4 searches per hour, in place of 15. That is exactly the number the guide recommends for such sites, and the user who asked writes English.

**Evidence:** In my copy I changed the English text in words.js to `one every ${perHour} minutes`. All 47 tests of states.test.ts still passed. The new test in page.test.ts opens the page in German only. The current English text is correct, checked in the browser for 0 to 21.

**Suggestion:** In the test 'every code has its own text in both languages', where the English page is already open, add for example expect(english.t('pace', 4)).toBe('one every 15 minutes') and expect(english.t('pace', 7)).toBe('about one every 9 minutes').

**Second opinion (confirmed):** Reproduced: with the English text changed to `one every ${perHour} minutes`, all 47 tests of states.test.ts and all 19 of page.test.ts still pass. The new test in states.test.ts reads only german.t, and the one in page.test.ts opens the German page. The test 'every code has its own text in both languages' does not notice it either. The prove-tests entries change only the shared helper apart(), so they do not reveal the gap. It is a gap in the tests, not a fault: the current English text is correct, and because the calculation sits in apart(), only a mistake in the English template itself could slip through. It is still worth one line, since the English sentence is the one the person who asked will read.

**Suggestion of the second opinion:** One line in 'every code has its own text in both languages', next to the other English expectations: expect(\[4, 7\].map((perHour) =&gt; english.t('pace', perHour))).toEqual(\['one every 15 minutes', 'about one every 9 minutes'\]); It covers the exact and the rounded form. Tried in my copy with the correct text: it passes, and so does the type check. By its expected values it would fail for the changed English text ('one every 4 minutes'), but I did not run that combination. An entry in dev/prove-tests.ts for the English template would prove it.

</details>

## Claims and clock

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | The rounded pace can promise a longer distance than the worker keeps, so someone with a site limit can pick a number that is too high | low | confirmed |
| 2 | The guide names only Radarr and Sonarr as counted separately, but every connected app is, also a second Radarr | low | confirmed |

<details>
<summary><b>1.</b> The rounded pace can promise a longer distance than the worker keeps, so someone with a site limit can pick a number that is too high</summary>

**Place:** src/web/public/words.js:93

**What happens:** A site allows 3 searches in 15 minutes, so someone needs one every 5 minutes. In the settings, 12 shows "one every 5 minutes" and 13 shows "about one every 5 minutes". They take 13. The worker then starts 4 searches within 15 minutes (at 0:00, 4:45, 9:30 and 14:15). The text also names more than the real distance for 7 (says 9, is 8:34), 8 (says 8, is 7:30), 9, 16 and 17 (says 4, is 3:32). The word "about" does not say that the error goes in the unsafe direction, and the new point in the guide sends exactly these users to this text.

**Evidence:** t('pace', n) from words.js printed: 7 -&gt; about one every 9 minutes, 8 -&gt; about one every 8 minutes, 12 -&gt; one every 5 minutes, 13 -&gt; about one every 5 minutes, 17 -&gt; about one every 4 minutes. The real Searcher with a step every 15 s and 13 per hour had gaps of 285 s and up to 4 searches in 15 minutes, while a distance of 5 minutes allows 3. Of all limits tried from 5 to 20, only 13 exceeded the number that the text implies for 15 minutes. For 7 per hour the text is imprecise, but the count per 15 minutes stays 2 either way.

**Suggestion:** Never round up. Either use Math.floor and say "at least 8 minutes apart" ("mindestens 8 Minuten Abstand"), which is always true and matches the "at least 15 minutes" in the guide, or show the seconds ("one every 8 min 34 s"). Then adapt the expectations in test/states.test.ts (line 548) and test/page.test.ts, and the entry in dev/prove-tests.ts (line 539) that treats Math.floor as the mistake.

**Second opinion (confirmed):** Reproduced with the real Searcher, stepping every 15 s for 2 simulated hours at each limit from 1 to 20. With 13 per hour the gaps are 285 s and there are up to 4 searches in 15 minutes, while the text says 'about one every 5 minutes', which implies 3. The displayed distance is also longer than the real one for 7 (says 9 min, gap 525 s), 8 (says 8, gap 450 s), 9 (says 7, gap 405 s), 16 and 17 (both say 4, gap 225 s). The impact is at the very bottom of 'low'. Of all limits from 1 to 20, only 13 exceeds the count that the text implies for 15 minutes, and by one search. The text says 'about', and 12 shows exactly 5 minutes without it. The guide also says that one search can cause several requests and that the apps add their own, so nobody can plan to that precision. It is still worth fixing: this text exists for people with a site limit, it errs in the unsafe direction, and the fix is a few words.

**Suggestion of the second opinion:** Keep the wording the user asked for ('eine alle 15 Minuten') for exact values, and change only the inexact ones: Math.round to Math.floor in apart(), 'etwa ' to 'höchstens ', and 'about ' to 'at most '. 7 then shows 'höchstens eine alle 8 Minuten' / 'at most one every 8 minutes'. That is always true, because the real gap is never shorter than 60/perHour. Showing seconds or rewording everything to 'mindestens ... Abstand' is not needed. Adapt test/states.test.ts line 548 (Math.floor, 'höchstens '), test/page.test.ts line 196 ('höchstens eine alle 8 Minuten'), and swap Math.floor and Math.round in the entry in dev/prove-tests.ts. I tried the changes to words.js and the two tests in my own folder: test/states.test.ts and test/page.test.ts pass. I did not run the swapped prove-tests entry, and did not look at the slightly longer German text at 320 pixels.

</details>

<details>
<summary><b>2.</b> The guide names only Radarr and Sonarr as counted separately, but every connected app is, also a second Radarr</summary>

**Place:** README.md:94

**What happens:** Someone has two Radarrs (for example one for 4K) and one Sonarr, all using the same site, and sets 4 per hour. From "Radarr and Sonarr are counted separately" they expect at most 2 searches in 15 minutes. There are 3, because each connection has its own count. The sentence is not false, but this paragraph is the one place where the reader works out the total for a site.

**Evidence:** The existing test "count separately for each app" in test/searcher.test.ts connects two Radarrs, and both search at the same moment, each with used { hour: 1, day: 1 }. searchTimes in src/worker/store.ts counts by connection. CONCEPT.md line 100 names several instances of each app as supported.

**Suggestion:** Replace the sentence with something like: "Every connected app is counted separately, also a second Radarr or Sonarr."

**Second opinion (confirmed):** Confirmed. searchTimes in src/worker/store.ts filters by connection, and #sent in the searcher is kept per connection. In my run with 4 per hour, two connected Radarrs both searched at the same moment, each with used { hour: 1, day: 1 }. Several instances of each app are supported (CONCEPT.md line 100), and a second Radarr for 4K is a common setup. The sentence is not false, and 'the same app' just before it can be read correctly. But the guide never says that a second Radarr has its own count, and this is the paragraph where someone works out the total for a site. Naming only the two programs suggests one count per program, which leads to a total that is too low. It is a gap in the wording, not a fault in the program.

**Suggestion of the second opinion:** Replace the sentence 'Radarr and Sonarr are counted separately.' with one that also names the consequence, for example: 'Each connected app has a count of its own, also a second Radarr, so two apps together can search twice as often.' Only README.md line 94 needs to change, no code.

</details>

## What was checked, even without a finding

<details>
<summary>Settings page</summary>

I ran the real page (r2 files, made-up local answers) in Chromium 156 and typed with real key events.

Input: "1e1" gives 6 minutes, "05" gives 12, " 4" and "4.0" give 15. "4,5", "-3", an empty field and a 23-digit number give no text. Arrow keys follow and stop at 20. All values 0 to 21 were checked in English.

Following the field: the distance and the shares are right after saving, after a save error, after typing following an error, after "Voreinstellung einsetzen", and when the page is opened again. "Gespeichert." and errors disappear on the next input as before. Moving the listener loses nothing, but it does repeat live messages (finding 1).

Layout: measured at 320, 1040 and 1100 pixels, with normal text and with doubled text at 320 and 1100. Nothing overflows. The class name "beside" occurs only once in the style sheet and in shared.js, so it does not collide.

Accessibility: I read the accessibility tree and recorded the Windows accessibility events of an invisible Edge with its own profile, for the old page, the new page and a corrected copy. No real screen reader was run. The output comes right after the input in reading order and is a polite live region. It is not part of the field's description (only the hint is), so someone who tabs to the field hears the distance only after changing the number. The four shares already work that way, so I do not list it as a finding.

Tests: page.test.ts (19) and states.test.ts (47) pass in my copy. I saw no way for the two new tests to fail by chance: after go() the page test runs without waiting, and the states test only calculates. I did not run dev/prove-tests.ts again, and Firefox and Safari were not tried.

</details>

<details>
<summary>Claims and clock</summary>

All runs used the real Searcher, WorkerStore and stand-in app in my own folder. I changed copies of files there, restored them afterwards, and touched nothing in r2.

DISTANCE BETWEEN SEARCHES
I drove the searcher with a clock of my own: a step every 15 s, the time since start exact, rounded down or rounded up to whole seconds, and random fractions. I recorded the true time of every POST at the app.
- Plain runs with 1, 4, 5, 7, 13 and 20 per hour never came closer than HOUR / perHour. The shortest gaps were 901.0 s with 4 per hour and 180.1 s with 20 per hour.
- Random runs of several simulated hours covered: limit changes including 1 to 20 and back, restarts, clock jumps of up to 3 hours, refusals with 400/401/503/500, lost answers, no indexer, emergency stop and resume, and all of these together without a restart or without a jump. About 2000 searches, none too close.
- The only shorter gap came from the clock being set forward AND a restart within the pause: 60 s with 4 per hour. This is old behaviour, needs both events, and SECURITY-CONCEPT.md line 195 already names the family of cases (as one more daily limit). I do not report it.
- From reading only: with whole seconds and a slow name lookup before the first search, the gap could be under one second short. After a restart it could be short by the length of that lookup, because the stored date is taken before it (30 s at most). Irrelevant in practice.
- The distance is measured from start to start. With a search that takes 14 minutes in the app, the next one started 1 minute after the end of the first.
- The same app under two addresses is refused by address and by key (read in connections.ts). Two different Radarrs each have their own count (existing test).
- "One search can cause several requests" is right: Radarr's Newznab request generator on GitHub makes pages and one set per title.

THE CORRECTED TEST
The explanation is right. Bun 1.4.5 returns sysinfo().uptime unchanged on Linux. The kernel (kernel/sys.c) rounds it UP, not down, but the possible error is the same: less than one second either way. #shownSlot combines the offset from its first look with the whole second of the search, so the date can be 0 to just under 1 s late.
- I imitated this with a controlled phase, rounding up and down. The date was up to 926 ms late and up to 647 ms over 12 minutes at the assertion. The old assertion failed the same way as on GitHub (received 720552), the new one always passed.
- The test sleeps 200 ms after the search, so the excess stays below about 800 ms. One second is always enough, and the comment is correct.

OTHER PLACES WITH WHOLE SECONDS
os.uptime is used only in searcher.ts. With the imitated Linux clock in the whole program, two phases each, these passed: switches, controls, page, flow, robust, races. With whole seconds in test/stage.ts, all of searcher.test.ts passed, and so did eight of the nine clock tests in trouble.test.ts plus the one about a lost answer. I did not run the rest of trouble.test.ts to its end with that clock (over a minute), nor the other test files. I found no other wrong result by chance.

</details>
