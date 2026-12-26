# Verify: Search command in Radarr

[← All prompts](../README.md) · [Report](../../docs/reports/research.md)

|  |  |
|---|---|
| Part of | Research: how Radarr and Sonarr carry out search commands |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:57 (CET) |
| Runtime | 28 min |
| of which thinking | 14 min |
| Answers / tool calls | 51 / 133 |
| Output tokens | 164,192 |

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

Someone else has read the source on this topic:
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

Their report:
{"facts":[{"question":"1a - request body and how the name is matched","answer":"POST /api/v3/command with
header Content-Type: application/json and body {\"name\":\"MoviesSearch\",\"movieIds\":[123]}. The wanted type
is found by taking every class derived from Command, removing the text \"Command\" from the class name and
comparing the rest with the sent name WITHOUT regard to case (InvariantCultureIgnoreCase). So \"MoviesSearch\"
and \"moviessearch\" both work; \"MoviesSearchCommand\" (with suffix) does NOT match. The only own field of
the command is movieIds (List<int>). Field names are case-insensitive. The ids must be JSON numbers; strings
such as [\"123\"] or another wrong type make the second parse fail (JsonException, HTTP 500). The body is
parsed twice: first as CommandResource, then the raw body again as
MoviesSearchCommand.","app":"radarr","oldest":"same","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandController.cs
(StartCommand); src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs;
src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs","evidence":".Equals(commandResource.Name,
StringComparison.InvariantCultureIgnoreCase));"},{"question":"1b - unknown name, unknown or missing fields,
other errors","answer":"Unknown name (also a name with the suffix \"Command\"): .Single(...) throws
InvalidOperationException, which the error pipeline does not map, so HTTP 500 (not 400 or 404) with
{\"message\":\"Sequence contains no matching element\",\"description\":\"<full exception text>\"} (the message
text comes from .NET). Missing or blank name: validator NotBlank, HTTP 400 with a JSON ARRAY of validation
errors (not an object). Unknown extra fields are ignored. Empty or invalid JSON, or an invalid value for a
known field of the resource (e.g. \"trigger\":\"abc\"): HTTP 400 from the framework. movieIds missing or null:
HTTP 201, but the command then ends as failed. movieIds []: HTTP 201 and the command ends with \"Completed
search for 0 movies. 0 reports downloaded.\". The ids are NOT checked when the command is sent. While the app
is still starting: HTTP 503 with {\"errorMessage\":\"Radarr is starting up, please try again later\"} (field
errorMessage, not message).","app":"radarr","oldest":"same (RadarrErrorPipeline.cs, ErrorModel.cs and
StartingUpMiddleware.cs are
byte-identical)","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandController.cs
(constructor, StartCommand); src/Radarr.Http/ErrorManagement/RadarrErrorPipeline.cs (HandleException);
src/Radarr.Http/Middleware/StartingUpMiddleware.cs","evidence":"var statusCode =
HttpStatusCode.InternalServerError;"},{"question":"1c - status code and JSON body of the
answer","answer":"HTTP 201 Created, with a Location header to the GET by id, also when an equal command
already existed (see 3). Body = CommandResource: id (JSON number, int32), name (\"MoviesSearch\"), commandName
(\"Movies Search\"), message, body, priority (\"normal\"), status (\"queued\", may already be \"started\"),
result (\"unknown\"), queued, started, ended, duration, exception, trigger (\"manual\"), clientUserAgent,
stateChangeTime, sendUpdatesToClient, updateScheduledTask, lastExecutionTime. Null fields are left out
completely, so there is no \"message\", \"started\", \"ended\", \"duration\" or \"exception\" at first. The
ids are echoed in body.movieIds (inside the nested object \"body\"; there is no movieIds on the top level).
Enums are camelCase strings. Dates are UTC in the form yyyy-MM-ddTHH:mm:ssZ (whole seconds); duration is a
TimeSpan string.","app":"radarr","oldest":"same result for the client; 5.10.4 builds it with
CreatedAtAction(...), 7.1.2 with TypedResults.Created(...). The bundled openapi.json of 5.10.4 says 200 for
this POST, but the code answers 201; the openapi.json of 7.1.2 says
201","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandController.cs (StartCommand);
src/Radarr.Api.V3/Commands/CommandResource.cs (CommandResource, CommandResourceMapper.ToResource);
src/Radarr.Http/REST/RestController.cs (Created); STJson.cs;
src/Radarr.Api.V3/openapi.json","evidence":"return Created(trackedCommand.Id);"},{"question":"1d - a field
named \"body\" in the request (versions differ)","answer":"Never send a top-level field \"body\", for example
by posting back a command resource that was received earlier. 7.1.2: Body has an internal setter, so the field
is ignored. 5.10.4: Body has a public setter and the class Command has a JSON converter whose Read calls the
deserializer for the same type again, which by the code means endless recursion and probably a crash of the
Radarr process (derived from the code, not tried).","app":"radarr","oldest":"different: v5.10.4.9218 has
\"public Command Body { get; set; }\" (dangerous); v6.4.4.10685 still has it; v7.0.0.10815 and later checked
tags have the internal setter","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandResource.cs
(CommandResource.Body); src/NzbDrone.Common/Serializer/System.Text.Json/PolymorphicWriteOnlyJsonConverter.cs
(Read); src/NzbDrone.Core/Messaging/Commands/Command.cs","evidence":"public Command Body { get; internal set;
}"},{"question":"2 - trigger and priority, and what can change them","answer":"A MoviesSearch sent through the
API always gets trigger Manual (\"manual\") and priority Normal (\"normal\"); only ManualImportCommand gets
High. Nothing in the request changes that: \"trigger\", \"priority\", \"status\" and so on in the body have no
effect, because the controller passes CommandTrigger.Manual to Push and the value in the command is
overwritten. \"sendUpdatesToClient\": false has no effect either (MoviesSearchCommand always returns true, so
progress messages are always recorded). The normal User-Agent header has no influence and is not recorded: the
code reads a header literally named \"UserAgent\" (no hyphen) and only shows it as clientUserAgent. A tool can
send an additional header \"UserAgent: <name>\" to mark its own commands; a value starting with
\"Mozilla/5.0\" is shown as null.","app":"radarr","oldest":"same effect; in 5.10.4 the controller itself sets
command.Trigger = CommandTrigger.Manual, in 7.1.2 Push does it (command.Trigger =
trigger)","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandController.cs (StartCommand);
src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Push);
src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs","evidence":"var trackedCommand =
_commandQueueManager.Push(command, priority, CommandTrigger.Manual);"},{"question":"3a - equal command already
queued or running","answer":"No error and no second command: Push looks (under a lock) for a QUEUED or STARTED
command with the same name and an equal body and returns that existing one. The HTTP answer is still 201 with
the id of the existing command (status may already be \"started\"). Equal means: same command type and the
same values in all properties that are not declared in the base class Command. For MoviesSearch that is
movieIds, compared as a SET (order and repeated ids do not matter). Trigger, priority and user agent are not
compared. [1] and [1,2] are not equal, so both run. Commands that have ended do not count: the same search can
be started again at once, there is no cool-down in Radarr.","app":"radarr","oldest":"same
(CommandEqualityComparer.cs byte-identical, same logic in
Push)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Push,
QueuedOrStarted); src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs (Equals)","evidence":"var
existing = existingCommands.FirstOrDefault(c => CommandEqualityComparer.Instance.Equals(c.Body,
command));"},{"question":"3b - the existing command can be one that Radarr started itself","answer":"Radarr
pushes the same command itself: after a failed download (if automatic redownload is on) and after adding a
movie with \"search for movie\". Those have trigger \"unspecified\", not \"manual\". If the tool sends the
same id while such a command is queued or running, it gets that command back, with trigger \"unspecified\".
For it the filter from 5a is active: an unmonitored or not yet available movie is dropped and the end text is
\"Completed search for 0 movies. 0 reports downloaded.\". So the tool should check \"trigger\" and \"queued\"
in the answer to see whether the command is its own.","app":"radarr","oldest":"same (both files
byte-identical)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs
(Handle(DownloadFailedEvent)); src/NzbDrone.Core/Movies/MovieScannedHandler.cs (HandleScanEvents);
CommandQueueManager.cs (Push, default trigger Unspecified)","evidence":"_commandQueueManager.Push(new
MoviesSearchCommand { MovieIds = new List<int> { message.MovieId } });"},{"question":"4a - how many commands
run at the same time","answer":"Three by default. The constant THREAD_LIMIT is 2 and can be changed with the
environment variable THREAD_LIMIT (clamped to 2..10), but the loop starts one thread more than the limit: 3 by
default, 3 to 11 in general. The log line \"Starting 2 threads for tasks.\" shows the limit, not the real
number. All commands (searches, imports, refreshes, housekeeping) share these
threads.","app":"radarr","oldest":"same (CommandExecutor.cs
byte-identical)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs
(Handle(ApplicationStartedEvent))","evidence":"for (var i = 0; i < threadLimit + 1; i++)"},{"question":"4b -
is MoviesSearch exclusive, long running or blocked","answer":"MoviesSearchCommand overrides none of
RequiresDiskAccess, IsExclusive, IsTypeExclusive, IsLongRunning, so all are false and several MoviesSearch
commands run in parallel. The next command is chosen by priority (descending), then by queue time. A
MoviesSearch waits only if (1) all threads are busy, (2) an exclusive command is running, or (3) an exclusive
command that ranks ahead of it is waiting for the running ones to finish (not while a long-running command
runs, then exclusive ones are skipped). Exclusive in 7.1.2 are ApplicationUpdateCommand and
HousekeepingCommand (daily, low priority). A running search in turn holds back exclusive commands, and three
parallel searches occupy all threads, so imports and download monitoring have to
wait.","app":"radarr","oldest":"different in one point: in v5.10.4.9218 only ApplicationUpdateCommand is
exclusive; HousekeepingCommand is exclusive in v7.1.1.11035 and v7.1.2.11103, not yet in v7.1.0.10948. Queue
logic byte-identical","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueue.cs
(TryGet); src/NzbDrone.Core/Messaging/Commands/Command.cs;
src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs;
src/NzbDrone.Core/Housekeeping/HousekeepingCommand.cs","evidence":"var localItem =
queuedCommands.OrderByDescending(c => c.Priority)"},{"question":"5a - movie not monitored or not yet
available","answer":"It is searched and can be downloaded. The filter is (monitored AND available) OR
user-invoked, and user-invoked means trigger == Manual, which every API command has. The later release checks
also let it pass: MonitoredMovieSpecification, AvailabilitySpecification and DelaySpecification (delay
profile) accept at once for a user-invoked search. Radarr therefore gives no protection here; the tool must
check monitored and isAvailable itself directly before sending.","app":"radarr","oldest":"same; 7.1.2
additionally skips PendingSpecification for a user-invoked
search","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (class
MovieSearchService, Execute(MoviesSearchCommand));
src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredMovieSpecification.cs,
AvailabilitySpecification.cs, DelaySpecification.cs","evidence":".Where(m => (m.Monitored && m.IsAvailable())
|| userInvokedSearch)"},{"question":"5b - cutoff already met, already in the queue, disk
full","answer":"Execute(MoviesSearchCommand) checks neither cutoff nor queue nor disk space; only
MissingMoviesSearch and CutoffUnmetMoviesSearch leave out movies that are in the queue. The indexers are
always asked. Afterwards each release is judged: UpgradeDiskSpecification rejects with \"Existing file meets
cutoff: ...\" when the existing file meets the cutoff, except that a better revision (proper/repack) of the
same quality can still be accepted. QueueSpecification rejects only releases that are not better than the
queued one, so a movie that is already downloading can get a second download. FreeSpaceSpecification rejects
releases that do not fit, unless the free space check is switched off in the settings. In all these cases the
command still ends as completed.","app":"radarr","oldest":"same for this purpose; 7.1.2 adds a separate
rejection when the quality profile does not allow upgrades, and handles a missing folder in the free space
check","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (Execute
methods); src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs, QueueSpecification.cs,
FreeSpaceSpecification.cs, UpgradableSpecification.cs (QualityCutoffNotMet)","evidence":"var missing =
movies.Where(e => !queue.Contains(e.Id)).ToList();"},{"question":"5c - an id that no longer
exists","answer":"The POST still answers 201. Then the number of rows found must equal the number of ids sent,
otherwise an ApplicationException is thrown and the WHOLE command fails, also for the valid ids: status
\"failed\", message \"Failed\", exception contains \"Expected query to return 1 rows but returned 0\". Nothing
is searched. The same happens with a repeated id such as [5,5]. With several valid ids they are processed one
after the other, ordered by lastSearchTime (never searched first). If the search for one movie throws later
on, that is only written to the log (\"Unable to search for movie: [id]\") and the command goes on and still
ends as
completed.","app":"radarr","oldest":"same","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Datastore/BasicRepository.cs
(Get(IEnumerable<int> ids)); src/NzbDrone.Core/Movies/MovieService.cs (GetMovies);
src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (SearchForBulkMovies)","evidence":"throw new
ApplicationException($\"Expected query to return {ids.Count()} rows but returned
{result.Count}\");"},{"question":"6 - when and where lastSearchTime is written","answer":"In
ReleaseSearchService.Dispatch, AFTER all indexers have answered (await Task.WhenAll) and BEFORE the releases
are judged and grabbed, and only if at least one indexer was active for this search (automatic search enabled,
valid settings, not temporarily blocked, no tags or a tag in common with the movie). All indexers failed:
still written, because errors are caught per indexer and count as an empty result. No active indexer: NOT
written, the old value stays. Interactive search (GET /api/v3/release?movieId=) uses the same method and also
writes it. Only this one column is updated. The API shows it as lastSearchTime in the movie resource in both
versions.","app":"radarr","oldest":"same (ReleaseSearchService.cs byte-identical; lastSearchTime is present in
MovieResource)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
(Dispatch, DispatchIndexer); src/NzbDrone.Core/Movies/MovieService.cs (UpdateLastSearchTime);
src/Radarr.Api.V3/Movies/MovieResource.cs","evidence":"// Update the last search time for movie if at least 1
indexer was searched."},{"question":"7a - texts in \"message\" and the exact end text","answer":"While queued
there is no message. Then, for one movie, in this order: \"Performing search for 1 movies\"; \"Searching
indexers for [Title]. N active indexers\"; \"Total of N reports were found for [Title] from N indexers\";
\"Processing N releases\" or \"No results found\"; \"Processing release X/N\"; if something was grabbed
\"Report for <title> (<year>) sent to <client> from indexer <indexer>. ...\"; at the end \"Completed search
for {0} movies. {1} reports downloaded.\" with {0} = number of movies and {1} = number of grabbed releases.
There is no singular form (\"Completed search for 1 movies. 1 reports downloaded.\") and the text is not
translated. Regex: ^Completed search for (\\d+) movies\\. (\\d+) reports downloaded\\.$ . At most one release
is grabbed per movie, so with one id the second number is 0 or 1. \"Downloaded\" means handed to the download
client, not finished.","app":"radarr","oldest":"same texts (5.10.4 formats with string.Format, 7.1.2 passes
the template to NLog, which formats numbered placeholders the same
way)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs
(SearchForBulkMovies); ReleaseSearchService.cs (Dispatch);
src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs; src/NzbDrone.Core/Download/DownloadService.cs;
src/NzbDrone.Core/ProgressMessaging/ProgressMessageTarget.cs","evidence":"_logger.ProgressInfo(\"Completed
search for {0} movies. {1} reports downloaded.\", movies.Count, downloadedCount);"},{"question":"7b - does the
end text stay after the end","answer":"Yes, but only as long as the command is in memory (about 5 to 10.5
minutes, see 8). MoviesSearch has no CompletionMessage, so the last progress message is kept as the final
message. The message is never stored in the database: once the command has left memory, or after a restart,
GET by id answers without \"message\". Message, result and ended are set before the status changes, so a
client that sees \"completed\" already gets the final
text.","app":"radarr","oldest":"same","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs
(ExecuteCommand); CommandQueueManager.cs (Complete, Update);
src/NzbDrone.Core/Datastore/TableMapping.cs","evidence":"_commandQueueManager.Complete(commandModel,
command.CompletionMessage ?? commandModel.Message);"},{"question":"7c - status and result after success and
after an exception","answer":"Success: status \"completed\", result \"successful\". Exception: status
\"failed\", message \"Failed\", exception = full exception text with stack trace, result stays \"unknown\" (it
does not become \"unsuccessful\"). The result is not written to the database at the end, so a command that is
read from the database later shows result \"unknown\" even after success. Possible status values: queued,
started, completed, failed, aborted, cancelled, orphaned; in all files read only orphaned is set besides the
first four. The tool should decide by status and treat everything except queued and started as
ended.","app":"radarr","oldest":"same","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs
(ExecuteCommand); CommandQueueManager.cs (Complete, Fail); CommandRepository.cs (End);
CommandStatus.cs","evidence":"_commandQueueManager.Fail(commandModel, \"Failed\", ex);"},{"question":"7d -
restart of the app in between","answer":"Running at the restart: at the next start the row is set to status
\"orphaned\" with ended = time of that start; no duration, no message, result \"unknown\"; it is NOT run
again. Queued at the restart: it is loaded from the database and runs after the start, under the same id and
still with trigger manual. While the app starts the API answers 503 (see 1b).","app":"radarr","oldest":"same
for the command; the restart itself differs: 5.10.4 starts a new process, 7.1.2 rebuilds the host inside the
same process when restarted from the
UI","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs
(Handle(ApplicationStartedEvent), Requeue); CommandRepository.cs (OrphanStarted, Queued)","evidence":"UPDATE
\"\"Commands\"\" SET \"\"Status\"\" = @Orphaned, \"\"EndedAt\"\" = @Ended WHERE \"\"Status\"\" =
@Started"},{"question":"8 - how long GET /api/v3/command/{id} finds a finished command","answer":"GET by id
looks in memory first, then in the database. Memory: a cleanup removes commands that ended more than 5 minutes
ago; it runs every 5 minutes (scheduler checks every 30 s, low priority), so an entry stays about 5 to 10.5
minutes after its end, longer if the queue is busy. Database: rows that ended more than 1 day ago are deleted
at the same runs, so the id is found for about 24 hours, but after the memory phase without message and with
result \"unknown\". After that: HTTP 404. The list GET /api/v3/command shows only what is in
memory.","app":"radarr","oldest":"same times; 404 is produced with NotFound() in 5.10.4 and
TypedResults.NotFound() in
7.1.2","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Get,
CleanCommands); CommandRepository.cs (Trim); src/NzbDrone.Core/Jobs/TaskManager.cs;
src/Radarr.Http/REST/RestController.cs (GetResourceByIdWithErrorHandler)","evidence":".Where(c => c.EndedAt <
DateTime.UtcNow.AddMinutes(-5))"},{"question":"9 - cancelling with DELETE /api/v3/command/{id}","answer":"Only
a command that is still QUEUED can be cancelled: HTTP 200 with an empty body. Running, ended or unknown id:
HTTP 409 with {\"message\":\"Unable to cancel task\",\"description\":...}. A running search cannot be stopped
through the API. The cancel removes the command only from memory; its database row keeps the status
\"queued\". So GET by id still answers 200 with status \"queued\" afterwards (the list no longer shows it),
the row is never cleaned up because it has no end time, and at the next app start it is loaded again and the
cancelled search
RUNS.","app":"radarr","oldest":"same","newest":"v7.1.2.11103","source":"src/Radarr.Api.V3/Commands/CommandController.cs
(CancelCommand); src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Cancel, Requeue);
CommandQueue.cs (RemoveIfQueued)","evidence":"throw new NzbDroneClientException(HttpStatusCode.Conflict,
\"Unable to cancel task\");"},{"question":"10 - no indexer with automatic search, or all temporarily
disabled","answer":"Yes, the command still ends as completed/successful with \"Completed search for 1 movies.
0 reports downloaded.\". Indexers without automatic search, with invalid settings or temporarily blocked are
left out, then those whose tags do not match the movie. With none left the messages on the way are \"Searching
indexers for [Title]. 0 active indexers\" and \"No results found\", and lastSearchTime is NOT changed. The end
text alone cannot be told apart from \"nothing found\"; the reliable sign is that the movie's lastSearchTime
is still older than the command's \"started\". If indexers were asked but all failed, the end text is the
same, but lastSearchTime does change. The health check IndexerSearchCheck warns with \"No indexers available
with Automatic Search enabled, ...\" or \"All search-capable indexers are temporarily unavailable due to
recent indexer errors\", but it does not notice a tag mismatch for a single
movie.","app":"radarr","oldest":"same (IndexerFactory.cs and ReleaseSearchService.cs byte-identical;
IndexerSearchCheck has the same conditions and texts, 7.1.2 only adds a reason
value)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Indexers/IndexerFactory.cs
(AutomaticSearchEnabled, FilterBlockedIndexers); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs
(Dispatch); src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs;
src/NzbDrone.Core/Localization/Core/en.json","evidence":"_logger.ProgressInfo(\"Searching indexers for {0}.
{1} active indexers\", criteriaBase, indexers.Count);"},{"question":"Extra to 7 and 10 - \"0 reports
downloaded\" can still lead to a download","answer":"If a suitable release was found but the download client
is unavailable or refuses the login, or the release is only temporarily rejected, the release is stored as
pending and is not counted as grabbed. The command ends as completed with \"0 reports downloaded.\", and the
pending release can be grabbed later without a new search. Other errors while grabbing one release are logged
and that release is skipped. So the tool should look at the queue again before it repeats a search that ended
with 0.","app":"radarr","oldest":"same (ProcessDownloadDecisions.cs
byte-identical)","newest":"v7.1.2.11103","source":"src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs
(ProcessDecisions);
src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs","evidence":"PendingReleaseReason.DownloadClientUnavailable"}],"open":["Exact
body of the 404 answer for a command that is gone: produced by the framework (5.10.4 NotFound(), 7.1.2
TypedResults.NotFound()), not visible in Radarr's source. Rely on the status code only.","7.1.2, restart from
the UI inside the same process: nothing found that waits for or stops a running search. Whether an old search
thread keeps running and later overwrites \"orphaned\" with \"completed\" cannot be settled from the
source.","The endless recursion through a request field \"body\" in versions up to at least v6.4.4.10685 is
derived from the code; it was not tried. The first fixed tag seen is v7.0.0.10815, tags between these two were
not all checked.","Whether any code sets the status aborted or cancelled: none of the files read does, but the
whole repository was not searched.","Framework behaviour that is not in Radarr's source and was not tested:
unknown JSON fields are ignored, 400 for invalid JSON, 415 for a wrong content type, the wording of the .NET
exception message for an unknown command name.","Nothing was run against a live Radarr; all statements come
from reading the source of v5.10.4.9218 and v7.1.2.11103. Sonarr was not read for this
topic."],"surprises":["An API search counts as a manual search: monitored, availability and delay profile are
ignored, and there is no check of queue or cutoff before the indexers are asked. All protection has to be in
the tool.","One unknown or repeated id makes the whole command fail. Send exactly one id per command.","HTTP
201 does not prove that a new command was created: an equal queued or running command is returned with its old
id. Compare \"queued\" and \"trigger\" (Radarr's own searches have trigger
\"unspecified\").","completed/successful does not prove that any indexer was asked. Read the movie's
lastSearchTime afterwards and compare it with the command's \"started\" (both have whole seconds, so use
>=).","The end text disappears about 5 to 10.5 minutes after the end, and result turns to \"unknown\" when the
command is read from the database. Poll soon and store the text.","A failed command has result \"unknown\",
not \"unsuccessful\". Decide by status.","A cancelled command keeps the status \"queued\" in the database and
runs after the next app start. A cancel is not safe as an emergency stop, and GET by id after a cancel still
says \"queued\".","A wrong command name gives 500, not 400 or 404. A tool that repeats requests on 5xx would
repeat this forever.","Validation errors are a JSON array, other errors an object with \"message\", and the
503 during start uses \"errorMessage\".","The end text has no singular: \"1 movies\", \"1
reports\".","\"Completed search for 0 movies\" for a sent id means that the returned command was one of
Radarr's own and the movie was filtered out as unmonitored or not available.","\"0 reports downloaded\" can
still turn into a download later through a pending release.","Three worker threads run although the log says
2, and searches share them with imports and download monitoring. Do not send many searches at once; wait for
the end of one before sending the next.","The user agent is read from a header named \"UserAgent\" without
hyphen, so the normal User-Agent never shows up in clientUserAgent.","The bundled openapi.json of 5.10.4 says
200 for POST /api/v3/command, the code answers 201. Accept every 2xx.","Never send back a received command
resource: its field \"body\" is dangerous in older versions.","An indexer with tags can leave 0 active
indexers for a single movie while the health page shows no problem.","GET /api/v3/command (list) shows only
commands in memory, GET by id also those in the database.","Newer versions (seen in v6.4.4.10685 and later,
not in v6.3.0.10514) can filter by allowed host names. If the user has set that list, a request with another
Host header is refused; an empty list allows every host."]}

Read the source yourself, independently, and try to refute each entry. Look at the actual code of the named
files in both versions, not at the quotes in the report. Give one verdict for each entry, use its question
text as the name, and correct whatever is wrong or incomplete. Pay particular attention to exact format
strings, field names, values, and to differences between the two versions. Then list what is important and
missing. Also settle the points under "open" if the source allows it.
```
