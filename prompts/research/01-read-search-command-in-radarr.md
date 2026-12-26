# Read: Search command in Radarr

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:39 (CET) |
| Runtime | 18 min |
| of which thinking | 8 min |
| Answers / tool calls | 42 / 63 |
| Output tokens | 106,638 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You read PUBLIC SOURCE CODE on GitHub and report facts. Repositories: Radarr/Radarr and Sonarr/Sonarr (C#).
How to read: "curl -s https://raw.githubusercontent.com/<owner>/<repo>/<tag or branch>/<path>" piped through
sed/grep in Bash, or WebFetch. For finding files: "curl -s
https://api.github.com/repos/<owner>/<repo>/git/trees/<tag>?recursive=1" (rate limit about 60 calls an hour
for everybody together on this machine, so call the API as rarely as possible and prefer raw files), tags:
"git ls-remote --tags https://github.com/<owner>/<repo>.git" (no rate limit).
Only reading. Do not contact any other host, do not create files except inside <workspace>/recherche (create
it if you need it), never write anything elsewhere, never touch a running Radarr or Sonarr, and put no
personal details into any request.
Versions that matter, for each app two of them:
- Radarr: the oldest supported one is 5.10.4 (take the tag v5.10.4.*), and the newest release tag you find
  (v6.* or v7.*; the installation in question is <version> if such a tag exists).
- Sonarr: the oldest supported one is 4.0.10 (take the tag v4.0.10.*), and the newest v4.0.* release tag (the
  installation in question is <version> if such a tag exists).
If a tag does not exist, say so plainly and use the closest one or the default branch, and name what you used.
Report what the code DOES, not what documentation or memory says. Every fact needs the file and the tag you
read it in, plus a very short quote (one line at most) as evidence. If something cannot be settled from the
source, say "open" instead of guessing.

Why this is needed: a small self-hosted tool will send exactly three commands through POST /api/v3/command:
MoviesSearch (Radarr), EpisodeSearch and SeasonSearch (Sonarr). It has to know exactly what these do, how to
see their outcome, and what to look at before sending one (item still monitored and open, already in the
queue, queue full, disk full, app reporting trouble with indexers or download clients).

Topic: the command MoviesSearch in Radarr from the request to the result.
Files to start with (paths may differ between versions): src/Radarr.Api.V3/Commands/CommandController.cs and
CommandResource.cs, src/NzbDrone.Core/Messaging/Commands/ (Command, CommandQueueManager, CommandQueue,
CommandExecutor, CommandModel, CommandRepository, CommandEqualityComparer, CommandTrigger, CommandStatus,
CommandResult), src/NzbDrone.Core/IndexerSearch/ (MoviesSearchCommand, MovieSearchService,
ReleaseSearchService), src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs,
src/NzbDrone.Core/ProgressMessaging/, src/NzbDrone.Core/Housekeeping/.
Questions:
1. Exact JSON body for a search of one movie; how the name is matched to the command class (case, suffix),
   what happens with unknown names or extra fields; status code and body of the answer (which fields; is the
   id a number; is the body with its ids echoed).
2. Which trigger and priority a command from the API gets, and whether anything (User-Agent,
   sendUpdatesToClient, a field in the body such as "trigger") can change that from outside.
3. What happens if an equal command is already queued or running: is there an error, or is the existing
   command returned? What counts as equal?
4. How many commands run at the same time, and whether MoviesSearch is exclusive, long running or blocked by
   others.
5. What MovieSearchService does for each id: is an UNMONITORED movie searched when the command comes from the
   API? Is a movie searched that is not available yet, or that already meets its cutoff? What if the id does
   not exist any more (command failed? nothing?).
6. When and where lastSearchTime of the movie is written (before or after asking the indexers, also if every
   indexer failed or none exists, also for interactive searches).
7. Which texts end up in the "message" field of the command, and exactly which text tells how many releases
   were grabbed at the end (exact format string, singular/plural). Does the message stay after the command has
   ended? What do "status" and "result" say after success, after an exception, after a restart of the app in
   the middle (orphaned/aborted)?
8. How long GET /api/v3/command/{id} still finds a finished command (memory and database, trimming), and what
   it answers when it is gone.
9. Whether a queued or running command can be cancelled through the API (DELETE /api/v3/command/{id}), and
   what that really stops.
10. What happens to the search if no indexer has automatic search enabled or all are temporarily disabled
    because of errors: does the command still end successfully with 0 reports?

Answer every question with its own entry in "facts" (more than one if the two versions or apps differ). Be
exact with names, format strings and values: the tool is built from your answers.
```
