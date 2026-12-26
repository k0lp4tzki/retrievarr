# Prüfen: Kern

[← Alle Prompts](../README.md) · [Bericht dieser Runde](../../docs/pruefberichte/runde-02.md)

| Angabe | Wert |
|---|---|
| Runde | Runde 2: Kern, Plan, Seite, Dokumente |
| Modell | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning-Level | `max` |
| Beginn | 25.12. 22:56 Uhr |
| Laufzeit | 16 min |
| davon Denkzeit | 9 min |
| Antworten / Werkzeugaufrufe | 17 / 56 |
| Ausgabe-Tokens | 106.558 |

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

Your own copy, the ONLY place where you may create or change files: <arbeitsordner>/runde2-core
Put scripts into <arbeitsordner>/runde2-core/scratch and run them with "bun" (there is no node, npx or bunx;
"bun test <name>" runs one test file). dev/fake-arr.ts provides fake Radarr/Sonarr servers, dev/sample.ts
invented libraries, test/app.ts starts the whole program in a temporary folder.
Computer: Windows 10 with Git Bash. Other checks run at the same time: at most two processes at once, single
commands under about a minute, stop everything you start. Use only localhost and only programs you started
yourself. Never contact other hosts in the local network. Public web pages may be read if your topic needs
them, but never send anything about this user, this computer or this project to a website. Do not use
browser-automation or desktop-control tools. Do not publish, commit or message anything.

Topic: does the program judge a library the way Radarr and Sonarr themselves would?
Read src/worker/library.ts, src/worker/arr.ts, src/worker/languages.ts, src/worker/hints.ts,
test/library.test.ts and sections 1 to 3 and 5 of KONZEPT.md. Compare with the real behaviour of Radarr (v5 to
v7) and Sonarr (v4): read their public source code on GitHub (Radarr/Radarr and Sonarr/Sonarr, for example
UpgradableSpecification, UpgradeAllowedSpecification, CustomFormatAllowedByProfileSpecification,
QualityCutoffNotMet in MovieFileResource and EpisodeFileResource, MovieResource and EpisodeResource fields
such as isAvailable, lastSearchTime, customFormatScore, the moviefile endpoint with several movieId
parameters, minUpgradeFormatScore, cutoff ids of quality groups) and their API descriptions.
Questions: Is any class (violates, missing, quality, score, nothing) assigned to an item for which the app
would decide differently, including when upgrades are off, when the score target is lower than the minimum,
when a file has quality cutoff met but the minimum score missed, propers/repacks, unmonitored seasons or
series, specials (season 0), multi-episode files, movies in cinemas, missing dates? Can a field be absent or
null in some supported version, so that the strict shapes refuse a whole library? Which version of the apps
would be refused completely? Are the language codes and names in languages.ts right and complete enough that
the hint "stored language has no audio track" never makes a false claim? Is anything counted twice or lost?
Only report differences with a concrete case. Say which app version and which source file proves it.

Be thorough and adversarial, but report only what you can support with a concrete case. An empty list is a
good result if nothing is wrong. Aim to finish within about 12 minutes.
```
