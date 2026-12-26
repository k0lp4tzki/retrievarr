# Recherche: Wie Radarr und Sonarr Suchbefehle ausführen

[← Alle Prüfrunden](../pruefrunden.md)

Vier Agents lesen den öffentlichen Quellcode von Radarr und Sonarr, vier weitere prüfen jede Aussage nach.

| Angabe | Wert |
|---|---|
| Beginn | 26.12. 09:39 Uhr |
| Dauer | 1:06 h |
| Agents | 8, zusammen 3:37 h |
| Reasoning | Level max, 1:19 h reine Denkzeit |
| Werkzeugaufrufe | 994 |
| Prompts | [prompts/recherche](../../prompts/recherche/) |

> Originalwortlaut der Agents, deshalb auf Englisch. Entfernt sind nur Pfade, Keys, die Versionen der eigenen Apps, Angaben zur echten Bibliothek und einzelne Angaben zum Computer, jeweils sichtbar markiert.

Grundlage ist der öffentliche Quellcode von Radarr und Sonarr. Das Belegzitat zu jeder Aussage ist hier weggelassen und steht in den Prompts der Nachprüfung (05 bis 08). Einzelne Zeilen sind trotzdem wörtlich zitiert. Der Quellcode von Radarr und Sonarr steht unter GPL-3.0.

## Suchbefehl in Radarr

21 Aussagen, jede von einem zweiten Agent am Quellcode nachgeprüft.

<details>
<summary>1a - request body and how the name is matched</summary>

POST /api/v3/command with header Content-Type: application/json and body {"name":"MoviesSearch","movieIds":\[123\]}. The wanted type is found by taking every class derived from Command, removing the text "Command" from the class name and comparing the rest with the sent name WITHOUT regard to case (InvariantCultureIgnoreCase). So "MoviesSearch" and "moviessearch" both work; "MoviesSearchCommand" (with suffix) does NOT match. The only own field of the command is movieIds (List&lt;int&gt;). Field names are case-insensitive. The ids must be JSON numbers; strings such as \["123"\] or another wrong type make the second parse fail (JsonException, HTTP 500). The body is parsed twice: first as CommandResource, then the raw body again as MoviesSearchCommand.

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs (StartCommand); src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs; src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1b - unknown name, unknown or missing fields, other errors</summary>

Unknown name (also a name with the suffix "Command"): .Single(...) throws InvalidOperationException, which the error pipeline does not map, so HTTP 500 (not 400 or 404) with {"message":"Sequence contains no matching element","description":"&lt;full exception text&gt;"} (the message text comes from .NET). Missing or blank name: validator NotBlank, HTTP 400 with a JSON ARRAY of validation errors (not an object). Unknown extra fields are ignored. Empty or invalid JSON, or an invalid value for a known field of the resource (e.g. "trigger":"abc"): HTTP 400 from the framework. movieIds missing or null: HTTP 201, but the command then ends as failed. movieIds \[\]: HTTP 201 and the command ends with "Completed search for 0 movies. 0 reports downloaded.". The ids are NOT checked when the command is sent. While the app is still starting: HTTP 503 with {"errorMessage":"Radarr is starting up, please try again later"} (field errorMessage, not message).

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs (constructor, StartCommand); src/Radarr.Http/ErrorManagement/RadarrErrorPipeline.cs (HandleException); src/Radarr.Http/Middleware/StartingUpMiddleware.cs*

**Nachgeprüft:** incomplete. Everything stated is right. Missing: (1) The 400 for empty or invalid JSON, or for an invalid value such as "trigger":"abc", has a THIRD body shape: the framework's problem-details object (title, status, errors), neither the validator's array nor an object with "message" (src/Radarr.Http/VersionedApiControllerAttribute.cs implements IApiBehaviorMetadata; src/NzbDrone.Host/Startup.cs "return builtInFactory(context);"; both tags = v5.10.4.9218 and v7.1.2.11103). (2) Missing or wrong API key: 401 with an empty body (src/Radarr.Http/Authentication/ApiKeyAuthenticationHandler.cs "Response.StatusCode = 401;", both tags). Authentication runs before StartingUpMiddleware (Startup.cs, both tags), so a wrong key gives 401 even while the app is starting; the 503 is only seen with a valid key. (3) Wrong Content-Type: 415 (StartCommand has \[Consumes("application/json")\] in both tags; aspnetcore v6.0.9 and v10.0.0 ConsumesAttribute.cs "context.Result = new UnsupportedMediaTypeResult();"). (4) A SQLiteException containing "constraint failed" on POST gives 409 instead of 500 (src/Radarr.Http/ErrorManagement/RadarrErrorPipeline.cs, both tags).

</details>

<details>
<summary>1c - status code and JSON body of the answer</summary>

HTTP 201 Created, with a Location header to the GET by id, also when an equal command already existed (see 3). Body = CommandResource: id (JSON number, int32), name ("MoviesSearch"), commandName ("Movies Search"), message, body, priority ("normal"), status ("queued", may already be "started"), result ("unknown"), queued, started, ended, duration, exception, trigger ("manual"), clientUserAgent, stateChangeTime, sendUpdatesToClient, updateScheduledTask, lastExecutionTime. Null fields are left out completely, so there is no "message", "started", "ended", "duration" or "exception" at first. The ids are echoed in body.movieIds (inside the nested object "body"; there is no movieIds on the top level). Enums are camelCase strings. Dates are UTC in the form yyyy-MM-ddTHH:mm:ssZ (whole seconds); duration is a TimeSpan string.

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs (StartCommand); src/Radarr.Api.V3/Commands/CommandResource.cs (CommandResource, CommandResourceMapper.ToResource); src/Radarr.Http/REST/RestController.cs (Created); STJson.cs; src/Radarr.Api.V3/openapi.json*

**Nachgeprüft:** incomplete. Status, fields, enum and date formats and the openapi remark are right. To correct: (1) The Location header differs between the versions. 5.10.4 uses CreatedAtAction(...), which builds an ABSOLUTE URL from the scheme and Host of the request (aspnetcore v6.0.9 CreatedAtActionResult.cs "request.Host.ToUriComponent()"); 7.1.2 uses "TypedResults.Created(Url.Action(nameof(GetResourceByIdWithErrorHandler), new { id }), result)", which is only a path (src/Radarr.Http/REST/RestController.cs, both tags). Behind a reverse proxy the 5.10.4 value can point to a wrong address. Build the GET URL from id and ignore Location. (2) Also absent at first, because null fields are left out: stateChangeTime (returns started, else ended), lastExecutionTime, and clientUserAgent if no header named "UserAgent" was sent (src/Radarr.Api.V3/Commands/CommandResource.cs, both tags).

</details>

<details>
<summary>1d - a field named "body" in the request (versions differ)</summary>

Never send a top-level field "body", for example by posting back a command resource that was received earlier. 7.1.2: Body has an internal setter, so the field is ignored. 5.10.4: Body has a public setter and the class Command has a JSON converter whose Read calls the deserializer for the same type again, which by the code means endless recursion and probably a crash of the Radarr process (derived from the code, not tried).

*Quelle: src/Radarr.Api.V3/Commands/CommandResource.cs (CommandResource.Body); src/NzbDrone.Common/Serializer/System.Text.Json/PolymorphicWriteOnlyJsonConverter.cs (Read); src/NzbDrone.Core/Messaging/Commands/Command.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2 - trigger and priority, and what can change them</summary>

A MoviesSearch sent through the API always gets trigger Manual ("manual") and priority Normal ("normal"); only ManualImportCommand gets High. Nothing in the request changes that: "trigger", "priority", "status" and so on in the body have no effect, because the controller passes CommandTrigger.Manual to Push and the value in the command is overwritten. "sendUpdatesToClient": false has no effect either (MoviesSearchCommand always returns true, so progress messages are always recorded). The normal User-Agent header has no influence and is not recorded: the code reads a header literally named "UserAgent" (no hyphen) and only shows it as clientUserAgent. A tool can send an additional header "UserAgent: &lt;name&gt;" to mark its own commands; a value starting with "Mozilla/5.0" is shown as null.

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs (StartCommand); src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Push); src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3a - equal command already queued or running</summary>

No error and no second command: Push looks (under a lock) for a QUEUED or STARTED command with the same name and an equal body and returns that existing one. The HTTP answer is still 201 with the id of the existing command (status may already be "started"). Equal means: same command type and the same values in all properties that are not declared in the base class Command. For MoviesSearch that is movieIds, compared as a SET (order and repeated ids do not matter). Trigger, priority and user agent are not compared. \[1\] and \[1,2\] are not equal, so both run. Commands that have ended do not count: the same search can be started again at once, there is no cool-down in Radarr.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Push, QueuedOrStarted); src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs (Equals)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3b - the existing command can be one that Radarr started itself</summary>

Radarr pushes the same command itself: after a failed download (if automatic redownload is on) and after adding a movie with "search for movie". Those have trigger "unspecified", not "manual". If the tool sends the same id while such a command is queued or running, it gets that command back, with trigger "unspecified". For it the filter from 5a is active: an unmonitored or not yet available movie is dropped and the end text is "Completed search for 0 movies. 0 reports downloaded.". So the tool should check "trigger" and "queued" in the answer to see whether the command is its own.

*Quelle: src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs (Handle(DownloadFailedEvent)); src/NzbDrone.Core/Movies/MovieScannedHandler.cs (HandleScanEvents); CommandQueueManager.cs (Push, default trigger Unspecified)*

**Nachgeprüft:** incomplete. The facts are right (only RedownloadFailedDownloadService.cs and MovieScannedHandler.cs push a MoviesSearchCommand themselves; whole-source search, both tags). The advice is not sufficient: "trigger" and "queued" do not show reliably that a command is the tool's own, because a search started by a person in the web interface uses the same command and endpoint and also has trigger "manual" (frontend/src/Commands/commandNames.js "MOVIE\_SEARCH = 'MoviesSearch'"; CommandController.cs "Push(command, priority, CommandTrigger.Manual)"; both tags). Reliable: send the additional header "UserAgent: &lt;tool name&gt;" and compare clientUserAgent in the answer; an existing command keeps the value of its first sender (CommandQueueManager.cs "return existing;", both tags). In addition, the filter for Radarr's own commands calls m.IsAvailable() without the configured availability delay (MoviesSearchService.cs line 45), while isAvailable in the API includes it (src/Radarr.Api.V3/Movies/MovieResource.cs "IsAvailable = model.IsAvailable(availDelay)"), so the two can differ (both tags).

</details>

<details>
<summary>4a - how many commands run at the same time</summary>

Three by default. The constant THREAD\_LIMIT is 2 and can be changed with the environment variable THREAD\_LIMIT (clamped to 2..10), but the loop starts one thread more than the limit: 3 by default, 3 to 11 in general. The log line "Starting 2 threads for tasks." shows the limit, not the real number. All commands (searches, imports, refreshes, housekeeping) share these threads.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs (Handle(ApplicationStartedEvent))*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4b - is MoviesSearch exclusive, long running or blocked</summary>

MoviesSearchCommand overrides none of RequiresDiskAccess, IsExclusive, IsTypeExclusive, IsLongRunning, so all are false and several MoviesSearch commands run in parallel. The next command is chosen by priority (descending), then by queue time. A MoviesSearch waits only if (1) all threads are busy, (2) an exclusive command is running, or (3) an exclusive command that ranks ahead of it is waiting for the running ones to finish (not while a long-running command runs, then exclusive ones are skipped). Exclusive in 7.1.2 are ApplicationUpdateCommand and HousekeepingCommand (daily, low priority). A running search in turn holds back exclusive commands, and three parallel searches occupy all threads, so imports and download monitoring have to wait.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueue.cs (TryGet); src/NzbDrone.Core/Messaging/Commands/Command.cs; src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs; src/NzbDrone.Core/Housekeeping/HousekeepingCommand.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>5a - movie not monitored or not yet available</summary>

It is searched and can be downloaded. The filter is (monitored AND available) OR user-invoked, and user-invoked means trigger == Manual, which every API command has. The later release checks also let it pass: MonitoredMovieSpecification, AvailabilitySpecification and DelaySpecification (delay profile) accept at once for a user-invoked search. Radarr therefore gives no protection here; the tool must check monitored and isAvailable itself directly before sending.

*Quelle: src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (class MovieSearchService, Execute(MoviesSearchCommand)); src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredMovieSpecification.cs, AvailabilitySpecification.cs, DelaySpecification.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>5b - cutoff already met, already in the queue, disk full</summary>

Execute(MoviesSearchCommand) checks neither cutoff nor queue nor disk space; only MissingMoviesSearch and CutoffUnmetMoviesSearch leave out movies that are in the queue. The indexers are always asked. Afterwards each release is judged: UpgradeDiskSpecification rejects with "Existing file meets cutoff: ..." when the existing file meets the cutoff, except that a better revision (proper/repack) of the same quality can still be accepted. QueueSpecification rejects only releases that are not better than the queued one, so a movie that is already downloading can get a second download. FreeSpaceSpecification rejects releases that do not fit, unless the free space check is switched off in the settings. In all these cases the command still ends as completed.

*Quelle: src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (Execute methods); src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs, QueueSpecification.cs, FreeSpaceSpecification.cs, UpgradableSpecification.cs (QualityCutoffNotMet)*

**Nachgeprüft:** incomplete. The main statement is right: Execute(MoviesSearchCommand) checks neither cutoff nor queue nor disk, the indexers are always asked, the command ends as completed. WRONG is the version remark, and three points are incomplete. (1) Profile does not allow upgrades: 5.10.4 already rejects this: UpgradeAllowedSpecification.cs "Existing file and the Quality profile does not allow upgrades" (both tags) and QueueSpecification.cs "Another release is queued and the Quality profile does not allow upgrades" (v5.10.4.9218). 7.1.2 only adds other texts: "Existing file on disk and Quality Profile '{0}' does not allow upgrades" and "Release in queue and Quality Profile '{0}' does not allow upgrades". The real difference: with upgrades switched off, 7.1.2 still lets a better revision (proper/repack) of the same quality through (UpgradableSpecification.cs IsUpgradeAllowed, "is a revision upgrade for" -&gt; true), 5.10.4 rejects it. (2) "Meets the cutoff" means quality cutoff AND custom format score cutoff: CutoffNotMet is true if either is not met (UpgradableSpecification.cs, both tags). A file at the quality cutoff with a score below CutoffFormatScore can still be replaced by the same quality with a better score (by at least MinUpgradeFormatScore); a higher quality is then normally refused with "Existing file on disk meets quality cutoff: {0}". The API field movieFile.qualityCutoffNotMet and GET /api/v3/wanted/cutoff look only at the quality (MovieFileResource.cs line 87, MovieCutoffService.cs, both tags). (3) QueueSpecification also rejects BETTER releases if the queued one already meets the cutoff: "Quality for release in queue already meets cutoff: {0}" (both tags). A second download is possible only while the queued release is below the cutoff and upgrades are allowed, or if the queued item is in state FailedPending (it is skipped). (4) FreeSpaceSpecification looks only at the disk of the movie's library folder (subject.Movie.Path), never at the download client's disk; it also respects the setting Minimum Free Space and accepts if the space cannot be read (both tags). "Missing folder" means a missing drive or share root on Windows (src/NzbDrone.Windows/Disk/DiskProvider.cs "throw new DirectoryNotFoundException(root);"): 7.1.2 then accepts, in 5.10.4 the exception becomes a rejection of the release (DownloadDecisionMaker.cs EvaluateSpec). On Linux/macOS an unknown mount returns null and is accepted in both.

</details>

<details>
<summary>5c - an id that no longer exists</summary>

The POST still answers 201. Then the number of rows found must equal the number of ids sent, otherwise an ApplicationException is thrown and the WHOLE command fails, also for the valid ids: status "failed", message "Failed", exception contains "Expected query to return 1 rows but returned 0". Nothing is searched. The same happens with a repeated id such as \[5,5\]. With several valid ids they are processed one after the other, ordered by lastSearchTime (never searched first). If the search for one movie throws later on, that is only written to the log ("Unable to search for movie: \[id\]") and the command goes on and still ends as completed.

*Quelle: src/NzbDrone.Core/Datastore/BasicRepository.cs (Get(IEnumerable&lt;int&gt; ids)); src/NzbDrone.Core/Movies/MovieService.cs (GetMovies); src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (SearchForBulkMovies)*

**Nachgeprüft:** incomplete. Everything stated is right. Missing: the try/catch per movie covers only the search, not the grabbing. "var processDecisions = await \_processDownloadDecisions.ProcessDecisions(decisions);" stands after the catch block (MoviesSearchService.cs lines 100-110, byte-identical in both tags). An exception there (for example while a release is being stored as pending) makes the whole command "failed", possibly after a release was already sent to the download client. So "failed" does not prove that nothing was downloaded; look at history and queue first. A movie deleted between the first lookup and its own search only gives the log line "Unable to search for movie: \[id\]"; the command still ends as completed with "Completed search for 1 movies. 0 reports downloaded.".

</details>

<details>
<summary>6 - when and where lastSearchTime is written</summary>

In ReleaseSearchService.Dispatch, AFTER all indexers have answered (await Task.WhenAll) and BEFORE the releases are judged and grabbed, and only if at least one indexer was active for this search (automatic search enabled, valid settings, not temporarily blocked, no tags or a tag in common with the movie). All indexers failed: still written, because errors are caught per indexer and count as an empty result. No active indexer: NOT written, the old value stays. Interactive search (GET /api/v3/release?movieId=) uses the same method and also writes it. Only this one column is updated. The API shows it as lastSearchTime in the movie resource in both versions.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs (Dispatch, DispatchIndexer); src/NzbDrone.Core/Movies/MovieService.cs (UpdateLastSearchTime); src/Radarr.Api.V3/Movies/MovieResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7a - texts in "message" and the exact end text</summary>

While queued there is no message. Then, for one movie, in this order: "Performing search for 1 movies"; "Searching indexers for \[Title\]. N active indexers"; "Total of N reports were found for \[Title\] from N indexers"; "Processing N releases" or "No results found"; "Processing release X/N"; if something was grabbed "Report for &lt;title&gt; (&lt;year&gt;) sent to &lt;client&gt; from indexer &lt;indexer&gt;. ..."; at the end "Completed search for {0} movies. {1} reports downloaded." with {0} = number of movies and {1} = number of grabbed releases. There is no singular form ("Completed search for 1 movies. 1 reports downloaded.") and the text is not translated. Regex: ^Completed search for (\d+) movies\. (\d+) reports downloaded\.$ . At most one release is grabbed per movie, so with one id the second number is 0 or 1. "Downloaded" means handed to the download client, not finished.

*Quelle: src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs (SearchForBulkMovies); ReleaseSearchService.cs (Dispatch); src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs; src/NzbDrone.Core/Download/DownloadService.cs; src/NzbDrone.Core/ProgressMessaging/ProgressMessageTarget.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7b - does the end text stay after the end</summary>

Yes, but only as long as the command is in memory (about 5 to 10.5 minutes, see 8). MoviesSearch has no CompletionMessage, so the last progress message is kept as the final message. The message is never stored in the database: once the command has left memory, or after a restart, GET by id answers without "message". Message, result and ended are set before the status changes, so a client that sees "completed" already gets the final text.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs (ExecuteCommand); CommandQueueManager.cs (Complete, Update); src/NzbDrone.Core/Datastore/TableMapping.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7c - status and result after success and after an exception</summary>

Success: status "completed", result "successful". Exception: status "failed", message "Failed", exception = full exception text with stack trace, result stays "unknown" (it does not become "unsuccessful"). The result is not written to the database at the end, so a command that is read from the database later shows result "unknown" even after success. Possible status values: queued, started, completed, failed, aborted, cancelled, orphaned; in all files read only orphaned is set besides the first four. The tool should decide by status and treat everything except queued and started as ended.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs (ExecuteCommand); CommandQueueManager.cs (Complete, Fail); CommandRepository.cs (End); CommandStatus.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7d - restart of the app in between</summary>

Running at the restart: at the next start the row is set to status "orphaned" with ended = time of that start; no duration, no message, result "unknown"; it is NOT run again. Queued at the restart: it is loaded from the database and runs after the start, under the same id and still with trigger manual. While the app starts the API answers 503 (see 1b).

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Handle(ApplicationStartedEvent), Requeue); CommandRepository.cs (OrphanStarted, Queued)*

**Nachgeprüft:** incomplete. Everything stated is right (the trigger survives because the whole command is stored as JSON, CommandConverter.cs, both tags). Additions: (1) "orphaned" says nothing about the outcome: the interrupted search may already have sent a release to the download client, so look at history and queue before repeating. (2) The open point for 7.1.2 can be answered from the source: nothing stops or waits for a running search. The shutdown handler only cancels the token that is checked between two commands (CommandExecutor.cs "\_cancellationTokenSource.Cancel(true);"), the workers are ordinary foreground threads, and the restart loop builds a new host in the same process (src/NzbDrone.Host/Bootstrap.cs "Application restart requested, reinitializing host"). CommandRepository.End updates the row by id without looking at the old status, so a surviving old search can turn "orphaned" into "completed" later (derived, not tried). Events of the old host are dropped (EventAggregator.cs v7.1.2.11103 "Event {0} dropped, container is disposed"), so a release grabbed in that phase would get no history entry and be visible only through the download client/queue (derived). (3) 5.10.4 starts a new process (AppLifetime.cs SpawnNewProcess), but not when it runs as a Windows service ("RestartPending &amp;&amp; !\_runtimeInfo.IsWindowsService"). The console program ends hard with Environment.Exit; the Windows tray program (WindowsApp.cs) has no such call, so there too a running search can outlive the restart (derived).

</details>

<details>
<summary>8 - how long GET /api/v3/command/{id} finds a finished command</summary>

GET by id looks in memory first, then in the database. Memory: a cleanup removes commands that ended more than 5 minutes ago; it runs every 5 minutes (scheduler checks every 30 s, low priority), so an entry stays about 5 to 10.5 minutes after its end, longer if the queue is busy. Database: rows that ended more than 1 day ago are deleted at the same runs, so the id is found for about 24 hours, but after the memory phase without message and with result "unknown". After that: HTTP 404. The list GET /api/v3/command shows only what is in memory.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Get, CleanCommands); CommandRepository.cs (Trim); src/NzbDrone.Core/Jobs/TaskManager.cs; src/Radarr.Http/REST/RestController.cs (GetResourceByIdWithErrorHandler)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>9 - cancelling with DELETE /api/v3/command/{id}</summary>

Only a command that is still QUEUED can be cancelled: HTTP 200 with an empty body. Running, ended or unknown id: HTTP 409 with {"message":"Unable to cancel task","description":...}. A running search cannot be stopped through the API. The cancel removes the command only from memory; its database row keeps the status "queued". So GET by id still answers 200 with status "queued" afterwards (the list no longer shows it), the row is never cleaned up because it has no end time, and at the next app start it is loaded again and the cancelled search RUNS.

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs (CancelCommand); src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs (Cancel, Requeue); CommandQueue.cs (RemoveIfQueued)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>10 - no indexer with automatic search, or all temporarily disabled</summary>

Yes, the command still ends as completed/successful with "Completed search for 1 movies. 0 reports downloaded.". Indexers without automatic search, with invalid settings or temporarily blocked are left out, then those whose tags do not match the movie. With none left the messages on the way are "Searching indexers for \[Title\]. 0 active indexers" and "No results found", and lastSearchTime is NOT changed. The end text alone cannot be told apart from "nothing found"; the reliable sign is that the movie's lastSearchTime is still older than the command's "started". If indexers were asked but all failed, the end text is the same, but lastSearchTime does change. The health check IndexerSearchCheck warns with "No indexers available with Automatic Search enabled, ..." or "All search-capable indexers are temporarily unavailable due to recent indexer errors", but it does not notice a tag mismatch for a single movie.

*Quelle: src/NzbDrone.Core/Indexers/IndexerFactory.cs (AutomaticSearchEnabled, FilterBlockedIndexers); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs (Dispatch); src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs; src/NzbDrone.Core/Localization/Core/en.json*

**Nachgeprüft:** incomplete. Right, with these additions: (1) Between the two quoted messages there is also "Total of 0 reports were found for \[Title\] from 0 indexers" (ReleaseSearchService.cs line 115, both tags). (2) The sign "lastSearchTime older than started" is only reliable if nobody else searched the same movie meanwhile: an interactive search (ReleaseController.cs "MovieSearch(movieId, true, true)") writes the same field. (3) The health texts are translated into the language of the web interface (IndexerSearchCheck.cs uses \_localizationService.GetLocalizedString; de.json has German versions, both tags), so do not compare the text. Independent of the language are source = "IndexerSearchCheck" and the end of wikiUrl: "#no-indexers-available-with-automatic-search-enabled-radarr-will-not-provide-any-automatic-search-results", "#no-indexers-available-with-interactive-search-enabled", "#indexers-are-unavailable-due-to-failures" (both tags). The reason value new in 7.1.2 is not part of the API answer (HealthResource.cs: source, type, message, wikiUrl). (4) The check stops at the first hit, in the order no automatic, no interactive, all unavailable. If no indexer has interactive search enabled, "all temporarily unavailable" is never reported.

</details>

<details>
<summary>Extra to 7 and 10 - "0 reports downloaded" can still lead to a download</summary>

If a suitable release was found but the download client is unavailable or refuses the login, or the release is only temporarily rejected, the release is stored as pending and is not counted as grabbed. The command ends as completed with "0 reports downloaded.", and the pending release can be grabbed later without a new search. Other errors while grabbing one release are logged and that release is skipped. So the tool should look at the queue again before it repeats a search that ended with 0.

*Quelle: src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs (ProcessDecisions); src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs*

**Nachgeprüft:** incomplete. Right, but with limits (both tags): (1) A stored release is tried again only by the next RSS sync (RssSyncService.cs "rssReleases.Concat(pendingReleases)") and is then judged with RSS rules (GetRssDecision), not as a manual search: for an unmonitored or not yet available movie it is rejected and removed (PendingReleaseService.cs RemoveRejected). If the RSS interval is 0, nothing happens by itself. (2) Meanwhile it is visible in GET /api/v3/queue with status "downloadClientUnavailable" or "delay", only the best one per movie; fallback ones are hidden (PendingReleaseService.cs GetPendingQueue "\_repository.WithoutFallback()"). Entries with reason DownloadClientUnavailable or Fallback are deleted after 14 days (CleanupDownloadClientUnavailablePendingReleases.cs). (3) For a search sent through the API only two temporary rejections remain: BlockedIndexerSpecification and MinimumAgeSpecification (usenet only). (4) "No download client configured" also counts as unavailable (DownloadService.cs "Download client isn't configured yet"). (5) After any other error the next best release is tried. (6) Even "1 reports downloaded" can be followed by a second download: if the better release could not be handed to its client and a worse one went to another client, the better one stays pending (ProcessDownloadDecisions.cs PreparePending, comment "it'll grab next time").

</details>

<details>
<summary><b>Offen geblieben und überraschend</b></summary>

- Exact body of the 404 answer for a command that is gone: produced by the framework (5.10.4 NotFound(), 7.1.2 TypedResults.NotFound()), not visible in Radarr's source. Rely on the status code only.
- 7.1.2, restart from the UI inside the same process: nothing found that waits for or stops a running search. Whether an old search thread keeps running and later overwrites "orphaned" with "completed" cannot be settled from the source.
- The endless recursion through a request field "body" in versions up to at least v6.4.4.10685 is derived from the code; it was not tried. The first fixed tag seen is v7.0.0.10815, tags between these two were not all checked.
- Whether any code sets the status aborted or cancelled: none of the files read does, but the whole repository was not searched.
- Framework behaviour that is not in Radarr's source and was not tested: unknown JSON fields are ignored, 400 for invalid JSON, 415 for a wrong content type, the wording of the .NET exception message for an unknown command name.
- Nothing was run against a live Radarr; all statements come from reading the source of v5.10.4.9218 and v7.1.2.11103. Sonarr was not read for this topic.
- An API search counts as a manual search: monitored, availability and delay profile are ignored, and there is no check of queue or cutoff before the indexers are asked. All protection has to be in the tool.
- One unknown or repeated id makes the whole command fail. Send exactly one id per command.
- HTTP 201 does not prove that a new command was created: an equal queued or running command is returned with its old id. Compare "queued" and "trigger" (Radarr's own searches have trigger "unspecified").
- completed/successful does not prove that any indexer was asked. Read the movie's lastSearchTime afterwards and compare it with the command's "started" (both have whole seconds, so use &gt;=).
- The end text disappears about 5 to 10.5 minutes after the end, and result turns to "unknown" when the command is read from the database. Poll soon and store the text.
- A failed command has result "unknown", not "unsuccessful". Decide by status.
- A cancelled command keeps the status "queued" in the database and runs after the next app start. A cancel is not safe as an emergency stop, and GET by id after a cancel still says "queued".
- A wrong command name gives 500, not 400 or 404. A tool that repeats requests on 5xx would repeat this forever.
- Validation errors are a JSON array, other errors an object with "message", and the 503 during start uses "errorMessage".
- The end text has no singular: "1 movies", "1 reports".
- "Completed search for 0 movies" for a sent id means that the returned command was one of Radarr's own and the movie was filtered out as unmonitored or not available.
- "0 reports downloaded" can still turn into a download later through a pending release.
- Three worker threads run although the log says 2, and searches share them with imports and download monitoring. Do not send many searches at once; wait for the end of one before sending the next.
- The user agent is read from a header named "UserAgent" without hyphen, so the normal User-Agent never shows up in clientUserAgent.
- The bundled openapi.json of 5.10.4 says 200 for POST /api/v3/command, the code answers 201. Accept every 2xx.
- Never send back a received command resource: its field "body" is dangerous in older versions.
- An indexer with tags can leave 0 active indexers for a single movie while the health page shows no problem.
- GET /api/v3/command (list) shows only commands in memory, GET by id also those in the database.
- Newer versions (seen in v6.4.4.10685 and later, not in v6.3.0.10514) can filter by allowed host names. If the user has set that list, a request with another Host header is refused; an empty list allows every host.
- Both tags = v5.10.4.9218 and v7.1.2.11103; this applies to all items below. A search never looks at what was grabbed before: HistorySpecification.cs "Skipping history check during search" (both tags). AlreadyImportedSpecification.cs only guards movies that have a file and whose grabbed and imported quality differ. Repeating the command can therefore fetch the very same release again once it has left the queue (for example removed by hand in the download client), unless it is on the blocklist (BlocklistSpecification.cs "Release is blocklisted"). The tool needs its own waiting time per movie and should look at the last "grabbed" entry in the history.
- After a grab the queue does not show the download at once: DownloadMonitoringService.cs Handle(MovieGrabbedEvent) waits 5 seconds ("new Debouncer(QueueRefresh, TimeSpan.FromSeconds(5))"), then queues RefreshMonitoredDownloadsCommand, which needs a free worker; only after that are GET /api/v3/queue and QueueSpecification up to date (both tags). A second search in that gap is not stopped by the queue check. The history entry "grabbed" (with downloadId) is written before the command ends (HistoryService.cs Handle(MovieGrabbedEvent), both tags). So look at history first after the end.
- An empty queue is no proof that nothing is loading: the list starts empty after every app start and is filled only by the first refresh (QueueService.cs "private static List&lt;Queue&gt; \_queue", set in Handle(TrackedDownloadRefreshedEvent); refresh by default every minute, ConfigService.cs CheckForFinishedDownloadInterval). While a download client cannot be reached, its downloads are missing from the list (DownloadMonitoringService.cs ProcessClientDownloads, "Unable to retrieve queue and history items from ", both tags). Then QueueSpecification does not see them either.
- Start race (derived from the code): IsStarting is set to false BEFORE the start handlers run (AppLifetime.cs OnAppStarted), and Requeue adds every queued database row to memory without checking whether it is already there (CommandQueueManager.cs Requeue, both tags). A command sent right after the first answer that is not 503 can be in the list twice and run twice. After a 503 or a refused connection, wait some time before sending.
- A 500 on POST does not prove that nothing was queued (derived): the answer is built by a second lookup after the insert (CommandController.cs "return Created(trackedCommand.Id);"), and CommandQueue.All() hands out the live list without a copy ("rval = \_items;", both tags), so a change at the same moment can throw. Look at GET /api/v3/command before sending again; treat a single 500 on GET as "ask again".
- "failed" can also come from a failed database write at the very end, after a successful search: Complete stands inside the try block (CommandExecutor.cs line 83, both tags; derived). 7.1.2 retries busy writes three times (BasicRepository.cs "MaxRetryAttempts = 3") with BusyTimeout = 1000; 5.10.4 has no retry and BusyTimeout = 100 (ConnectionStringFactory.cs).
- Correction to a line under "surprises": only the WAITING TIME of the delay profile is ignored for an API search. Its protocol switches still reject: "Usenet is not enabled for this movie" / "Torrent is not enabled for this movie" (ProtocolSpecification.cs has no exception for manual searches, both tags).
- isAvailable in the movie resource already includes the configured availability delay (MovieResource.cs line 145 "IsAvailable = model.IsAvailable(availDelay)", both tags), so it is the right field for the tool's own check before sending.
- Why nothing was taken is not visible in the command: the reasons are only in the log at debug level (DownloadDecisionMaker.cs "Release '{0}' from '{1}' rejected for the following reasons: {2}", both tags). "Processing N releases" followed by 0 downloads therefore only says that all were refused, stored as pending or not handed over.
- A search has no overall time limit: it waits for the slowest indexer (ReleaseSearchService.cs "await Task.WhenAll(tasks)") and cannot be cancelled once started. Grabs are spaced 2 seconds per host (DownloadService.cs, both tags). The tool needs its own limit for polling and must treat running out of it as "still running", not as failed.
- If a download client accepts a release but its answer fails or times out, Radarr counts it as not grabbed and tries the next best one (ProcessDownloadDecisions.cs "Couldn't add release '{0}' from Indexer {1} to download queue.", both tags). The number in the end text can then be lower than what the client really received (derived).
- The warning about unavailable indexers can be out of date: it is refreshed on indexer events and every 6 hours (IndexerSearchCheck.cs CheckOn attributes; TaskManager.cs CheckHealthCommand 6 \* 60). A block that simply runs out triggers no event (ProviderStatusServiceBase.cs publishes only on recorded success or failure; ProviderStatusBase.cs IsDisabled only compares the time; both tags). The warning can therefore still be there although the indexers are usable again.
- Tiny race: the answer reads Message before Status (CommandResource.cs ToResource, both tags), so in theory "completed" can come with an earlier text. If the end text does not match, read the command once more (derived).
- API key: read first from the query parameter "apikey", then from the header "X-Api-Key", then from "Authorization" with "Bearer " removed (ApiKeyAuthenticationHandler.cs ParseApiKey, AuthenticationBuilderExtensions.cs, both tags). Use the header, so that the key does not appear in addresses or logs.
- Host name filter: first present in v6.4.3.10645, not yet in v6.4.2.10590 (Startup.cs "app.UseHostFiltering();"). A refusal is HTTP 400 with an HTML page, not JSON (aspnetcore v10.0.0 HostFilteringMiddleware). localhost, 127.0.0.1, \[::1\] and the machine name are always allowed (ConfigureHostFilteringOptions.cs v7.1.2.11103).
- Open point settled, body of the 404: in 5.10.4 the framework turns NotFound() into a problem-details JSON object (aspnetcore v6.0.9 ClientErrorResultFilter); in 7.1.2 TypedResults.NotFound() has an empty body (aspnetcore v10.0.0). Rely on the status code only.
- Open point settled, field "body": the setter is public in all checked v6 tags from v6.3.0.10514 to v6.4.4.10685 and protected from v7.0.0.10815 on; there is no tag between those two. The endless recursion is supported by the source of System.Text.Json v6.0.9 (Deserialize&lt;T&gt; uses the type's own converter again); "body": null is harmless. It was not run.
- Open point settled, status values: nothing in the whole source of either tag sets aborted or cancelled. The result "unsuccessful" is only set in DownloadedMovieCommandService.cs line 87, never by a search.
- Open point settled, framework behaviour: unknown JSON fields are ignored (UnmappedMemberHandling is not set anywhere, both tags), invalid JSON gives 400 (aspnetcore v6.0.9 SystemTextJsonInputFormatter.cs), a wrong Content-Type gives 415, and "Sequence contains no matching element" is the text in System.Linq (dotnet/runtime v6.0.9 and v10.0.0). Still open: nothing was tried against a running Radarr.

</details>

## Suchbefehl in Sonarr

29 Aussagen, jede von einem zweiten Agent am Quellcode nachgeprüft.

<details>
<summary>1. JSON body for one episode / one season, and how the name is matched</summary>

POST /api/v3/command with Content-Type application/json. One episode: {"name":"EpisodeSearch","episodeIds":\[123\]}. One season: {"name":"SeasonSearch","seriesId":12,"seasonNumber":3}. The name is compared ignoring case with the class name after removing the text "Command" (EpisodeSearchCommand -&gt; EpisodeSearch); sending "EpisodeSearchCommand" as name does not match. The raw body is then read a second time into the matched class: property names ignore case, unknown or misspelled fields are silently ignored, ids must be real JSON numbers (a number written as text makes the second reading fail -&gt; 500). Missing fields get the default: seriesId 0 (-&gt; command fails later), seasonNumber 0 (= specials!), episodeIds null (-&gt; command fails later).

*Quelle: src/Sonarr.Api.V3/Commands/CommandController.cs StartCommand; src/NzbDrone.Core/IndexerSearch/EpisodeSearchCommand.cs; src/NzbDrone.Core/IndexerSearch/SeasonSearchCommand.cs; src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1. Status code and body of the answer</summary>

Success: 201 Created with a Location header pointing to GET /api/v3/command/{id}. Body = CommandResource: id, name, commandName (name split at capitals, "Episode Search"), body (the command itself incl. episodeIds or seriesId/seasonNumber), priority "normal", status "queued" (or already "started"), result "unknown", queued, trigger "manual", sendUpdatesToClient (always true for these two), updateScheduledTask; started, ended, duration, message, exception, stateChangeTime, clientUserAgent, lastExecutionTime only when they have a value (null fields are left out). Enums are camelCase text, times are UTC "yyyy-MM-ddTHH:mm:ssZ" without fractions. Errors: empty or missing name -&gt; 400 with a JSON ARRAY of validation errors; unknown name or unreadable values -&gt; 500 with {"message","description"}; while Sonarr is starting -&gt; 503 with {"errorMessage":"Sonarr is starting up, please try again later"}. The POST does not check whether the ids exist.

*Quelle: src/Sonarr.Api.V3/Commands/CommandController.cs StartCommand; src/Sonarr.Api.V3/Commands/CommandResource.cs CommandResourceMapper.ToResource; src/Sonarr.Http/REST/RestController.cs Created; src/Sonarr.Http/ErrorManagement/SonarrErrorPipeline.cs; src/Sonarr.Http/Middleware/StartingUpMiddleware.cs; src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs*

**Nachgeprüft:** incomplete. The success part is right. The error part needs more (both tags = v4.0.10.2544 and v4.0.20.3014, unless noted). (1) 400 comes in two forms. Only an empty, blank or missing name gives the JSON ARRAY (src/Sonarr.Api.V3/Commands/CommandController.cs: `PostValidator.RuleFor(c => c.Name).NotBlank();`). Broken JSON, an empty body, or a wrong type / unknown enum text in a field that CommandResource itself has (id, priority, trigger, status ...) is refused by ASP.NET before the method runs, with 400 and a ProblemDetails OBJECT (src/Sonarr.Http/VersionedApiControllerAttribute.cs implements IApiBehaviorMetadata, no ApiBehaviorOptions are set). 500 with {"message","description"} remains for an unknown name and for values that only the command class cannot read, e.g. "episodeIds":\["123"\]. (2) 415 when Content-Type is not application/json (`[Consumes("application/json")]`). (3) 401 with an empty body for a missing or wrong API key, checked before the 503 (src/Sonarr.Http/Authentication/ApiKeyAuthenticationHandler.cs: `Response.StatusCode = 401;`, order in src/NzbDrone.Host/Startup.cs). (4) 307 to &lt;URL base&gt;/api/v3/command when a URL base is set in Sonarr and the request goes without it (src/Sonarr.Http/Middleware/UrlBaseMiddleware.cs: `context.Response.StatusCode = 307;`). (5) Version difference: from tag v4.0.19.3006 on (not in v4.0.19.3001 or v4.0.10.2544) a request with a foreign Host header gets 400 if "Allowed Hosts" is set (Startup.cs `app.UseHostFiltering();`, src/NzbDrone.Host/ConfigureHostFilteringOptions.cs; localhost, loopback and the machine name are always allowed, an empty setting allows everything). (6) The body is read after queueing, so a very short command can already be "completed" or "failed" in the 201 answer.

</details>

<details>
<summary>2. Trigger and priority of an API command, changeable from outside?</summary>

Always trigger Manual and priority Normal (only ManualImport gets High). Nothing from outside changes that: a "trigger" field in the body is overwritten, a "priority" field is not used (an invalid enum text in one of them gives 400). The user agent is only stored in clientUserAgent for display, and it is read from a header literally named "UserAgent", not the standard "User-Agent", so it is normally empty. What Manual changes in these two commands: userInvokedSearch = true, so delay profiles are skipped and the release source is UserInvokedSearch. The history check is skipped in every search, whatever the trigger.

*Quelle: src/Sonarr.Api.V3/Commands/CommandController.cs StartCommand; src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Push; src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/DelaySpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/HistorySpecification.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3. Equal command already queued or running</summary>

Push looks (under a lock, in memory) for a queued or started command of the same name with an equal body. If there is one, nothing new is queued and the EXISTING command is returned: again 201, with the old id, old "queued" time, its current status and its trigger. There is no flag for this; it can only be recognised by an id already known or a "queued" time before the request. Finished commands do not count. Equal means: same class and equal values of all properties declared in that class. EpisodeSearch: episodeIds compared as a set (order and repeats do not matter, \[1\] is not equal to \[1,2\]). SeasonSearch: seriesId and seasonNumber. Trigger and priority are not compared. EpisodeSearch and SeasonSearch are never equal to each other, so a season search does not stop an episode search of the same season. Sonarr queues the same commands itself with trigger "unspecified" (after a failed download, and for newly found missing episodes); if such a one is returned, it keeps its trigger, so delay profiles do apply to it.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Push; src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs Equals; src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs; src/NzbDrone.Core/Tv/EpisodeRefreshedService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4. How many commands run at once; exclusive, long running, blocked by others?</summary>

3 worker threads for ALL commands; next is the one with the highest priority, then the oldest queued time. EpisodeSearch and SeasonSearch override none of IsExclusive, IsLongRunning, RequiresDiskAccess (all false), so up to three searches can run in parallel. They wait only when all 3 threads are busy, when an exclusive command runs, or when an exclusive command is next in line while something else still runs (only ApplicationUpdate is exclusive). Running long or disk-access commands (RssSync, RefreshSeries, ProcessMonitoredDownloads, DownloadedEpisodesScan) do not block them beyond using a thread. Scheduled tasks have priority Low (except RefreshMonitoredDownloads = High), so queued API searches (Normal) go BEFORE RSS sync, housekeeping and cleanup.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs; src/NzbDrone.Core/Messaging/Commands/CommandQueue.cs TryGet; src/NzbDrone.Core/Messaging/Commands/Command.cs; src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Jobs/ScheduledTask.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>5. EpisodeSearch: unmonitored episode or unmonitored series</summary>

Yes, it is searched and a release can be grabbed. EpisodeSearch passes monitoredOnly = false everywhere; nothing looks at monitored before the search, and the monitored check on the found releases is skipped. The same holds for an unmonitored series. The calling tool has to check episode.monitored and series.monitored itself. For standard series an EpisodeSearch never takes a season pack (rejected with "Full season pack").

*Quelle: src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs Execute(EpisodeSearchCommand); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs EpisodeSearch; src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs*

**Nachgeprüft:** incomplete. The core is right. The sentence about season packs needs limits (both tags). Standard episodes from season 1 on reject packs ("Full season pack"), and so does the EpisodeSearch of an anime episode (`FullSeason && !animeEpisodeSpec.IsSeasonSearch`). For daily series and for the special search (season 0) there is NO such check: src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs only knows SingleEpisodeSearchCriteria and AnimeEpisodeSearchCriteria. There one common episode is enough (EpisodeRequestedSpecification.cs), so a pack can be taken. In all cases a multi-episode release that contains the searched episode is accepted, and the other episodes in it are not checked for monitored either (MonitoredEpisodeSpecification.cs: "Skipping monitored check during search").

</details>

<details>
<summary>5. EpisodeSearch: no air date, not yet aired, file already meets the cutoff</summary>

Standard and anime episodes are searched without any look at the air date (missing or in the future makes no difference). Daily series: an episode without AirDate throws SearchFailedException("Air date is missing") and the command ends as failed. An existing file is NOT looked at before the search: the indexers are asked and lastSearchTime is written; only afterwards the releases are rejected one by one ("Existing file meets cutoff: {0}" and similar), so the command ends successful with "0 reports downloaded". If the file does not meet the cutoff, an upgrade can be grabbed.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs EpisodeSearch; src/NzbDrone.Core/Exceptions/SearchFailedException.cs; src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs*

**Nachgeprüft:** incomplete. Air date part right. The cutoff part has an important exception: a file that meets the cutoff CAN still be replaced. A better revision (PROPER, v2) of exactly the same quality counts as "cutoff not met" (src/NzbDrone.Core/DecisionEngine/Specifications/UpgradableSpecification.cs, both tags: `if (newQuality != null && IsRevisionUpgrade(currentQuality, newQuality))` -&gt; true) and is accepted, unless the setting downloadPropersAndRepacks is doNotPrefer. The check that would stop it in an RSS sync (file older than 7 days, setting doNotUpgrade) is skipped in every search (RssSync/ProperSpecification.cs: `if (searchCriteria != null)` -&gt; Accept), so a PROPER is taken even with doNotUpgrade. REPACKs are stricter: same release group needed and rejected with doNotUpgrade (RepackSpecification.cs). Anime needs the same release group (AnimeVersionUpgradeSpecification.cs). Project tests confirm it in v4.0.20.3014: should\_return\_true\_when\_new\_episode\_is\_proper\_but\_existing\_is\_not (UpgradeDiskSpecificationFixture.cs) and should\_return\_true\_when\_episodeFile\_was\_added\_more\_than\_7\_days\_ago\_but\_is\_for\_search (ProperSpecificationFixture.cs). Also: "cutoff" means quality AND custom format score. A file with the cutoff quality but too low a score can be upgraded, while the API field qualityCutoffNotMet of the episode file looks at quality only (src/Sonarr.Api.V3/EpisodeFiles/EpisodeFileResource.cs line 64, both tags).

</details>

<details>
<summary>5. EpisodeSearch: id no longer exists, list empty or missing</summary>

The POST still answers 201. When the command runs, GetEpisode throws ModelNotFoundException ("Episode with ID ... does not exist"): status "failed", message "Failed", the text is in "exception". With several ids the ids after the bad one are not searched. episodeIds missing -&gt; null -&gt; NullReferenceException -&gt; failed. Empty list \[\] -&gt; "completed"/"successful" without any search and without a message. Episode ids can disappear when a series refresh deletes or recreates episodes, so ids should be read freshly before sending.

*Quelle: src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs Execute(EpisodeSearchCommand); src/NzbDrone.Core/Tv/EpisodeService.cs GetEpisode; src/NzbDrone.Core/Datastore/BasicRepository.cs Get; src/NzbDrone.Core/Datastore/ModelNotFoundException.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6. SeasonSearch, standard series: which episodes and how many searches</summary>

Called with missingOnly = false and monitoredOnly = true. For the number of searches ALL episodes of the season in the database count (also unmonitored, not aired, with a good file). Normally exactly ONE season search per active indexer. The episodes are grouped by scene season number plus season number and by the scene mappings (alternative titles/seasons, search mode); every group gives one search, so there are more with scene numbering or alternative titles (project test: 2 searches for a season split over two scene seasons). A group with exactly one episode is sent as a single-episode search (season + episode) instead. Monitored only acts afterwards on the found releases ("Series is not monitored", "Episode is not monitored", "One or more episodes is not monitored"). The season's own monitored flag is not looked at.

*Quelle: src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs Execute; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SeasonSearch, GetSceneSeasonMappings; src/NzbDrone.Core/IndexerSearch/Definitions/SceneSeasonMapping.cs*

**Nachgeprüft:** incomplete. Right except for the sentence that every group / every alternative title adds a search. Everything with the same release season number AND the same search mode is merged into ONE search, titles are only collected (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs GetSceneSeasonMappings: `existing.SceneTitles.AddRange(seasonMapping.SceneTitles);`; Definitions/SceneSeasonMapping.cs Equals: `SeasonNumber == other.SeasonNumber && SearchMode == other.SearchMode`, both tags). More searches arise only from another release season number or another search mode (a mapping with its own scene season and a different title is searched as SearchMode.SearchTitle, or the mapping sets a mode). "Exactly one episode" is counted after this merging. The searches run one after another, each one at all active indexers in parallel (`Task.WhenAll(tasks)`). The project test with 2 searches is the case of two scene seasons, not of alternative titles.

</details>

<details>
<summary>6. SeasonSearch, anime</summary>

Only episodes that are monitored AND already aired (AirDateUtc before now) count; existing files are not considered. Per active indexer: one anime season search per distinct scene season among these episodes, and then one single search for EVERY one of these episodes, one after another. So a season with 24 monitored aired episodes means 1 + 24 searches per indexer. Season 0 of an anime series goes the same way. (A single EpisodeSearch of an anime special without absolute number uses the special search instead.)

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SearchAnimeSeason, SearchAnime*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6. SeasonSearch, daily series</summary>

Only monitored episodes with an AirDate count (not yet aired ones are included, existing files are not considered). They are grouped by calendar year of the air date: more than one episode in a year -&gt; one search for the whole year; exactly one -&gt; one search for that date. A season that crosses new year therefore gives two searches per indexer. Season 0 of a daily series goes the same way.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SearchDailySeason, SearchDaily*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6. SeasonSearch, season 0 / specials of a standard series</summary>

One special search with text queries "&lt;series title&gt; &lt;episode title&gt;" for the monitored episodes, plus one normal single search (season 0 + episode number, more with scene mappings) for each monitored episode. Specials are thus searched one by one, not as a pack. An EpisodeSearch of one special does the same for that one episode: 2 searches.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SearchSpecial, SearchSingle*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6. SeasonSearch: no monitored episode, unmonitored series, unknown season or series</summary>

Standard season without a monitored episode: the indexers are asked anyway, every release is rejected, lastSearchTime is written for the whole season, end "0 reports downloaded". Season 0 of a standard series without monitored episode: the special search is still dispatched and lastSearchTime written for all its episodes. Anime and daily without a matching episode: no search at all, lastSearchTime unchanged, still completed/successful with 0. Unmonitored series: for a standard series searched, then everything is rejected ("Series is not monitored"). Season number without episodes: no search, completed/successful with 0. Unknown seriesId: ModelNotFoundException -&gt; failed.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs SeasonSearch, SearchSpecial, SearchAnimeSeason, SearchDailySeason; src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs*

**Nachgeprüft:** incomplete. All statements are right, one case is missing: an unmonitored ANIME or DAILY series is searched too as long as its episodes are flagged monitored. SearchAnimeSeason and SearchDailySeason only filter by `ep.Monitored` (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, both tags); the series flag is only looked at afterwards for each release ("Series is not monitored", MonitoredEpisodeSpecification.cs). So all requests are sent (for anime one search per episode), everything is rejected, lastSearchTime is written and the end is successful with 0.

</details>

<details>
<summary>6. HTTP requests behind one search (Newznab/Torznab)</summary>

One "search" can be several HTTP requests. First by id (t=tvsearch with tvdbid etc. and &amp;season=N, or &amp;season=N&amp;ep=E; daily: &amp;season=YYYY, or with &amp;ep=MM/DD), page by page (up to 100 per page) until a page is not full, 1000 results or 30 pages. Only if nothing came back, a second step with one request per title. Anime season request: only when the indexer option for standard format search is on and the season is above 0. Anime episode: one request by id with q=&lt;absolute number&gt; plus one per title (plus season/ep requests with that option). Special: one text request per series title and episode title. Between two requests to the same indexer there are at least 2 seconds, so a season search of a long anime season or of many specials runs for minutes.

*Quelle: src/NzbDrone.Core/Indexers/Newznab/NewznabRequestGenerator.cs GetSearchRequests; src/NzbDrone.Core/Indexers/HttpIndexerBase.cs FetchReleases, FetchIndexerResponse; src/NzbDrone.Common/TPL/RateLimitService.cs*

**Nachgeprüft:** incomplete. Four points (src/NzbDrone.Core/Indexers/Newznab/NewznabRequestGenerator.cs, both tags). (1) The two steps "id, then title" exist only in SearchMode.Default; a mapping with SearchMode.SearchTitle asks by title at once and never by id. The second step runs only if this indexer returned no release at all; unsuitable ones count as "something came back". (2) Anime has NO second step: the id request, one request per title and the season/ep requests of the option are all always sent. (3) There can be no request at all: with an empty category list (`if (categories.Empty()) { yield break; }`; anime uses only animeCategories, which is EMPTY by default, NewznabSettings.cs `AnimeCategories = Enumerable.Empty<int>();`) or when the indexer's capabilities lack season/ep or q. The indexer still counts as active, lastSearchTime is written, the end is successful with 0. (4) The 2 seconds apply per indexer id across all running commands (HttpIndexerBase.cs: `RateLimitKey = Definition.Id.ToString()`); BroadcastheNet uses 5 seconds.

</details>

<details>
<summary>6. SeasonSearch: when a season pack can be taken</summary>

A pack is only accepted if all episodes in it are monitored, all have an air date not later than 24 hours from now ("Full season release rejected. All episodes haven't aired yet."), and for every existing file of these episodes the release is an upgrade and the cutoff is not met yet. One file that already meets the cutoff is enough to reject the whole pack. Otherwise only single-episode releases found by the season search remain; several of them can be grabbed in one command, so the number in the message can be greater than 1.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/FullSeasonSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs; src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs ProcessDecisions*

**Nachgeprüft:** incomplete. Missing conditions (src/NzbDrone.Core/DecisionEngine/Specifications/, both tags). (1) Queue: one queued release for any episode of the pack that meets the cutoff or is not improved by it rejects the whole pack (QueueSpecification.cs: "Release in queue already meets cutoff: {0}"). (2) Exception to "one file that meets the cutoff rejects the pack": a better revision (PROPER/REPACK) of the same quality counts as cutoff not met (UpgradableSpecification.cs QualityCutoffNotMet). (3) Releases over several seasons are always rejected (MultiSeasonSpecification.cs: "Multi-season releases are not supported"). (4) "Otherwise single-episode releases remain" is not always true: with the indexer option seasonSearchMaximumSingleEpisodeAge &gt; 0, single-episode releases of a STANDARD series are rejected when the last searched episode of the season aired longer ago (Search/SeasonPackOnlySpecification.cs or SeasonPackOnlySpecification.cs in the same folder: "Last episode in this season aired more than {0} days ago, season pack required."). (5) The general checks (size, free space, blocklist, seeders, protocol ...) apply to packs as well; the free space check uses the size of the whole pack.

</details>

<details>
<summary>7. When and where lastSearchTime is written</summary>

Only in ReleaseSearchService.Dispatch: after all indexers have answered or failed, before the releases are judged and grabbed, and only if at least one indexer was active (automatic search on, valid settings, not temporarily disabled, tags fit the series). It is also written when every active indexer failed, because their errors are caught. It is NOT written when no indexer was active. An interactive search (GET /api/v3/release) uses the same method and writes it too, judged by the indexers with interactive search on. RSS sync does not write it.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs Dispatch, DispatchIndexer; src/NzbDrone.Core/Tv/EpisodeService.cs UpdateLastSearchTime; src/Sonarr.Api.V3/Indexers/ReleaseController.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7. For which episodes lastSearchTime is written</summary>

For all episodes of the search criteria. EpisodeSearch: only the one episode of the id (not the second episode of a double-episode file). SeasonSearch standard: all episodes of the season, also unmonitored, not aired and with a good file. Anime: all episodes of the season as soon as at least one monitored aired one exists, then again each searched one. Daily: only the monitored ones with an air date. Season 0 of a standard series: all, then again the monitored ones.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs Get&lt;TSpec&gt;, Dispatch*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7. Since which version EpisodeResource carries lastSearchTime</summary>

First in tag v4.0.9.2332 (v4.0.9.2300 and the older 4.0 tags checked do not have it), so every supported version (4.0.10 and newer) returns it. The database column exists since migration 130. JSON field "lastSearchTime", UTC, whole seconds; the field is left out when the episode was never searched.

*Quelle: src/Sonarr.Api.V3/Episodes/EpisodeResource.cs; src/NzbDrone.Core/Datastore/Migration/130\_episode\_last\_searched\_time.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8. Texts that appear in message while the command runs</summary>

Each progress log line of the command overwrites message. In order: "Searching indexers for {0}. {1} active indexers"; "Total of {0} reports were found for {1} from {2} indexers"; "Processing {0} releases" or "No results found"; "Processing release {0}/{1}"; per grab "Report sent to {0}. Indexer {1}. {2}" (download client, indexer, release title); then the final text; after an exception "Failed". The search description looks like "\[Title : S01E02\]", "\[Title : S01\]", "\[Title : 2024-05-13\]", "\[Title : 2024\]", "\[Title : S01E02 (14)\]" or "\[Title\] Specials". All texts are fixed English, not translated. While the command is only queued there is no message field.

*Quelle: src/NzbDrone.Core/ProgressMessaging/ProgressMessageTarget.cs; src/NzbDrone.Common/Instrumentation/Extensions/LoggerExtensions.cs; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs Dispatch; src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs; src/NzbDrone.Core/Download/DownloadService.cs; src/NzbDrone.Core/IndexerSearch/Definitions/\*.cs*

**Nachgeprüft:** incomplete. Texts and order are right. Missing: the row "Searching indexers ... / Total of ... / Processing ... or No results found" starts again for EVERY single search of the command (Dispatch in src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, both tags), so "No results found" in between is not the end; rely on status only. One more form of the description: a special search without any title gives "\[Title : \]" (Definitions/SpecialEpisodeSearchCriteria.cs: `string.Format("[{0} : {1}]", Series.Title, string.Join(",", EpisodeQueryTitles))`).

</details>

<details>
<summary>8. Exact final text with the number grabbed (EpisodeSearch)</summary>

Exactly "Episode search completed. {0} reports downloaded." There is no singular form: one grab gives "Episode search completed. 1 reports downloaded." {0} is the number of releases successfully handed to a download client. The line is written inside the loop over the ids, so with several ids the final message only has the number of the LAST id, not the sum. It stays as message after the end (the command has no CompletionMessage), but only in memory.

*Quelle: src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs Execute(EpisodeSearchCommand); src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs ExecuteCommand*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8. Exact final text with the number grabbed (SeasonSearch)</summary>

Exactly "Season search completed. {0} reports downloaded." Also without a singular form ("1 reports downloaded."). {0} is the sum for the whole command (all searches of the season are judged together). It stays as message after the end, but only in memory.

*Quelle: src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs Execute*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8. What the number in the message does not count</summary>

Not counted are: rejected releases; releases the indexer no longer has; releases the download client refused with another error (only a warning in the log); and releases PARKED as pending. Parked are: (a) download client unavailable or login failed -&gt; reason DownloadClientUnavailable; (b) releases whose only rejections are temporary, above all the minimum age for Usenet ("Only {0} minutes old, minimum age is {1} minutes") or an indexer that was blocked meanwhile -&gt; reason Delay. A parked release is judged again at the next RSS sync and can be grabbed then, although the command said 0. Parked releases (except those stored as fallback) are shown in Sonarr's queue.

*Quelle: src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs ProcessDecisions, PreparePending, ProcessDecisionInternal; src/NzbDrone.Core/DecisionEngine/Specifications/MinimumAgeSpecification.cs; src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs GetPendingQueue; src/NzbDrone.Core/Indexers/RssSyncService.cs Sync*

**Nachgeprüft:** incomplete. The cases are right, these are missing (both tags). (1) After the FIRST "client unavailable" or "login failed", every further release of the same protocol in this command is parked without a try (src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs: `usenetFailed = true;` / `torrentFailed = true;`). (2) The same reason is used when no client of that protocol is switched on or no client fits the tags (DownloadService.cs: "Download client isn't configured yet", DownloadClientProvider.cs). (3) Parked releases come back only through an RSS sync: with RSS interval 0 never (Jobs/TaskManager.cs: `.Where(c => c.Interval > 0 && ...`), and not while their indexer is blocked (Pending/PendingReleaseService.cs GetPending -&gt; FilterBlockedIndexers). They are then judged by the RSS rules, so monitored, history, delay profile and "Proper for old file" DO apply; if rejected for good they are deleted (RemoveRejected). (4) GET /api/v3/queue shows only the best parked release per episode, with status "delay" or "downloadClientUnavailable" in both versions; nothing has reached a client then. (5) Also not counted: a release whose file could not be fetched from the indexer (ReleaseDownloadException in DownloadService.cs; only a warning in the log, and the indexer gets a failure entry). (6) A third temporary reason that parks is "Ambiguous numbering" (SceneMappingSpecification.cs).

</details>

<details>
<summary>8. status and result after success, exception, restart in the middle</summary>

Success: status "completed", result "successful", also with 0 reports. Exception: status "failed", message "Failed", field exception with the full text and stack trace, result stays "unknown" (never "unsuccessful" for these two). Sonarr ended in the middle: at the next start a command that was running becomes "orphaned" (ended = time of the start, result "unknown", no message) and is not repeated; commands that were only queued are queued again with the same id and do run. All values of status: queued, started, completed, failed, aborted, cancelled, orphaned (aborted and cancelled are never set in the files read); of result: unknown, successful, unsuccessful.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs ExecuteCommand; src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Complete, Fail, Requeue, Handle(ApplicationStartedEvent); src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs OrphanStarted; CommandStatus.cs; CommandResult.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8./9. What is lost once the command is no longer in memory</summary>

The database row has neither the message (excluded from the mapping) nor the final result (at the end only EndedAt, Status, Duration and Exception are written; Result keeps the value from the insert). After the memory cleanup or a restart, GET /api/v3/command/{id} therefore shows status "completed" but result "unknown" and no message. The number grabbed can then no longer be read from the command.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs End; src/NzbDrone.Core/Datastore/TableMapping.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>9. How long GET /api/v3/command/{id} finds a finished command</summary>

Complete with message and result: at least 5 minutes after the end. The cleanup runs as the scheduled command MessagingCleanup (every 5 minutes, scheduler tick 30 seconds, priority Low) and in the daily housekeeping, so it usually disappears from memory about 5 to 11 minutes after the end, later if the command queue is busy. After that the row still comes from the database (without message and result) until 1 day after the end; the same cleanup deletes it then. Afterwards the answer is 404 Not Found. GET /api/v3/command (the list) only shows commands that are still in memory.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Get, All, CleanCommands; src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs Trim; src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Jobs/Scheduler.cs; src/NzbDrone.Core/Housekeeping/Housekeepers/CleanupCommandQueue.cs; src/Sonarr.Http/REST/RestController.cs GetResourceByIdWithErrorHandler*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>10. No indexer with automatic search, or all temporarily disabled</summary>

Yes, it still ends as "completed"/"successful" with "... search completed. 0 reports downloaded." The list of indexers leaves out those with invalid settings, those without automatic search, those temporarily disabled after failures, and those whose tags do not fit the series. With none left the messages are "Searching indexers for ... 0 active indexers" and "No results found". The only lasting sign is that lastSearchTime does NOT change. To see it beforehand: the health check IndexerSearchCheck warns when no indexer has automatic search on or when all of them are unavailable because of failures.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs Dispatch; src/NzbDrone.Core/Indexers/IndexerFactory.cs AutomaticSearchEnabled, FilterBlockedIndexers; src/NzbDrone.Core/ThingiProvider/ProviderFactory.cs Active; src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs*

**Nachgeprüft:** incomplete. The core is right. IndexerSearchCheck (type warning) has THREE reasons, tested in this order (src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs, both tags): no automatic search (wikiUrl ends with "#no-indexers-available-with-automatic-search-enabled-sonarr-will-not-provide-any-automatic-search-results"), no INTERACTIVE search ("#no-indexers-available-with-interactive-search-enabled"), all automatic ones blocked ("#indexers-are-unavailable-due-to-failures"). The second one does not matter for these commands and hides the third. The message is translated, so tell them apart by source and wikiUrl. Series tags are not considered: the check can be silent although no indexer fits the series. In addition IndexerStatusCheck (failing for less than 6 hours) and IndexerLongTermStatusCheck (longer) report blocked indexers: error if all, warning with the names if some. The results are kept in memory and only recalculated when an indexer is added, changed or deleted, when its block status changes (about 5 seconds later), at the start and every 6 hours (HealthCheckService.cs, Jobs/TaskManager.cs); a block that simply runs out triggers nothing, so a warning can be outdated. No API field tells which indexer is blocked until when (no DisabledTill/GetBlockedProviders in src/Sonarr.Api.V3, both tags).

</details>

<details>
<summary>10. Indexers active, but every request fails</summary>

Every error (timeout, request limit, wrong key, ...) is caught, logged and recorded for the indexer; the command ends "completed"/"successful" with "0 reports downloaded" and lastSearchTime IS written. So neither the command nor lastSearchTime shows that nothing was really searched. The failing indexers are then left out for a while: back-off steps 0, 1 min, 5 min, 15 min, 30 min, 1 h, 3 h, 6 h, 12 h, 24 h; after a request limit at least 1 hour or the Retry-After time.

*Quelle: src/NzbDrone.Core/Indexers/HttpIndexerBase.cs FetchReleases; src/NzbDrone.Core/ThingiProvider/Status/ProviderStatusServiceBase.cs; src/NzbDrone.Core/ThingiProvider/Status/EscalationBackOff.cs; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs DispatchIndexer*

**Nachgeprüft:** incomplete. The core is right, more precisely (both tags): (1) The list of active indexers is built anew for every single search of a command (`_indexerFactory.AutomaticSearchEnabled()` in Dispatch, src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs). An indexer that fails in the first search is already missing in the next ones of the same command (anime season, specials); if none is left, these show "0 active indexers" and write NO lastSearchTime for their episodes. (2) Back-off (ThingiProvider/Status/ProviderStatusServiceBase.cs, EscalationBackOff.cs): the first failure blocks for 1 minute ("0" is only the state without failure); connection and DNS failures do not raise the step; in the first 15 minutes after the start there is no raise and at most 5 minutes (except request limits); a request limit uses Retry-After, or 1 hour if there is none, rounded UP to the next step; a later success lifts the block but lowers the step by only one. (3) After the first error the remaining requests of this indexer in this search are dropped, results of finished requests are kept (Indexers/HttpIndexerBase.cs FetchReleases).

</details>

<details>
<summary>11. File with two episodes (S01E01E02): is one EpisodeSearch with the first id enough?</summary>

On Sonarr's side yes. It searches S01E01; a release S01E01E02 is accepted because its episode numbers only have to CONTAIN the searched one, it is mapped to both episodes, and one common episode with the request is enough. It then replaces the double file. A release with only one of the two episodes is rejected: "Episode file on disk contains more episodes than this release contains". Only the searched id gets a new lastSearchTime, the second episode keeps its old one. Whether the indexer returns double-episode releases for ep=1 depends on the indexer (open).

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/Search/EpisodeRequestedSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/SameEpisodesGrabSpecification.cs; src/NzbDrone.Core/DecisionEngine/Specifications/SameEpisodesSpecification.cs; src/NzbDrone.Core/Parser/ParsingService.cs GetStandardEpisodes*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>11. File with two episodes: what a search with both ids does</summary>

Two separate searches one after the other, each with its own requests, decisions and grabs; nothing recognises that both ids are one file. The final message only has the number of the second search; an exception in the first prevents the second; both episodes get a lastSearchTime. Risk of taking the same release twice: the second search is compared with Sonarr's queue, which is refreshed at the earliest 5 seconds after a grab, and the history check is skipped in searches. If the second search is judged before that refresh, the same release can be grabbed again (concluded from the code, not tested).

*Quelle: src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs Execute(EpisodeSearchCommand); src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs; src/NzbDrone.Core/Queue/QueueService.cs; src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary><b>Offen geblieben und überraschend</b></summary>

- Everything was read from the source, nothing was run and no Sonarr was contacted. Tags read: v4.0.10.2544 (first 4.0.10 build) and v4.0.20.3014 (newest v4.0.\* tag, exists). The main branch has the same six core files as v4.0.20.3014.
- The exact JSON body of the 404 answer (and of the framework's own 400 answers) comes from ASP.NET, not from Sonarr's source: rely on the status code only.
- Whether an indexer returns S01E01E02 releases for a request with ep=1 depends on the indexer.
- The possible double grab when both ids of a double-episode file are sent is concluded from the code (5 second delay of the queue refresh), not tested.
- Sending a "body" field in the POST (for example by posting a received command back): the reading side of the JSON converter seems to call itself endlessly; not tested, so never send that field.
- The requests of indexer types other than Newznab/Torznab were not read.
- lastSearchTime in Sonarr v3 and in tags with build numbers 5xxx (for example v4.0.0.5745, no EpisodeResource.cs at that path) was not checked; not relevant for 4.0.10 and newer.
- Radarr's MoviesSearch is not part of this topic and was not read here.
- "completed" + "successful" + "0 reports downloaded" is also the result when no indexer was active, when every indexer failed, when all releases were rejected and when the download client was unavailable. A changed lastSearchTime only proves that at least one indexer was active, not that one answered.
- message and result exist only in memory (at least 5 minutes after the end). Poll until the end and store them; read later, the same command shows status completed, result unknown and no message.
- With several episodeIds the final message has only the number of the last id, and one bad id stops the rest. Send one id per command.
- 201 is also returned for ids that do not exist and for an equal command that was already queued or running (then with the old id and the old queued time).
- EpisodeSearch ignores monitored completely, for the episode and for the series. The tool must check both itself, plus the season if it wants to respect it (SeasonSearch does not look at the season flag).
- SeasonSearch of a standard season asks the indexers even if nothing in it is monitored or wanted, and sets lastSearchTime for all episodes of the season.
- SeasonSearch is not a "missing only" search: existing files do not reduce the searches, and one file that meets the cutoff, one unmonitored or one not yet aired episode is enough to reject every season pack.
- SeasonSearch of an anime season sends one extra search per monitored aired episode, with at least 2 seconds between requests to the same indexer: many requests, minutes of runtime, so use generous time limits and count it as many searches against indexer limits.
- A missing or misspelled seasonNumber becomes 0 = specials, without an error. A missing episodeIds fails, an empty list "succeeds" without a message.
- API commands count as started by the user (trigger manual): delay profiles are skipped. This cannot be changed from outside.
- 0 in the message does not mean that nothing will come: releases parked because the download client was unavailable or because of the minimum age (Usenet) can be grabbed by a later RSS sync. Look at the queue as well.
- If no indexer is active, lastSearchTime does not change: a tool that always takes the item with the oldest lastSearchTime would pick the same item for ever. Keep an own record of what was sent.
- Interactive searches by the user in Sonarr also change lastSearchTime.
- For a double-episode file only the searched id gets a new lastSearchTime; the second id would look as if it was never searched.
- The text has no singular: "1 reports downloaded." A pattern must accept a number followed by "reports downloaded."
- "failed" comes with result "unknown", not "unsuccessful"; decide by status first, then result.
- Times have whole seconds only (fractions are cut off): allow tolerance when comparing queued or lastSearchTime with the own send time.
- Only 3 threads for everything, and RSS sync, housekeeping and cleanup have a lower priority than API commands: many queued searches hold these back. Send one search at a time and wait for its end.
- DELETE /api/v3/command/{id} only works for a queued command (409 otherwise) and removes it only from memory: its database row stays queued and the search is run after the next restart of Sonarr.
- The standard User-Agent header is not recorded (the code reads a header named "UserAgent").
- When Sonarr is ended, a running search is cut off and shows as "orphaned" after the start; it is not repeated. While starting, the API answers 503.
- Coming version (branch develop, not released, read as an outlook): an anime season in which all episodes have aired or air within 24 hours gets only the season search and no longer one search per episode; a season without episodes returns early with 0, before the series is loaded, so an unknown seriesId would no longer fail there. CommandController and CommandQueueManager are unchanged there.
- Neither command looks at Sonarr's queue, the free disk space or the download client BEFORE asking the indexers. Only the Missing/CutoffUnmet commands leave out queued episodes first (`var queue = _queueService.GetQueue()`, src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs, both tags). For EpisodeSearch and SeasonSearch the queue only counts afterwards, release by release (QueueSpecification.cs). The tool must check the queue itself, otherwise it spends indexer requests and changes lastSearchTime for nothing.
- Disk full: src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs (both tags) rejects every release that would not fit on the disk of the series folder ("Importing after download will exceed available disk space" or "Not enough free space (...) to import after download: ... (Settings: Media Management: Minimum Free Space)"). The command still ends completed/successful with 0. The check is skipped when SkipFreeSpaceCheckWhenImporting is on or the space cannot be read.
- The reasons for a 0 are never visible in the command: they only go to the debug log ("Release '{0}' from '{1}' rejected for the following reasons: {2}", src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs, both tags). GET /api/v3/release shows them, but that is a new full search and writes lastSearchTime again.
- Runtime: every HTTP request to an indexer may take up to 100 seconds (`cts.CancelAfter(TimeSpan.FromSeconds(100));`, src/NzbDrone.Common/Http/Dispatchers/ManagedHttpDispatcher.cs, both tags) and a search waits for ALL indexers (`Task.WhenAll`). One hanging indexer therefore holds up even a single EpisodeSearch for 100 seconds or more. The command itself has no time limit and cannot be cancelled once it runs (409).
- Open point "other indexer types" settled (request generators under src/NzbDrone.Core/Indexers/, no change between the tags). Several types count as active but send NOTHING for some searches, and lastSearchTime is still written: HDBits for specials and for single anime episodes (the query is built but never added, HDBitsRequestGenerator.cs lines 24-41); FileList for daily series and specials; Nyaa for daily, and for standard series unless animeStandardFormatSearch is on; Fanzub for single standard episodes, daily and specials, and for seasons unless that option is on. BroadcastheNet searches by TVDB id with TVDB numbers, FileList by IMDb id and then by title, HDBits by TVDB id. IPTorrents, TorrentRss and Torrentleech have no search.
- Open point "body field" settled as far as the source allows: PolymorphicWriteOnlyJsonConverter.Read calls `JsonSerializer.Deserialize<T>(ref reader, options)` for the same type again (src/NzbDrone.Common/Serializer/System.Text.Json/PolymorphicWriteOnlyJsonConverter.cs) and `public Command Body { get; set; }` is readable from outside (CommandResource.cs), both tags. That is an endless recursion, and a stack overflow would end the whole Sonarr process (concluded, not tested). Never post a received command back. In tag v5.0.0.3190 the setter is internal.
- An EpisodeSearch of one standard episode is not always one search either: there is one search per different combination of release season, release episode and search mode (ReleaseSearchService.cs SearchSingle, Definitions/SceneEpisodeMapping.cs Equals, both tags), one after another.
- Addition on DELETE /api/v3/command/{id}: the database row stays queued and has no EndedAt, so GET {id} keeps answering 200 with status "queued", and the 1-day cleanup never removes it until it has run after the next restart (src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs Cancel, Get, Requeue; CommandRepository.cs Trim, both tags). Do not wait for the end of a deleted command.
- Anime specials without an absolute number are searched differently by the two commands: SeasonSearch of season 0 uses `AbsoluteEpisodeNumber = ... ?? 0` and asks for "&lt;title&gt; 00", which is hardly useful, while EpisodeSearch of the same special searches with the episode title (ReleaseSearchService.cs SearchAnime and EpisodeSearch, both tags).
- Daily series, season search: if two searched episodes have the same air date, `searchCriteria.Episodes.SingleOrDefault(e => e.AirDate == airDate)` throws (src/NzbDrone.Core/Parser/ParsingService.cs GetDailyEpisode) and releases of that date are rejected as "Unexpected error processing release" (DownloadDecisionMaker.cs), both tags. Send EpisodeSearch for such days.
- lastSearchTime can be set back: a series refresh reads all episodes at its start and writes whole rows at its end (src/NzbDrone.Core/Tv/RefreshEpisodeService.cs lines 35 and 128, both tags). A search finishing in between can lose its new value (concluded, not tested).
- Differences for quality profiles without upgrades: old text in v4.0.10.2544 "Another release is queued and the Quality profile does not allow upgrades", new in v4.0.20.3014 "Release in queue and Quality Profile '{0}' does not allow upgrades" and "Existing file on disk and Quality Profile '{0}' does not allow upgrades". The newest also compares the custom format score with MinFormatScore instead of CutoffFormatScore in that case (UpgradableSpecification.cs). The release is rejected in both.
- New health warning from tag v4.0.19.3006 on, absent in v4.0.10.2544: AllowedHostsCheck ("#allowed-hosts-not-configured") when "Allowed Hosts" is empty and authentication is not required for all addresses (src/NzbDrone.Core/HealthCheck/Checks/AllowedHostsCheck.cs). It has nothing to do with indexers or download clients, so the tool must not treat every health entry as trouble.
- Shutdown: a running search is cut off only in the console/Linux/Docker/service program, which ends with Environment.Exit (src/NzbDrone.Console/ConsoleApp.cs). The Windows tray program has no such call (src/NzbDrone/WindowsApp.cs) and the command threads are foreground threads (CommandExecutor.cs `new Thread(ExecuteCommands)`), so there the process waits for the running search. Both tags; whether its end is still stored then is open.
- Outlook: the develop state now has tag v5.0.0.3190. Besides the changes named in the report, the result value "indeterminate" was added there (src/NzbDrone.Core/Messaging/Commands/CommandResult.cs), used only by file deletion and series refresh, not by the searches. The tool should tolerate unknown result values.
- Other open points: the 404 and the framework's 400 bodies are ASP.NET ProblemDetails objects because of IApiBehaviorMetadata (src/Sonarr.Http/VersionedApiControllerAttribute.cs); relying on the status code is right. The main branch is identical to v4.0.20.3014 in all folders of this topic (commands, messaging, search, download, decisions, indexers, jobs), not only in six files. Still open: whether an indexer returns S01E01E02 for ep=1, and the double grab when both ids are sent (only concluded).

</details>

## Entscheidungen der Apps

51 Aussagen, jede von einem zweiten Agent am Quellcode nachgeprüft.

<details>
<summary>0a. Is a command from POST /api/v3/command user invoked?</summary>

Yes: user invoked, but NOT interactive. The controller pushes every command with CommandTrigger.Manual; a 'trigger' value sent in the request body is overwritten. The handlers of MoviesSearch, EpisodeSearch and SeasonSearch compute userInvokedSearch = (message.Trigger == CommandTrigger.Manual) and always pass interactiveSearch = false. Answer: 201 Created with the command object.

*Quelle: src/Radarr.Api.V3/Commands/CommandController.cs and src/Sonarr.Api.V3/Commands/CommandController.cs (POST handler); src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, Push*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>0b. What MoviesSearch does</summary>

Takes movieIds and searches ALL of them: the filter 'monitored and available' is bypassed for a user invoked command. Order: oldest lastSearchTime first. Per movie: MovieSearch(id, userInvokedSearch=true, interactiveSearch=false), then the accepted releases are processed in order of preference. An exception while searching one movie is caught (log 'Unable to search for movie: \[{0}\]') and the next movie follows. Final command message: 'Completed search for {0} movies. {1} reports downloaded.'

*Quelle: src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs, Execute(MoviesSearchCommand) and SearchForBulkMovies*

**Nachgeprüft:** incomplete. Right per movie, but the try/catch covers only the indexer search itself. Loading the movies and processing the decisions are outside it. All ids are loaded first (GetMovies -&gt; BasicRepository.Get(ids)), and that throws ApplicationException 'Expected query to return {ids.Count()} rows but returned {result.Count}' as soon as ONE id does not exist or is listed twice. The whole command then ends as 'failed' and NO movie is searched. Send only existing ids, each once; one movie per command is safest. Files: src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs, src/NzbDrone.Core/Datastore/BasicRepository.cs; same in Radarr v5.10.4.9218 and v7.1.2.11103.

</details>

<details>
<summary>0c. What EpisodeSearch does</summary>

Takes episodeIds and handles them one after the other: EpisodeSearch(id, userInvokedSearch=true, interactiveSearch=false); monitoredOnly is false inside. There is no try/catch: an exception, for example a daily series episode without air date ('Air date is missing'), makes the whole command fail and the remaining ids are not searched. The message 'Episode search completed. {0} reports downloaded.' is written per episode, so at the end only the one of the LAST episode is visible. One episode per command gives a usable count.

*Quelle: src/NzbDrone.Core/IndexerSearch/EpisodeSearchService.cs, Execute(EpisodeSearchCommand); src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, EpisodeSearch*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>0d. What SeasonSearch does</summary>

Takes seriesId and seasonNumber and calls SeasonSearch(seriesId, seasonNumber, missingOnly=false, monitoredOnly=true, userInvokedSearch=true, interactiveSearch=false). So episodes that already have a file are searched too (upgrades possible), and unmonitored episodes are refused later by the decision engine. Final message: 'Season search completed. {0} reports downloaded.'

*Quelle: src/NzbDrone.Core/IndexerSearch/SeasonSearchService.cs, Execute(SeasonSearchCommand)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>0e. Equal command already queued or running</summary>

If an equal command is already queued or started, nothing new is created and the EXISTING command (its id) is returned. Equality looks only at the type and the properties declared in the command class itself (movieIds / episodeIds compared as sets, seriesId, seasonNumber) and ignores the trigger. The app pushes the same commands itself after a failed download, without a trigger (Unspecified). If such a command is still waiting or running, the tool gets that one back and it runs as NOT user invoked: the delay profile applies, in Radarr also the monitored and availability checks. Check the field 'trigger' in the answer: 'manual' or 'unspecified'.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandEqualityComparer.cs, Equals; CommandQueueManager.cs, Push; src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs*

**Nachgeprüft:** incomplete. Comparison and returned existing command are right. The consequences of a returned command that is not 'manual' are incomplete: (1) Radarr drops unmonitored or unavailable movies before any indexer is asked: `.Where(m => (m.Monitored && m.IsAvailable()) || userInvokedSearch)` (src/NzbDrone.Core/IndexerSearch/MoviesSearchService.cs, Radarr v5.10.4.9218 and v7.1.2.11103). (2) Radarr v7.1.2.11103 then also applies PendingSpecification (temporary rejection): 'Release containing at least one matching movie is already pending, delaying pushed release' (src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/PendingSpecification.cs; does not exist in v5.10.4.9218). (3) In Sonarr an EpisodeSearch without trigger Manual still accepts UNMONITORED episodes: monitoredOnly is always false there, and MonitoredEpisodeSpecification looks at MonitoredEpisodesOnly, not at the trigger (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs, Sonarr v4.0.10.2544 and v4.0.20.3014).

</details>

<details>
<summary>0f. Spelling of names and values in the answers</summary>

Property names and enum values are camelCase. Properties that are null are left out completely, not sent as null. Command status: queued, started, completed, failed, aborted, cancelled, orphaned. result: unknown, successful, unsuccessful. trigger: unspecified, manual, scheduled. A search that ends normally is completed / successful with the last progress message, also when nothing was found or grabbed. An exception gives status failed, message 'Failed' and the full text in 'exception'.

*Quelle: src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs, ApplySerializerSettings (used in src/NzbDrone.Host/Startup.cs, AddJsonOptions); src/Radarr.Api.V3/Commands/CommandResource.cs, src/Sonarr.Api.V3/Commands/CommandResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1a. Delay profile</summary>

Skipped completely for a user invoked search (log 'Ignoring delay for user invoked search'). The best accepted release is grabbed at once. Only the preferred protocol of the delay profile still counts, as a sort criterion.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/DelaySpecification.cs, IsSatisfiedBy; src/NzbDrone.Core/DecisionEngine/DownloadDecisionComparer.cs, CompareProtocol*

**Nachgeprüft:** incomplete. The delay is skipped, right. But it is not only the preferred protocol that still counts: the switches enableUsenet / enableTorrent of the delay profile remain a hard rule in every search (permanent rejection). Texts: 'Usenet is not enabled for this movie' / 'Torrent is not enabled for this movie' (Radarr), 'Usenet is not enabled for this series' / 'Torrent is not enabled for this series' (Sonarr). The profile is chosen by the tags of the movie or series (`_delayProfileService.BestForTags(...)`). File: src/NzbDrone.Core/DecisionEngine/Specifications/ProtocolSpecification.cs, all four tags of the report.

</details>

<details>
<summary>1b. Can an unmonitored movie be downloaded?</summary>

YES. The monitored check is skipped for a user invoked search (log 'Skipping monitored check during search'). MoviesSearch downloads an unmonitored movie like any other. The tool must check 'monitored' itself right before sending.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredMovieSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1c. Availability (minimum availability)</summary>

Skipped for a user invoked search (log 'Skipping availability check during search'). A movie that is not yet available according to its minimum availability can be downloaded. The tool must check 'isAvailable' itself. Sonarr has no such specification.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/AvailabilitySpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1d. Can an unmonitored episode be downloaded by EpisodeSearch?</summary>

YES. EpisodeSearch sets MonitoredEpisodesOnly = false, and then the monitored check is skipped (log 'Skipping monitored check during search'). This holds even if the whole series is unmonitored. The tool must check the monitored flag of the episode AND of the series itself.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs, IsSatisfiedBy; src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, EpisodeSearch*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1e. Can unmonitored episodes be downloaded by SeasonSearch?</summary>

NO. SeasonSearch sets MonitoredEpisodesOnly = true, so the check applies although the search is user invoked: 'Series is not monitored', 'Episode is not monitored', 'One or more episodes is not monitored'. For a standard series the indexers are asked anyway, even if everything is unmonitored; only the results are refused.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1f. History (grabbed in the last 12 hours), Proper and deleted-file checks</summary>

HistorySpecification (protects against grabbing again within 12 hours) is skipped for EVERY search, not only user invoked ones (log 'Skipping history check during search'). ProperSpecification (propers switched off, file older than 7 days) and the deleted-file check are skipped for every search too. So the app has no protection against grabbing a second time shortly after the first grab other than the queue check.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/HistorySpecification.cs, ProperSpecification.cs, DeletedMovieFileSpecification.cs (Radarr), DeletedEpisodeFileSpecification.cs (Sonarr), PendingSpecification.cs (Radarr)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1g. Blocklist, minimum age and everything else that still applies</summary>

No exception for searches in: AcceptableSize, AlreadyImported, BlockedIndexer, Blocklist, CustomFormatAllowedByProfile, FreeSpace, MaximumSize, MinimumAge, NotSample, Protocol, QualityAllowedByProfile, Queue, RawDisk, ReleaseRestrictions, Repack, Retention, IndexerTag, TorrentSeeding, UpgradeAllowed, UpgradeDisk; Radarr also HardcodeSubs, Language, RequiredIndexerFlags; Sonarr also AnimeVersionUpgrade, FullSeason, MultiSeason, SameEpisodesGrab, SplitEpisode. Blocklist: 'Release is blocklisted' (permanent). MinimumAge: usenet only, in minutes, 0 = off: 'Only {0} minutes old, minimum age is {1} minutes'. MinimumAge and BlockedIndexer are TEMPORARY rejections: the release goes to the pending list (reason Delay) and the next accepted release is still tried in the same run. Reasons for a rejection are only written to the debug log, never to the command.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/BlocklistSpecification.cs, MinimumAgeSpecification.cs and the other files of that folder; src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions*

**Nachgeprüft:** incomplete. What is listed is right, but rules are missing, and Sonarr has a third TEMPORARY rejection. Missing in Sonarr v4.0.10.2544 and v4.0.20.3014: SceneMappingSpecification ('Ambiguous numbering', or literally '{0} has ambiguous numbering'; only if the scene mapping has the origin 'mixed'; `Type => RejectionType.Temporary`, so the release goes to the pending list), SeasonPackOnlySpecification, and the rules that exist only for searches in src/NzbDrone.Core/DecisionEngine/Specifications/Search/: EpisodeRequested ('Episode wasn't requested' or 'Episode wasn't requested: {season}x{episode}'), SeasonMatch ('Wrong season'), Series ('Wrong series'), SingleEpisodeSearchMatch. Missing in Radarr v5.10.4.9218 and v7.1.2.11103: Search/MovieSpecification ('Wrong movie'). A release goes to the pending list only if ALL its rejections are temporary; one permanent rejection drops it (src/NzbDrone.Core/DecisionEngine/DownloadDecision.cs).

</details>

<details>
<summary>2a. What decides if the item is already in the queue</summary>

QueueSpecification applies to searches without exception. For every queue entry of the same movie (Radarr) or of the same series with an overlapping episode (Sonarr) the new release must be an upgrade over the queued one. Entries in state failedPending are ignored. Rejected if the queued release already meets the cutoff (Radarr 'Quality for release in queue already meets cutoff: {0}', Sonarr 'Release in queue already meets cutoff: {0}') or if the new one is no upgrade by the same logic as for files: 'Release in queue is of equal or higher preference: {0}', 'Release in queue is of equal or higher revision: {0}', 'Release in queue meets quality cutoff: {0}', 'Release in queue meets Custom Format cutoff: {0}', 'Release in queue has an equal or higher Custom Format score: {0}', 'Release in queue has Custom Format score within Custom Format score increment: {0}', 'Release in queue and Quality Profile '{0}' does not allow upgrades', 'Proper downloading is disabled'.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2b. Can a search lead to two downloads of the same item?</summary>

YES. A release that is better than the one being downloaded is grabbed on top of it, and nothing cancels or removes the first download. Within one command run only one release per movie or per overlapping episode is grabbed. The app's own 'missing' searches leave out everything that is in the queue; MoviesSearch, EpisodeSearch and SeasonSearch do NOT. To avoid double downloads the tool must itself refuse to search while the item is in the queue.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs; src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, IsMovieProcessed / IsEpisodeProcessed; comparison: MoviesSearchService.cs, Execute(MissingMoviesSearchCommand)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2c. Blind spots of the queue check</summary>

The check uses an in-memory list that is only replaced after the download clients were asked. After a grab the refresh is queued 5 seconds later (RefreshMonitoredDownloads, priority High), otherwise every minute (Sonarr fixed 1; Radarr setting checkForFinishedDownloadInterval, default 1, at least 1). Until then another search does not see the first grab, and because the 12 hour history check is skipped the SAME release can be grabbed twice. This also concerns several ids in one EpisodeSearch and commands running in parallel. The list is empty after an app start until the first refresh. If a client cannot be reached during a refresh, its entries disappear ('Unable to retrieve queue and history items from &lt;name&gt;'); clients in backoff are not asked at all. Imported, failed and ignored items are not in the list; with completed download handling switched off finished ones are missing too.

*Quelle: src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs (constructor, Refresh, ProcessClientDownloads, DownloadIsTrackable); src/NzbDrone.Core/Queue/QueueService.cs; src/NzbDrone.Core/Jobs/TaskManager.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2d. Queue as shown by the API versus queue as used by the engine</summary>

GET /api/v3/queue (paged), /api/v3/queue/details (not paged) and /api/v3/queue/status return the tracked downloads PLUS the pending releases (only the best pending one per movie/episode, without reason Fallback). The decision engine looks only at the tracked downloads. An entry with status 'delay' or 'downloadClientUnavailable' is a pending release: nothing is downloading yet, and a search can still grab. /queue leaves out entries without a known item unless includeUnknownMovieItems / includeUnknownSeriesItems = true (default false). /queue/details filters by movieId (Radarr) or seriesId / episodeIds (Sonarr, seriesId wins). status: unknown, queued, paused, downloading, completed, failed, warning, delay, downloadClientUnavailable, fallback. trackedDownloadState: downloading, importBlocked, importPending, importing, imported, failedPending, failed, ignored. Sonarr has one entry per episode, so a pack gives several entries with the same downloadId.

*Quelle: src/Radarr.Api.V3/Queue/ and src/Sonarr.Api.V3/Queue/: QueueController.cs, QueueDetailsController.cs, QueueStatusController.cs; src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue*

**Nachgeprüft:** incomplete. Content right, but details a tool needs are missing. (1) /queue returns only 10 entries per page unless pageSize is given: `PageSize = requestResource.PageSize ?? 10` (src/Radarr.Http/PagingResource.cs, src/Sonarr.Http/PagingResource.cs, all four tags). (2) /queue/details is not paged and, without a filter, always contains entries without a known item. (3) /queue/status gives only totalCount, count, unknownCount, errors, warnings, unknownErrors, unknownWarnings; totalCount is queue plus pending, and in Sonarr it counts episodes, not downloads. (4) The JSON fields are 'sizeleft' and 'timeleft' (lower-case l); the newest versions mark them as obsolete ('Will be replaced by SizeLeft'), so accept both spellings. (5) Pending entries have no downloadId, trackedDownloadState or trackedDownloadStatus. (6) Status 'fallback' is never delivered, because WithoutFallback() leaves those entries out (src/NzbDrone.Core/Download/Pending/PendingReleaseRepository.cs). (7) trackedDownloadStatus: ok, warning, error. (8) Filters of /queue: movieIds / seriesIds, protocol, languages, quality. quality is a single number in Radarr v5.10.4.9218 and Sonarr v4.0.10.2544, a list in Radarr v7.1.2.11103 and Sonarr v4.0.20.3014; 'status' exists only in the latter two. Files: src/Radarr.Api.V3/Queue/\*.cs, src/Sonarr.Api.V3/Queue/\*.cs.

</details>

<details>
<summary>2e. Same release grabbed again after its import (same download id, e.g. torrent hash)</summary>

Radarr v7.1.2 forgets the old entry when the same download id is grabbed again (states imported, failed, ignored), so the download is tracked as new. Sonarr (both versions) and Radarr v5.10.4 have no such handler: the cached entry stays in state imported, so the second download is not in the queue, is not imported again and is invisible to the queue check until the app is restarted or the entry is removed.

*Quelle: src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownloadService.cs, Handle(MovieGrabbedEvent) (Radarr v7.1.2 only) and TrackDownload*

**Nachgeprüft:** incomplete. The version difference is right (only Radarr v7.1.2.11103 has Handle(MovieGrabbedEvent) in TrackedDownloadService, and also StopTrackingMissing for entries that are gone from the client). Wrong is 'or the entry is removed': StopTracking is called only by the delete endpoints of the queue, and these first look the entry up in the visible queue; an imported entry is not in it. So in Radarr v5.10.4.9218 and in both Sonarr tags only an app restart helps. Reason in the code: `if (existingItem != null && existingItem.State != TrackedDownloadState.Downloading)` returns the old entry. Files: src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownloadService.cs, src/Radarr.Api.V3/Queue/QueueController.cs, src/Sonarr.Api.V3/Queue/QueueController.cs.

</details>

<details>
<summary>2f. The queue request can fail in old builds</summary>

If one pending release belongs to a movie/series that was deleted and is not cleaned up yet, old builds return null for the whole pending list and then loop over it, which throws. Everything that calls GetPendingQueue, i.e. the three queue endpoints, then fails until housekeeping has removed the entry. The tool must treat a failing queue request as 'unknown, do not search', never as 'empty'.

*Quelle: src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, IncludeRemoteMovies / IncludeRemoteEpisodes and GetPendingQueue*

**Nachgeprüft:** wrong. The advice is right (treat a failing queue request as 'unknown'), the mechanism is wrong. 'return null' is never reached: IncludeRemoteMovies / IncludeRemoteEpisodes first load all items with GetMovies(ids) / GetSeries(ids), and BasicRepository.Get(ids) throws 'Expected query to return {ids.Count()} rows but returned {result.Count}' if one is missing. That throw is still in the newest versions, so replacing 'return null' by 'continue' is not the actual fix. The fix is the InnerJoin in WithoutFallback(), which no longer reads releases of deleted items for the queue (src/NzbDrone.Core/Download/Pending/PendingReleaseRepository.cs, Radarr v7.1.2.11103, Sonarr from v4.0.10.2624 on). Before that (Radarr v5.10.4.9218, Sonarr v4.0.10.2544 and v4.0.10.2579) it is a plain query for Reason != Fallback. The case is rare: pending releases are deleted together with the movie or series (Handle(MoviesDeletedEvent) / Handle(SeriesDeletedEvent)); only a leftover causes it, until the housekeeping job CleanupOrphanedPendingReleases has run. Files: src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, src/NzbDrone.Core/Datastore/BasicRepository.cs.

</details>

<details>
<summary>3a. Free space: rule at the time of the grab</summary>

Free space of the LIBRARY folder (movie.path / series.path, not the download folder) minus the size reported by the indexer. Result &lt;= 0: 'Importing after download will exceed available disk space'. Result below minimumFreeSpaceWhenImporting (MB): 'Not enough free space ({minimum}) to import after download: {remaining}. (Settings: Media Management: Minimum Free Space)'. Both are permanent rejections. skipFreeSpaceCheckWhenImporting = true switches the check off completely. Unknown free space means accepted ('Unable to get available space for {0}. Skipping'). Defaults: minimumFreeSpaceWhenImporting 100, skipFreeSpaceCheckWhenImporting false. Windows: free space of the drive or share root; Linux: of the mount that holds the path.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs, IsSatisfiedBy; src/NzbDrone.Windows/Disk/DiskProvider.cs, src/NzbDrone.Mono/Disk/DiskProvider.cs; defaults: src/NzbDrone.Core/Configuration/ConfigService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3b. Is the free space check enough to rely on?</summary>

NO. It ignores the disk of the download client, ignores downloads that are queued or running, reserves nothing, and compares each release of a SeasonSearch or of several commands with the same free space. The size comes from the indexer and may be 0 or wrong. The limit is only 100 MB by default. The tool needs its own check: library disk and download disk, minus the remaining size (sizeleft) of the queue, with its own reserve.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3c. Free space at import</summary>

Second, separate check with the PARENT of the item folder: refused with 'Not enough free space' if free space &lt; file size + minimumFreeSpaceWhenImporting. Skipped with skipFreeSpaceCheckWhenImporting = true. All errors while checking lead to 'accept'. If refused, the finished download stays in the queue with a warning (no blocklist entry, no new search) and the import is tried again at each queue refresh, so it goes through by itself once there is space.

*Quelle: src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/FreeSpaceSpecification.cs (Radarr), src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/FreeSpaceSpecification.cs (Sonarr)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3d. Library folder or disk missing</summary>

If the free space cannot be read because the root of the library path does not exist (DirectoryNotFoundException), Radarr v7.1.2 and both Sonarr versions ACCEPT the release: a library disk that is not connected does not stop a download. On Linux the figure of the mount that then holds the path is used, i.e. possibly that of another disk. The tool must check itself that the root folder is accessible.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs, IsSatisfiedBy; src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs (exception in a specification = rejection)*

**Nachgeprüft:** incomplete. The difference between the versions exists only on Windows. DirectoryNotFoundException for a missing root is thrown only by src/NzbDrone.Windows/Disk/DiskProvider.cs. On Linux (src/NzbDrone.Mono/Disk/DiskProvider.cs) the mount that holds the path is used in all four tags, so there Radarr v5.10.4.9218 accepts the release as well. The catch is in src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs of Radarr v7.1.2.11103 and both Sonarr tags, not of Radarr v5.10.4.9218.

</details>

<details>
<summary>4a. Season pack when some episodes already have a good file</summary>

The pack is refused AS A WHOLE. UpgradeDiskSpecification goes through the files of all episodes in the release; the first file that already meets the cutoff or would not be improved rejects the complete release: 'Existing file meets cutoff: {0}', 'Existing file on disk is of equal or higher preference: {0}', 'Existing file on disk is of equal or higher revision: {0}', 'Existing file on disk meets quality cutoff: {0}', 'Existing file on disk meets Custom Format cutoff: {0}', 'Existing file on disk has a equal or higher Custom Format score: {0}' (spelled like this), 'Existing file on disk has Custom Format score within Custom Format score increment: {0}'. Episodes without a file do not matter. So one good file is enough to block every equal pack; the missing episodes then only come as single releases.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/UpgradeDiskSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4b. Season pack with unmonitored episodes</summary>

SeasonSearch: a single unmonitored episode in the pack is enough to refuse the whole pack ('One or more episodes is not monitored'); single releases of the monitored episodes are still possible. EpisodeSearch: the monitored check is skipped, so a multi-episode release that contains the wanted episode may also bring unmonitored ones.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/RssSync/MonitoredEpisodeSpecification.cs, IsSatisfiedBy*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4c. Import of a pack: are good files replaced?</summary>

The import decides PER FILE. Files that are better than the ones in the pack are kept; the others are imported. But then not all expected episodes were imported, so the download is not finished for Sonarr: state importBlocked with 'One or more episodes expected in this release were not imported or missing from the release'; it stays in the queue until somebody deals with it.

*Quelle: src/NzbDrone.Core/MediaFiles/EpisodeImport/ImportDecisionMaker.cs; src/NzbDrone.Core/Download/CompletedDownloadService.cs, Import / VerifyImport*

**Nachgeprüft:** incomplete. 'Per file' and the text are right. Missing: (1) importBlocked is not final; it is checked again at every queue refresh and the import is tried again each time. (2) The download counts as complete when at least as many episodes were imported as the release contains, or when the history shows an import for every episode (VerifyImport). (3) In Sonarr v4.0.20.3014 the state is importPending with the reason of the file, not importBlocked, if only ONE file is left in the folder and it is refused (`if (importResults.Count == 1)` -&gt; RejectedImportService); v4.0.10.2544 does not have this. Files: src/NzbDrone.Core/Download/CompletedDownloadService.cs, src/NzbDrone.Core/Download/RejectedImportService.cs.

</details>

<details>
<summary>4d. Pack or single episodes: what is grabbed, and how many downloads</summary>

Accepted releases are sorted by: quality (with revision, unless propers are set to DoNotPrefer), custom format score, preferred protocol, episode count (full season first; otherwise fewer episodes first, for anime more first), episode number, indexer priority, peers (torrent), age (usenet), size. A pack is therefore only preferred at EQUAL quality, score and protocol. If a single episode has a higher score it is grabbed first, the overlapping pack is then skipped, and all other episodes are fetched one by one. One SeasonSearch can thus start as many downloads as the season has episodes.

*Quelle: src/NzbDrone.Core/DecisionEngine/DownloadDecisionComparer.cs, Compare; src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, IsEpisodeProcessed*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4e. Other rules for packs</summary>

FullSeason: 'Full season release rejected. All episodes haven't aired yet.' (an episode without air date or more than 24 hours in the future). MultiSeason: 'Multi-season releases are not supported'. SeasonPackOnly: 'Last episode in this season aired more than {0} days ago, season pack required.' (only if the indexer setting seasonSearchMaximumSingleEpisodeAge is &gt; 0, standard series, season search). EpisodeSearch never takes a pack: 'Full season pack', 'Wrong season', 'Wrong episode'. SameEpisodesGrab: 'Episode file on disk contains more episodes than this release contains'.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/: FullSeasonSpecification.cs, MultiSeasonSpecification.cs, SeasonPackOnlySpecification.cs, SameEpisodesGrabSpecification.cs, Search/SingleEpisodeSearchMatchSpecification.cs*

**Nachgeprüft:** wrong. The texts are right, but 'EpisodeSearch never takes a pack' is wrong. SingleEpisodeSearchMatchSpecification checks only SingleEpisodeSearchCriteria and AnimeEpisodeSearchCriteria and returns Accept for everything else. For a daily series (DailyEpisodeSearchCriteria) and in the title query for a special of season 0 (SpecialEpisodeSearchCriteria) a season pack that contains the episode passes and can be grabbed. For anime 'Full season pack' applies only outside a SeasonSearch (`FullSeason && !animeEpisodeSpec.IsSeasonSearch`). A release with several episodes that contains the wanted one passes this rule in any case. SeasonPackOnly does not apply to a request with exactly one episode (`searchCriteria.Episodes.Count == 1` -&gt; accept). When it applies, a SeasonSearch refuses all single releases; together with 4a (one good file blocks the pack) SeasonSearch can then bring nothing at all, and only EpisodeSearch helps. Further texts: 'Split episode releases are not supported'; AnimeVersionUpgrade 'Existing release group is unknown', 'Release group is unknown', '{0} does not match existing release group {1}'. Files: src/NzbDrone.Core/DecisionEngine/Specifications/Search/SingleEpisodeSearchMatchSpecification.cs, src/NzbDrone.Core/DecisionEngine/Specifications/SeasonPackOnlySpecification.cs, same in Sonarr v4.0.10.2544 and v4.0.20.3014.

</details>

<details>
<summary>4f. What SeasonSearch asks the indexers</summary>

Standard series: one season request per scene season mapping. If a mapping contains exactly ONE episode, it is searched as a single episode, so packs are refused there. Season 0: a title query plus one search per monitored special. Anime: one per scene season plus one per monitored aired episode. Daily: one per year. For anime, daily and specials one command can therefore cause many indexer requests.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, SeasonSearch, SearchSpecial, SearchAnimeSeason, SearchDailySeason*

**Nachgeprüft:** incomplete. Broadly right; more exactly (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, Sonarr v4.0.20.3014): Season 0: one title query per monitored special and scene title, plus a normal single search per monitored special (again once per scene mapping). Daily: once per calendar year, only monitored episodes with an air date; a year with exactly ONE such episode is searched as a single day. Anime: the additional single searches run only for episodes that are monitored AND have already aired. The differences named for v4.0.10.2544 are right.

</details>

<details>
<summary>5a. Can something be grabbed that is worse than the existing file?</summary>

Never a lower QUALITY according to the order of the profile, but a lower custom format SCORE is possible. Order in IsUpgradable: (1) higher quality and cutoff not met: accepted WITHOUT looking at the score; (2) lower quality: rejected; (3) same quality, higher revision (PROPER/REPACK) and propers not set to DoNotPrefer: accepted WITHOUT looking at the score; (4) upgrades not allowed: rejected; (5) lower revision: rejected; (6) higher quality but cutoff met: rejected; (7) new score &lt;= current score: rejected; (8) current score &gt;= cutoffFormatScore: rejected; (9) below current score + minUpgradeFormatScore: rejected; (10) otherwise accepted. Qualities in one group of the profile count as equal. So a release without the wanted language can replace a good one if it has a higher quality or is a PROPER.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/UpgradableSpecification.cs, IsUpgradable and IsUpgradeAllowed; UpgradeDiskSpecification.cs; UpgradeAllowedSpecification.cs*

**Nachgeprüft:** incomplete. The order is right, with these gaps: (a) Before IsUpgradable comes the check 'Existing file meets cutoff' (CutoffNotMet): if quality cutoff AND format cutoff are met, only a higher revision of exactly the same quality still gets through. (b) Step 3 is not limited to the same quality: once the quality cutoff is met but the format cutoff is not, a PROPER/REPACK of a HIGHER quality is accepted too, without looking at the score. (c) Step 5 applies only if propers are not set to DoNotPrefer. (d) With upgradeAllowed = false the quality cutoff is the lowest allowed quality in all versions; the format cutoff is then minFormatScore in Radarr v7.1.2.11103 and Sonarr v4.0.20.3014, but cutoffFormatScore in Radarr v5.10.4.9218 and Sonarr v4.0.10.2544, which also have `qualityProfile.UpgradeAllowed &&` in step 8. (e) The last sentence is true only for languages that are preferred through custom formats. In Radarr the language of the quality profile is a hard rule, also for searches: '{0} is wanted, but found {1}' or 'Original Language ({0}) is wanted, but found {1}'; only 'Any' switches it off. Files in src/NzbDrone.Core/DecisionEngine/Specifications/: UpgradableSpecification.cs and UpgradeDiskSpecification.cs (all four tags), LanguageSpecification.cs (Radarr v5.10.4.9218 and v7.1.2.11103).

</details>

<details>
<summary>5b. Can the import replace a file by a worse one?</summary>

Import rules: lower quality is refused ('Not an upgrade for existing movie file. Existing quality: {0}. New Quality {1}.' / '... existing episode file(s). ...'); same quality with lower revision is refused ('Not a quality revision upgrade for existing movie file(s)' / '... episode file(s)'); same quality with LOWER score is refused ('Not a Custom Format upgrade for existing movie file(s)' / '... episode file(s)' plus details). But an EQUAL score is accepted (file replaced by an equal one), and higher quality with a lower score is accepted. The cutoff and 'upgrades allowed' are not checked at import.

*Quelle: src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/UpgradeSpecification.cs (Radarr), src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/UpgradeSpecification.cs (Sonarr)*

**Nachgeprüft:** incomplete. Right, with two precisions: a lower revision is refused only if propers are not set to DoNotPrefer (`downloadPropersAndRepacks != ProperDownloadTypes.DoNotPrefer`), and at the same quality a HIGHER revision with a lower score is refused too (`if (qualityCompare == 0 && newFormatScore < currentFormatScore)`). Full text: 'Not a Custom Format upgrade for existing movie file(s). New: \[{0}\] ({1}) do not improve on Existing: \[{2}\] ({3})'; in Sonarr the same with 'episode file(s)'. Files: src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/UpgradeSpecification.cs (Radarr v5.10.4.9218, v7.1.2.11103), src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/UpgradeSpecification.cs (Sonarr v4.0.10.2544, v4.0.20.3014).

</details>

<details>
<summary>5c. What reliably keeps out releases with a low score</summary>

Only the minimum custom format score of the profile (minFormatScore): it applies to every release, also when quality or revision is higher. Texts: Radarr 'Custom Formats {0} have score {1} below Movie's profile minimum {2}', Sonarr 'Custom Formats {0} have score {1} below Series profile minimum {2}'. The setting 'DoNotUpgrade' for propers does not stop a PROPER in a search (ProperSpecification is skipped); it only stops REPACKs ('Repack downloading is disabled') and propers for items in the queue.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/CustomFormatAllowedByProfileSpecification.cs, RepackSpecification.cs, RssSync/ProperSpecification.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>5d. Which name the score at import is based on</summary>

Radarr v7.1.2 also calculates the score of the new file with the name it will have AFTER renaming and compares that with the existing file; if the naming scheme drops parts that custom formats look for, a release that was better before can be refused at import (text with 'AfterRename: ... even though BeforeRename: ... did.'). For an existing file the scene name is used, else the original file path, else the relative path.

*Quelle: src/NzbDrone.Core/MediaFiles/MovieImport/LocalMovieCustomFormatCalculationService.cs; src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs*

**Nachgeprüft:** incomplete. The calculation after renaming is right, but it changes only one part of the input. In both versions the release title (SceneName) is used for the score; only the additional field Filename differs: the name after renaming in v7.1.2.11103 (`Filename = fileName`), the original file name in v5.10.4.9218 (`Filename = Path.GetFileName(localMovie.Path)`). A format that looks at the title matches if either of the two matches, so renaming costs points only for parts found solely in the file's own name, or if there is no scene name. The 'AfterRename' text comes only if the score before renaming was higher than that of the existing file: 'Not a Custom Format upgrade for existing movie file(s). AfterRename: \[{0}\] ({1}) do not improve on Existing: \[{2}\] ({3}) even though BeforeRename: \[{4}\] ({5}) did.' Otherwise the normal text from 5b appears. For an existing file the current file name is evaluated in addition to the scene name. Files: src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs, src/NzbDrone.Core/MediaFiles/MovieImport/Specifications/UpgradeSpecification.cs.

</details>

<details>
<summary>5d. Which name the score at import is based on</summary>

Sonarr calculates the score of the new file from the original name, the languages of the file and its size, not from the name after renaming. For an existing file the scene name is used, else the original file path, else the relative path.

*Quelle: src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs; src/NzbDrone.Core/MediaFiles/EpisodeImport/Specifications/UpgradeSpecification.cs*

**Nachgeprüft:** incomplete. For a new file the scene name comes first, and only without it the file name: `ReleaseTitle = localEpisode.SceneName.IsNotNullOrWhiteSpace() ? localEpisode.SceneName : Path.GetFileName(localEpisode.Path)`. The original file name, languages, size, indexer flags and release type count in addition (src/NzbDrone.Core/CustomFormats/CustomFormatCalculationService.cs). The scene name is the title of the release only if there is a single video file and the release is not a full season; otherwise it is the file's own name, if that is a valid scene title (src/NzbDrone.Core/MediaFiles/EpisodeImport/SceneNameCalculator.cs). So the files of a season pack can score differently from the pack itself, which makes the loop described in 6a possible. Sonarr v4.0.10.2544 and v4.0.20.3014.

</details>

<details>
<summary>5e. What happens to the old file on an upgrade</summary>

The old file is deleted BEFORE the new one is moved or copied. It only goes to the recycle bin if one is configured; the default of the setting recycleBin is empty, i.e. deleted for good. An upgrade started by the tool therefore cannot be undone without a recycle bin.

*Quelle: src/NzbDrone.Core/MediaFiles/UpgradeMediaFileService.cs; default: src/NzbDrone.Core/Configuration/ConfigService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6a. Can the same release be grabbed again and again?</summary>

YES, if the file has a lower SCORE after import than the release had. AlreadyImportedSpecification does apply to searches, but it only looks at the last 'grabbed' event and the import with the same download id, and it stops at once if quality and revision of both are equal. Only if the quality differs does it compare: 'Has same torrent hash as a grabbed and imported release' or 'Has same release name as a grabbed and imported release'. A score that dropped because of language, name or size is not noticed: the release counts as an upgrade again at every search, is downloaded and, with an equal score, imported again. Two alternating releases are not noticed either. The check is off if completed download handling is off or if there is no file. The tool needs its own memory: do not search an item again if the last grab brought no improvement.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/AlreadyImportedSpecification.cs, IsSatisfiedBy; src/NzbDrone.Core/Qualities/QualityModel.cs, Equals (quality and revision)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6b. Which protections against repetition apply to searches</summary>

Apply to searches and RSS: AlreadyImported, Blocklist, Queue, UpgradeDisk, UpgradeAllowed. Apply only to RSS, not to any search: History (12 hours), Proper, deleted file. Blocklist matching per movie/series: torrent by hash, without hash by title and same indexer; usenet by title and (same publish date, or other indexer with publish date +-2 minutes and size +-2 MB). A release posted again under another date on the same indexer is therefore not recognised.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/ (files named above); src/NzbDrone.Core/Blocklisting/BlocklistService.cs; Radarr v7.1.2: src/NzbDrone.Core/Parser/ReleaseComparer.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6c. Refused import</summary>

No blocklist entry, no failure, no new search. The finished download stays in the queue with a warning, and the import is tried again at every refresh (about every minute), because state importBlocked is checked again and set back to importPending. The state shown can therefore change between importBlocked, importPending and importing. If exactly one file was refused, the newest versions keep importPending and show the reason; with several files, and usually in the old versions, it is importBlocked with 'One or more movies expected in this release were not imported or missing' / 'One or more episodes expected in this release were not imported or missing from the release'. While it is in the queue it blocks equal and worse releases. If it is removed without blocklisting, the same release can be grabbed again at the next search. Typical case: a PROPER with a lower score is grabbed but refused at import.

*Quelle: src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs, ProcessClientItem; src/NzbDrone.Core/Download/CompletedDownloadService.cs, Check and Import; src/NzbDrone.Core/Download/DownloadProcessingService.cs*

**Nachgeprüft:** incomplete. The newest versions have an exception: if exactly ONE file was refused because it is a dangerous or an executable file, RejectedImportService calls `trackedDownload.Fail()` when the indexer setting failDownloads contains PotentiallyDangerous (1) or Executables (0). The download then counts as failed: blocklist entry and, with autoRedownloadFailed = true, a new search. The default of failDownloads is empty; then it is as reported. The release must be known from the grab history for this. Files: src/NzbDrone.Core/Download/RejectedImportService.cs, src/NzbDrone.Core/Indexers/FailDownloads.cs, Radarr v7.1.2.11103 and Sonarr v4.0.20.3014, not in the oldest versions. If no usable file is found at all, the state is importPending with 'No files found are eligible for import in {0}' (src/NzbDrone.Core/Download/CompletedDownloadService.cs, all four tags).

</details>

<details>
<summary>6d. Failed download: the app searches again by itself</summary>

A download that failed (or is encrypted) is put on the blocklist, and with autoRedownloadFailed (default true) the app pushes a new MoviesSearch / EpisodeSearch / SeasonSearch itself, without trigger Manual. The tool must not send its own search on top; one try by the tool can lead to several downloads one after the other.

*Quelle: src/NzbDrone.Core/Download/RedownloadFailedDownloadService.cs, Handle(DownloadFailedEvent)*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7a. Which indexers are asked</summary>

Those that are enabled with enableAutomaticSearch = true and are not blocked at the moment, and of these only indexers without tags or with a tag in common with the movie/series. enableInteractiveSearch does not matter. Progress message: 'Searching indexers for {0}. {1} active indexers'. With 0 active indexers the command still ends normally with 0 reports. lastSearchTime of the item is set as soon as at least one indexer was asked, even if all of them failed; with 0 active indexers it is not set.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, Dispatch; src/NzbDrone.Core/Indexers/IndexerFactory.cs, AutomaticSearchEnabled*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7b. Indexers temporarily disabled after errors</summary>

They are left out silently (only debug log 'Temporarily ignoring indexer {0} till {1} due to recent failures.'). A user invoked search does NOT override this. Duration per level in seconds: 0, 60, 300, 900, 1800, 3600, 10800, 21600, 43200, 86400. The first failure gives level 1 (1 minute), each further one +1 up to 24 hours. In the first 15 minutes after an app start the level does not rise and the block lasts at most 5 minutes (except for 429). A success lowers the level by one and lifts the block at once.

*Quelle: src/NzbDrone.Core/ThingiProvider/Status/ProviderStatusServiceBase.cs, RecordFailure and RecordSuccess; EscalationBackOff.cs; src/NzbDrone.Core/Indexers/IndexerFactory.cs, FilterBlockedIndexers*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7c. Indexer answers 429 (too many requests)</summary>

The indexer is blocked at once: for the time in the Retry-After header, without header for 1 hour. The level is raised until its duration is at least that long (at most 24 hours), so the block can be longer than requested. Log: Warn 'API Request Limit reached for {0}. Disabled for {1}'. The same happens if the indexer reports its limit in the answer itself (RequestLimitReachedException). The other indexers continue; the command ends as completed / successful and does not mention the error.

*Quelle: src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7d. Internet or indexer not reachable</summary>

Counts as a normal failure and raises the level each time. There is a milder branch for connection and name resolution failures (RecordConnectionFailure, level does not rise), but it only reacts to a WebException with status ConnectFailure or NameResolutionFailure, and the apps' own HTTP layer creates WebExceptions only with the status Timeout or ReceiveFailure. So a series of searches during an internet outage can block all indexers for longer and longer. The tool should stop its run as soon as the health check reports indexer problems.

*Quelle: src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases; src/NzbDrone.Common/Http/Dispatchers/ManagedHttpDispatcher.cs, GetResponseAsync*

**Nachgeprüft:** incomplete. The conclusion is right in all four tags, the reason is not exact. The HTTP layer creates WebException in two more places: 'Too many automatic redirections were attempted for ...' with status ProtocolError (src/NzbDrone.Common/Http/HttpClient.cs, all four tags) and, only in Radarr v7.1.2.11103, 'The remote name ... could not be resolved' with status NameResolutionFailure (src/NzbDrone.Common/Http/HappyEyeballs/HttpHappyEyeballs.cs). The latter does not reach the milder branch either: it is thrown inside the ConnectCallback, and .NET wraps every exception from there in an HttpRequestException (see the first open point), which ends in `catch (Exception ex)` with RecordFailure (src/NzbDrone.Core/Indexers/HttpIndexerBase.cs). So RecordConnectionFailure is not used for connection or DNS errors in any of the versions. The time limit without an own value is 100 seconds ('Http request timed out', src/NzbDrone.Common/Http/Dispatchers/ManagedHttpDispatcher.cs).

</details>

<details>
<summary>7e. Indexer gets blocked between search and grab</summary>

If the indexer of a release is blocked when the results are judged, the release is rejected temporarily ('Indexer {name} is blocked till {time} due to failures, cannot grab release.') and goes to the pending list; the status is cached for 15 seconds. If the indexer refuses the .nzb/.torrent file itself (e.g. 429), a failure with Retry-After is recorded for the indexer, the release is skipped and the next one is tried.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/BlockedIndexerSpecification.cs; src/NzbDrone.Core/Download/DownloadService.cs, DownloadReport*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7f. How to see blocked indexers or clients before sending</summary>

The v3 API has no endpoint for the block status of indexers or clients; only GET /api/v3/health shows it, as entries with source, type, message, wikiUrl. Use 'source' (class name) and 'type'; 'message' is translated into the language of the user interface. IndexerStatusCheck: type error = ALL enabled indexers blocked, warning = some (failures that began less than 6 hours ago; older ones are in IndexerLongTermStatusCheck). IndexerSearchCheck: warning = no indexer with automatic search, none with interactive search, or none available at the moment. DownloadClientStatusCheck: error = all clients blocked, warning = some. DownloadClientCheck: warning = no client, error = a client does not answer.

*Quelle: src/Radarr.Api.V3/Health/HealthResource.cs, src/Sonarr.Api.V3/Health/HealthResource.cs; src/NzbDrone.Core/HealthCheck/Checks/IndexerStatusCheck.cs, IndexerSearchCheck.cs, DownloadClientStatusCheck.cs, DownloadClientCheck.cs*

**Nachgeprüft:** incomplete. Endpoint, sources and types are right. Missing for a check before sending: (1) /health is a list in memory, not a live check. It is refreshed at start, once 15 minutes later, every 6 hours, and about 5 seconds after events (provider added, changed, deleted, or its status changed). Nothing happens when a block simply runs out, so an entry can remain although the indexer is usable again; right after a start the list can be empty. Checks without a problem are not listed (src/NzbDrone.Core/HealthCheck/HealthCheckService.cs, all four tags). (2) IndexerStatusCheck is 'error' only if all enabled indexers are blocked AND all these failures began less than 6 hours ago; with mixed ages there are two warnings (IndexerStatusCheck and IndexerLongTermStatusCheck) although nothing is usable. (3) IndexerSearchCheck is 'warning' in all three cases, including the harmless 'no indexer with interactive search'. The end of wikiUrl tells them apart in any language: '#no-indexers-available-with-automatic-search-enabled-radarr-will-not-provide-any-automatic-search-results' (Sonarr: '-sonarr-'), '#no-indexers-available-with-interactive-search-enabled', '#indexers-are-unavailable-due-to-failures'. The check stops at the first hit, so 'no interactive search' hides 'none available at the moment'. (4) DownloadClientCheck: '#no-download-client-is-available' or '#unable-to-communicate-with-download-client'; DownloadClientStatusCheck: '#download-clients-are-unavailable-due-to-failures'. DownloadClientCheck reports a client already at the first failed request, before the 5 minutes that the client block needs. Files: src/NzbDrone.Core/HealthCheck/Checks/\*.cs, same logic in all four tags.

</details>

<details>
<summary>8a. Grab fails because of the download client: the two ways</summary>

It depends on the type of the exception. (A) DownloadClientUnavailableException or DownloadClientAuthenticationException: the release goes to the pending list with reason DownloadClientUnavailable; all further accepted releases of the same protocol go there without being tried (for the same item with reason Fallback); the other protocol is still tried. Only a debug log: 'Failed to send release '{0}' from Indexer {1} to download client, storing until later.' (B) Any other exception: Warn 'Couldn't add release '{0}' from Indexer {1} to download queue.', the release is dropped, NOT stored, and the NEXT accepted release is tried. Release no longer at the indexer: Warn 'Failed to download release '{0}' from Indexer {1}. Release not available', next one.

*Quelle: src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions and ProcessDecisionInternal*

**Nachgeprüft:** incomplete. Right for all clients except the torrent blackhole, where there is a third way. TorrentBlackhole has `PreferTorrentFile => true`, and TorrentClientBase.Download then swallows every error while fetching or writing the .torrent file if the release has no magnet link (only debug log 'Torrent download failed, trying magnet. ({0})') and returns null. DownloadService takes this as success: a 'grabbed' event without downloadId is written to the history and the command counts the release as downloaded, although nothing arrived. Files: src/NzbDrone.Core/Download/TorrentClientBase.cs, src/NzbDrone.Core/Download/Clients/Blackhole/TorrentBlackhole.cs, src/NzbDrone.Core/Download/DownloadService.cs, same in all four tags.

</details>

<details>
<summary>8b. What the command shows when the client is down</summary>

Nothing of it. In both cases the command ends with status completed, result successful and '... 0 reports downloaded.' There is no error in the command, neither for client errors nor for indexer errors. The number counts only direct grabs, not releases stored as pending. The tool must look at health before sending and at queue and history afterwards.

*Quelle: src/NzbDrone.Core/Download/ProcessDownloadDecisions.cs, ProcessDecisions; MoviesSearchService.cs, EpisodeSearchService.cs, SeasonSearchService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8c. Which client falls into which case when it is not reachable</summary>

SABnzbd: connection refused and timeout -&gt; pending. NZBGet in Radarr: timeout -&gt; pending, refused -&gt; dropped, next release; NZBGet in Sonarr: refused -&gt; pending, timeout -&gt; dropped, next release. Transmission and Deluge: timeout -&gt; pending, refused -&gt; dropped, next release. qBittorrent: nearly always DownloadClientException ('Failed to connect to qBittorrent, check your settings.' / '... please check your settings.') -&gt; dropped, next release; only a timeout at login or wrong credentials -&gt; pending. Wrong credentials in general -&gt; pending.

*Quelle: src/NzbDrone.Core/Download/Clients/: Sabnzbd/SabnzbdProxy.cs, Nzbget/NzbgetProxy.cs, Transmission/TransmissionProxy.cs, Deluge/DelugeProxy.cs, QBittorrent/QBittorrentProxyV2.cs*

**Nachgeprüft:** wrong. The statements on SABnzbd, NZBGet and refused connections are right; 'Wrong credentials in general -&gt; pending' is wrong, and some timeouts differ. SABnzbd: a wrong API key becomes DownloadClientException ('Error response received from SABnzbd: {0}' or 'Unable to connect to SABnzbd, {0}') -&gt; dropped, next release (SabnzbdProxy.cs, all four tags). NZBGet: 401 -&gt; pending. Transmission: 401 -&gt; pending; 403 (RPC whitelist) -&gt; dropped in Radarr v7.1.2.11103 and Sonarr v4.0.20.3014 (DownloadClientException 'Failed to authenticate with Transmission. It may be necessary to add {BuildInfo.AppName}'s IP address to RPC whitelist.'), but pending in Radarr v5.10.4.9218 and Sonarr v4.0.10.2544 (TransmissionProxy.cs). Deluge: wrong password -&gt; pending; a timeout gives pending only for normal requests. The login request (no cookie cached, e.g. the first request after an app start) is outside any try/catch, so a timeout there -&gt; dropped (DelugeProxy.cs, AuthenticateClient, all four tags; time limit 15 s). qBittorrent: wrong credentials or a timeout at the FIRST login -&gt; pending. Before that the API version is asked (cached for 10 minutes); a timeout there -&gt; dropped (QBittorrentProxySelector.cs, QBittorrentProxyV2.cs, IsApiSupported). If a cached session has expired, the new login runs inside `catch (Exception ex)` in Radarr v7.1.2.11103 and Sonarr v4.0.20.3014, so wrong credentials or a timeout there -&gt; dropped; in the two oldest tags they stay pending. The newest versions also have an API key: 401/403 -&gt; pending. The statement on HTTP 409 is right. All files under src/NzbDrone.Core/Download/Clients/.

</details>

<details>
<summary>8d. Side effect: downloads at the indexer although the client is down</summary>

The .nzb/.torrent file is fetched from the indexer BEFORE the client is contacted. In case (B) of 8a this is repeated for EVERY accepted release, 2 seconds apart per host, and each one counts towards the grab limit at the indexer. One search with an unreachable qBittorrent can use up dozens of grabs without a single download. So never send a search while health reports DownloadClientCheck or DownloadClientStatusCheck.

*Quelle: src/NzbDrone.Core/Download/UsenetClientBase.cs, Download; TorrentClientBase.cs, DownloadFromWebUrl; DownloadService.cs, DownloadReport (rate limit)*

**Nachgeprüft:** incomplete. Right for links to .nzb and .torrent files. For magnet links nothing is fetched from the indexer, and there is no 2-second wait if the download link itself is a magnet link (`!DownloadUrl.StartsWith("magnet:")`). If a release has a magnet link, all torrent clients except the blackhole use it first. On HTTP 5xx or 408 each file is even requested up to 3 times (`MaxRetryAttempts = 2`, starting at about 3 seconds apart, growing). The waste applies to every client that falls into case (B) of 8a, not only qBittorrent. Files: src/NzbDrone.Core/Download/DownloadService.cs, TorrentClientBase.cs, DownloadClientBase.cs, all four tags.

</details>

<details>
<summary>8e. What happens to pending releases</summary>

They are judged again together with the new releases at every RSS sync (rssSyncInterval, default Radarr 30, Sonarr 15 minutes; values 1 to 9 become 10; with 0 the task never runs by itself and pending releases stay where they are). Then the RSS rules apply: monitored, availability, delay profile and 12 hour history. So a download can start much later although the command reported 0; for unmonitored items the pending release is rejected and removed. A release with reason DownloadClientUnavailable is not sent to a client that is still blocked.

*Quelle: src/NzbDrone.Core/Indexers/RssSyncService.cs, Sync; src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs; src/NzbDrone.Core/Jobs/TaskManager.cs*

**Nachgeprüft:** incomplete. Right, but pending releases do not always stay: the daily housekeeping deletes those with reason DownloadClientUnavailable or Fallback after 14 days (`DateTime.UtcNow.AddDays(-14)`, src/NzbDrone.Core/Housekeeping/Housekeepers/CleanupDownloadClientUnavailablePendingReleases.cs, all four tags). With rssSyncInterval = 0 only those with reason Delay therefore stay for good. Releases of indexers that are blocked at that moment are left out of an RSS run, and after a grab the pending releases of equal or lower quality for the same item are removed (src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, all four tags).

</details>

<details>
<summary>8f. No suitable client, or client in backoff</summary>

No client for the protocol: '{protocol} Download client isn't configured yet' -&gt; pending. Only clients with other tags: 'No download client was found without tags or a matching movie tag. Please check your settings.' (Sonarr: 'series tag') -&gt; pending. Client set at the indexer does not exist: 'Indexer specified download client does not exist for {name}' -&gt; pending. A client in backoff is used by a search all the same if there is no other one. The backoff of clients is recorded by the queue refresh (not by a failed grab), starts after 5 minutes of failures and is at most 1 hour.

*Quelle: src/NzbDrone.Core/Download/DownloadClientProvider.cs, GetDownloadClient; DownloadService.cs, DownloadReport; DownloadClientStatusService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary><b>Offen geblieben und überraschend</b></summary>

- That a refused connection or a DNS error reaches the code as HttpRequestException (and not as WebException) is behaviour of .NET and not visible in the two repositories. The statements on refused connections in 7d and 8c depend on it; the statements on timeouts are visible in ManagedHttpDispatcher.cs.
- Download clients other than SABnzbd, NZBGet, qBittorrent, Transmission and Deluge were not traced, so it is open for them whether an unreachable client leads to 'pending' or to 'dropped, next release'.
- Sonarr 4.0.10 is not one single state: there are the builds v4.0.10.2544, .2579, .2624 and .2656. .2544 was read in full and .2656 compared with it for the search, decision, download, queue and status files; .2579 and .2624 were only checked for the files that differ. Known differences: trigger set in CommandQueueManager instead of the controller, de-duplication of daily/anime results and the message for wrongly tagged clients (from .2579), pending list of deleted series and queue status as enum (from .2624). The app version alone (4.0.10) does not tell them apart; the fourth number is needed.
- Tags used: Radarr v5.10.4.9218 and v7.1.2.11103, Sonarr v4.0.10.2544 and v4.0.20.3014. All exist; v7.1.2.11103 and v4.0.20.3014 were the newest tags. Versions between the oldest and the newest were not read (except the Sonarr 4.0.10 builds named above).
- Everything was read from the source code only; nothing was tried on a running Radarr or Sonarr.
- How quickly a newly added download shows up in the list of the download client itself is decided by the client and not by these repositories; the 5 seconds in 2c are only the earliest moment at which the app asks.
- MoviesSearch and EpisodeSearch download UNMONITORED items, in Radarr also movies that are not available yet. Only SeasonSearch respects the monitored flag. The tool must check monitored (Sonarr: episode AND series) and isAvailable itself, right before sending.
- 'Completed / successful / 0 reports downloaded' does not mean that nothing was found or that nothing will come: it also appears when all indexers failed, when no indexer was active, when the download client is down, or when the release was stored as pending and is downloaded later.
- The answer to the POST can be a foreign command: if the app has already queued the same search itself after a failed download, its command is returned, and that one is not user invoked. Look at 'trigger' in the answer.
- A queue check right after a grab is worthless: for at least 5 seconds neither the app nor the API sees the new download, and the same release can be grabbed twice. Never send two searches for the same item in quick succession, and do not put episodes into one EpisodeSearch that may come in the same multi-episode release.
- An empty queue does not prove that nothing is downloading: if the download client is unreachable or blocked, or right after an app start, its entries are simply missing. Read health together with the queue; treat a failing queue request as 'unknown', not as 'empty'.
- The queue API also shows pending releases (status 'delay' or 'downloadClientUnavailable'), the decision engine ignores them. In Sonarr a pack gives one entry per episode with the same downloadId, so sizes must be counted once per downloadId.
- Nothing cancels a running download: if a better release turns up, both are downloaded.
- A higher quality or a PROPER is accepted even with a lower custom format score, e.g. without the wanted audio language. Only the minimum custom format score of the profile prevents that reliably.
- A PROPER with a lower score is downloaded but refused at import; it then stays in the queue and is tried again every minute.
- The same release can be downloaded endlessly if its file scores lower after import than the release did. The apps' own check only notices a different quality, not a different score, and the 12 hour history check does not apply to searches. The tool needs its own memory and a limit per item.
- One single good file or one single unmonitored episode blocks the whole season pack. The missing episodes then have to be found as single releases.
- One SeasonSearch can start as many downloads as the season has episodes, and for anime, daily series and specials it can cause many indexer requests. Limits in the tool must count downloads and requests, not commands.
- A season with exactly one episode (or one episode per scene season) is searched as a single episode; packs are refused there.
- The apps' free space check only looks at the library folder and at one release at a time. It knows neither the download disk nor running downloads, and a library disk that is not connected does not stop the download (except in Radarr 5.10.4).
- A 429 blocks an indexer for at least 1 hour if there is no Retry-After header, and a manual search does not get around it. An internet outage raises the block with every further search, up to 24 hours. Stop the run at the first indexer problem.
- With an unreachable qBittorrent (and with a refused connection for Transmission, Deluge and NZBGet in Radarr) every accepted release is fetched from the indexer one after the other. That uses up the grab limit without any download, and nothing is stored as pending.
- lastSearchTime is not proof of a successful search: it is set even if every indexer failed. With 0 active indexers it is not set.
- After a failed download the app starts a new search by itself (autoRedownloadFailed, default true). A tool that reacts to the failure as well causes double searches.
- On an upgrade the old file is deleted before the new one is moved, and the recycle bin is off by default. Check the setting recycleBin before allowing upgrade searches.
- One episode of a daily series without air date makes the whole EpisodeSearch fail, and the remaining ids of the command are not searched.
- Fields that are null are missing in the JSON answers (e.g. message, exception, ended). Health messages are translated, so only 'source' and 'type' can be evaluated.
- CutoffSpecification, named in the question, does not exist in any of the versions read; that logic is in UpgradeDiskSpecification and UpgradableSpecification.
- Downloaded but never imported: if the title of a download cannot be matched to the movie/series by name, the release was found only through an ID supplied by the indexer, and it does not come from an interactive search (always the case with these three commands), the state becomes importBlocked with 'Found matching movie via grab history, but release was matched to movie by ID. Manual Import required.' or 'Found matching series via grab history, but release was matched to series by ID. Automatic import is not possible. See the FAQ for details.' It stays in the queue until somebody imports it by hand. (src/NzbDrone.Core/Download/CompletedDownloadService.cs, all four tags)
- No rule limits the number of downloads: no specification counts the queue, QueueSpecification only compares releases of the same item. The tool must enforce a 'queue full' limit itself. (folder src/NzbDrone.Core/DecisionEngine/Specifications/, all four tags)
- Queue entries without a known item are invisible to the engine's queue check (`q.RemoteMovie?.Movie != null` / `q.RemoteEpisode?.Series != null`) and to a query by movieId or seriesId. A running download that the app cannot assign therefore does not prevent a second one. (src/NzbDrone.Core/DecisionEngine/Specifications/QueueSpecification.cs, all four tags)
- Where to read disk figures: GET /api/v3/rootfolder gives path, accessible and freeSpace (bytes) per library folder; accessible is also false if the check takes longer than 5 seconds. GET /api/v3/diskspace gives path, label, freeSpace and totalSpace per disk, but a missing root folder is simply left out, so a missing entry is not an all-clear. Other disks appear only if they are fixed disks of the computer the app runs on (Radarr v7.1.2.11103: also network drives). (src/NzbDrone.Core/RootFolders/RootFolderService.cs, src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, all four tags)
- When a command fails, 'result' stays 'unknown'; it does not become 'unsuccessful'. The tool must evaluate 'status'. (src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, `if (command.Result == CommandResult.Unknown)` only when completing, all four tags)
- EpisodeSearch with an id that does not exist: the lookup throws ModelNotFoundException, the command ends as 'failed' and the ids after it are not searched. (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, src/NzbDrone.Core/Datastore/BasicRepository.cs, Sonarr v4.0.10.2544 and v4.0.20.3014)
- How long an outcome can be read: a finished command leaves memory 5 minutes after its end and then comes from the database, where commands that ended more than 1 day ago are deleted. After an app restart commands that were running are 'orphaned', waiting ones are queued again. (CommandQueueManager.cs `AddMinutes(-5)`, CommandRepository.cs `Trim()` and `OrphanStarted()` in src/NzbDrone.Core/Messaging/Commands/, all four tags)
- Several searches run at the same time: 3 worker threads (Sonarr `THREAD_LIMIT = 3`; Radarr environment variable THREAD\_LIMIT, default 2, plus 1), and the search commands are not exclusive. Two commands for the same or overlapping items do not see each other's grabs, so the tool should send one after the other. (src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs, all four tags)
- 'Nothing found' and 'everything refused' cannot be told apart afterwards: the messages 'No results found' and 'Processing {0} releases' appear only while the command runs and are overwritten by the final message. (src/NzbDrone.Core/DecisionEngine/DownloadDecisionMaker.cs, all four tags)
- A failed fetch of the .nzb/.torrent file (HTTP error or timeout, except 404, in Radarr v7.1.2.11103 also except 410) counts as a failure of the INDEXER and can block it, although the search itself worked. A refused connection is not recorded. (src/NzbDrone.Core/Download/DownloadService.cs, catch ReleaseDownloadException -&gt; RecordFailure, all four tags)
- Radarr's sort order is missing (the report gives only Sonarr's in 4d): quality (with revision, unless propers are set to DoNotPrefer), custom format score, preferred protocol, indexer priority, indexer flags (only with preferIndexerFlags), peers (torrent), age (usenet), size. In v5.10.4.9218 all usenet releases older than 7 days count as equally old, v7.1.2.11103 prefers the newer one. (src/NzbDrone.Core/DecisionEngine/DownloadDecisionComparer.cs)
- Release profiles are a second hard barrier besides minFormatScore, also for searches: 'Does not contain one of the required terms: {0}' and 'Contains these ignored terms: {0}'. In Radarr the language of the quality profile is a third one, see 5a. (src/NzbDrone.Core/DecisionEngine/Specifications/ReleaseRestrictionsSpecification.cs, all four tags)
- Recycle bin: recycleBinCleanupDays is 7 by default, so even with a recycle bin the old file is deleted for good after 7 days. (src/NzbDrone.Core/Configuration/ConfigService.cs, `GetValueInt("RecycleBinCleanupDays", 7)`, all four tags)
- Torrents whose hash is not in the search result: the blocklist is checked by hash again at the grab only if the indexer option rejectBlocklistedTorrentHashesWhileGrabbing is on ('Release previously added to blocklist', then the next release is tried). Without it a blocklisted torrent can be grabbed again under another title or from another indexer. (src/NzbDrone.Core/Download/TorrentClientBase.cs, all four tags)
- Testing a saved indexer, also through the API, counts for its block status: success lowers the level and lifts the block, failure raises the level. (src/NzbDrone.Core/Indexers/IndexerFactory.cs, Test(), all four tags)
- Radarr v5.10.4.9218: if an error occurs while a download is being matched to a movie, it is not tracked at all (`return null`) and is missing from the queue. Radarr v7.1.2.11103 and both Sonarr tags keep it with the warning 'Unable to parse movie from title' / 'Unable to parse episodes from title'. (src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownloadService.cs)

</details>

## Zustand der Apps

45 Aussagen, jede von einem zweiten Agent am Quellcode nachgeprüft.

<details>
<summary>1 queue/status: fields and how they count</summary>

GET /api/v3/queue/status returns one object: totalCount, count, unknownCount (integers) and errors, warnings, unknownErrors, unknownWarnings (booleans). totalCount = all queue entries + pending releases. count = queue entries with a known movie (Sonarr: known series) + pending releases. unknownCount = queue entries without a known movie/series; pending releases are never in it. errors / warnings = at least one known entry has trackedDownloadStatus error / warning; unknownErrors / unknownWarnings = the same for unknown entries. Pending releases never influence the booleans. Radarr counts one per download. Sonarr counts one per EPISODE: a season pack with 10 matched episodes adds 10.

*Quelle: src/Radarr.Api.V3/Queue/QueueStatusController.cs and src/Sonarr.Api.V3/Queue/QueueStatusController.cs, GetQueueStatus(); src/NzbDrone.Core/Queue/QueueService.cs, MapQueue()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1 queue/status: what is included and what is not</summary>

Included: queued, paused and running downloads; finished downloads that wait for import, are blocked or are being imported (states importPending, importBlocked, importing); downloads the app does not recognise (unknown); pending releases held back by a delay profile or because no download client was available. Failed downloads: only while the state is failedPending (normally only until the next processing run), or permanently if the app did not grab them itself (they then stay in state downloading with a warning). NOT included: imported, processed failed and ignored downloads; completed downloads if completed download handling is switched off; pending releases with reason Fallback; everything from a client that is unreachable or in back-off. Of several pending releases for the same movie/episode only the best one counts.

*Quelle: src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs, DownloadIsTrackable() and ProcessClientDownloads(); src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue()*

**Nachgeprüft:** incomplete. The rules are right. Additions: (1) Sonarr v4.0.10.2544 and v4.0.20.3014: a pending release for which no episode could be matched is dropped, so it appears neither in queue/status nor in queue/details (src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue(): `queued.Where(q => q.Episode != null)`). (2) The Radarr fault 'title handling throws, download missing from the queue' is still in v6.4.1.10545; from v6.4.2.10590 the download stays visible with a warning (src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownloadService.cs, TrackDownload(): `trackedDownload.Warn("Unable to parse movie from title")` instead of `return null`). (3) Minor, all four tags: when a movie/series that concerns a cached download is added or deleted (Radarr v7.1.2.11103 also: edited), the whole download cache is published again, filtered only by IsTrackable (same file, Handle(...): `new TrackedDownloadRefreshedEvent(GetTrackedDownloads())`), so a download imported or failed moments ago can reappear until the next refresh.

</details>

<details>
<summary>1 queue/status: origin, cost and age of the number</summary>

No request to the download client. The queue part is a static list in memory; the pending part is read from the database on every request (including title parsing and custom format calculation). So the call is cheap unless very many releases are pending. The list is replaced by the task RefreshMonitoredDownloads: Sonarr every 1 minute (fixed); Radarr every checkForFinishedDownloadInterval minutes (field in config/downloadclient, default 1, minimum 1). The scheduler ticks every 30 s. After a grab or an import an extra refresh is requested, 5 s later. The refresh runs on the shared command threads (3 by default), so long searches can delay it. Typical age: up to about 1 to 1.5 minutes. Freshness can be checked with GET /api/v3/system/task (plain list; id, name, taskName, interval in minutes, lastExecution, lastStartTime, nextExecution, lastDuration), entry with taskName RefreshMonitoredDownloads; lastExecution is also updated when the run failed.

*Quelle: src/NzbDrone.Core/Queue/QueueService.cs, Handle(TrackedDownloadRefreshedEvent); src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs; src/&lt;App&gt;.Api.V3/System/Tasks/TaskResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>1 queue/status: 0 entries can also mean 'client not reachable'</summary>

If a download client cannot be reached, its request throws, the list for this client stays empty and all its downloads disappear from the queue at the next refresh. The same happens while the client is in back-off, because it is not asked at all. After an app start the list is empty until the first refresh (about 30 s or longer). totalCount 0 is therefore only reliable if health contains neither DownloadClientCheck (type error) nor DownloadClientStatusCheck, and if lastExecution of RefreshMonitoredDownloads is later than startTime from system/status.

*Quelle: src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs, Refresh() and ProcessClientDownloads(); TrackedDownloadService.cs, UpdateTrackable()*

**Nachgeprüft:** incomplete. The first part is right in all four tags. The recommended test is NOT sufficient. For SABnzbd (also Aria2, Torrent Blackhole, Usenet Blackhole, Pneumatic) DownloadClientCheck can never fail, because it only calls `downloadClient.GetItems();` and their GetItems() is an iterator that does nothing until it is read (src/NzbDrone.Core/HealthCheck/Checks/DownloadClientCheck.cs and src/NzbDrone.Core/Download/Clients/Sabnzbd/Sabnzbd.cs, `yield return downloadClientItem;`; see the entry on that check). DownloadClientStatusCheck appears only after 5 minutes of failures (src/NzbDrone.Core/Download/DownloadClientStatusService.cs: `MinimumTimeSinceInitialFailure = TimeSpan.FromMinutes(5)`). lastExecution of RefreshMonitoredDownloads is renewed as well, because the refresh swallows the client's error (src/NzbDrone.Core/Download/TrackedDownloads/DownloadMonitoringService.cs, ProcessClientDownloads(): `Unable to retrieve queue and history items from`). So in roughly the first 5 to 6 minutes of a SABnzbd outage totalCount is 0, health shows no client problem and lastExecution is fresh. Safer: treat a sudden drop to 0 as 'unknown' for about 7 minutes, or ask the download client directly.

</details>

<details>
<summary>1 and 2: queue/status and queue/details can answer HTTP 500</summary>

In the oldest versions a pending release whose movie/series has been deleted makes both endpoints answer 500 until the housekeeping removes the entry (the method returns null for the whole list). The newest versions skip such an entry. The tool should treat a 500 here as 'state unknown', not as 'queue empty'.

*Quelle: src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, IncludeRemoteMovies() / IncludeRemoteEpisodes(); PendingReleaseRepository.cs, WithoutFallback()*

**Nachgeprüft:** wrong. The outcome (500), the Sonarr builds and the advice (500 = state unknown) are right; the reason is not. The `return null` in IncludeRemoteMovies()/IncludeRemoteEpisodes() is never reached: before it, GetMovies(ids)/GetSeries(ids) is called, and BasicRepository.Get(IEnumerable&lt;int&gt; ids) already throws `Expected query to return {ids.Count()} rows but returned {result.Count}` if one title is missing (src/NzbDrone.Core/Datastore/BasicRepository.cs and src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, Radarr v5.10.4.9218, Sonarr v4.0.10.2544). The effective repair is not the `continue` but the join in PendingReleaseRepository.WithoutFallback() (`InnerJoin`), which no longer returns such rows: Sonarr from v4.0.10.2624, Radarr from v5.15.0.9412 (not in v5.14.0.9383). The window is small: PendingReleaseService handles MoviesDeletedEvent/SeriesDeletedEvent and removes the entries at once; only an interrupted deletion leaves one behind until the housekeeping.

</details>

<details>
<summary>2 queue/details: parameters and fields (Radarr)</summary>

GET /api/v3/queue/details with movieId (one single id, optional) and includeMovie (default false). Without movieId everything is returned. Plain JSON array, not paged; nothing found = \[\] with 200. Fields of an item: id, movieId, movie (only with includeMovie=true), languages, quality, customFormats, customFormatScore, size, title, sizeleft, timeleft, estimatedCompletionTime, added, status, trackedDownloadStatus, trackedDownloadState, statusMessages, errorMessage, downloadId, protocol, downloadClient, downloadClientHasPostImportCategory, indexer, outputPath. Mind the spelling: sizeleft and timeleft with a lower-case l. Link to the movie: movieId (field is missing for unknown downloads). One entry per download. Unlike this endpoint, the paged GET /api/v3/queue leaves out unknown downloads by default (includeUnknownMovieItems=false).

*Quelle: src/Radarr.Api.V3/Queue/QueueDetailsController.cs, GetQueue(); src/Radarr.Api.V3/Queue/QueueResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2 queue/details: parameters and fields (Sonarr)</summary>

GET /api/v3/queue/details with seriesId (one id) or episodeIds (repeatable: episodeIds=1&amp;episodeIds=2), plus includeSeries and includeEpisode (both default false). If seriesId is given, episodeIds is ignored. Without both, everything is returned. Plain JSON array, not paged; nothing found = \[\] with 200. Fields as in Radarr, but with seriesId, episodeId, seasonNumber, series, episode and episodeHasFile instead of movieId and movie. sizeleft and timeleft also with a lower-case l.

*Quelle: src/Sonarr.Api.V3/Queue/QueueDetailsController.cs, GetQueue(); src/Sonarr.Api.V3/Queue/QueueResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2 queue/details: values of status, trackedDownloadStatus, trackedDownloadState</summary>

All values are camelCase strings. status: queued, paused, downloading, completed, failed, warning (from the client) and delay, downloadClientUnavailable (pending releases). unknown exists only as an emergency value in the newest versions; fallback is in the enum but such entries are filtered out before. trackedDownloadStatus: ok, warning, error. trackedDownloadState: downloading, importBlocked, importPending, importing, imported, failedPending, failed, ignored. In the queue practically only downloading, importBlocked, importPending, importing and failedPending are visible, because imported, failed and ignored entries are removed. Pending releases have neither trackedDownloadStatus nor trackedDownloadState (the fields are missing).

*Quelle: src/NzbDrone.Core/Queue/QueueStatus.cs; src/NzbDrone.Core/Download/TrackedDownloads/TrackedDownload.cs (enums TrackedDownloadState, TrackedDownloadStatus); src/NzbDrone.Core/Download/DownloadItemStatus.cs; src/NzbDrone.Core/Download/RejectedImportService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>2 queue/details: link to the episode, season packs, pending releases</summary>

episodeId (plus seriesId and seasonNumber) links an entry to an episode. A download with several episodes, for example a season pack, produces one entry for each matched episode: own id, the same downloadId and title, and the FULL size and sizeleft in every entry. To count downloads or add up sizes, group by downloadId. If the series is known but no episode was matched, there is one entry with seriesId and without episodeId; it is found with seriesId but not with episodeIds. Completely unknown downloads have neither field. Pending releases: also one entry per episode; no downloadId, no statusMessages, no outputPath. In Radarr there is always exactly one entry per download.

*Quelle: src/NzbDrone.Core/Queue/QueueService.cs, MapQueue() and MapQueueItem(); src/NzbDrone.Core/Download/Pending/PendingReleaseService.cs, GetPendingQueue()*

**Nachgeprüft:** incomplete. Right, with one important addition: in the entry of a download whose series is known but whose episodes were not matched, seasonNumber is missing too, because it is taken from the episode (src/Sonarr.Api.V3/Queue/QueueResource.cs, ToResource(): `SeasonNumber = model.Episode?.SeasonNumber`, Sonarr v4.0.10.2544 and v4.0.20.3014). Such a season pack cannot be assigned to a season from the fields, only from its title. Before a SeasonSearch, treat an entry with seriesId but without episodeId as 'possibly this season'.

</details>

<details>
<summary>3 health: fields, types, how the list is built</summary>

GET /api/v3/health returns a plain JSON array of items with source, type, message, wikiUrl (id is 0 and therefore missing). type: notice, warning, error; ok exists internally but never appears, because passed checks are removed from the list. source = class name of the check; at most one entry per source. \[\] means: everything passed OR not checked yet. message is translated into the UI language set in the app and contains names and paths: do not evaluate it. The end of wikiUrl (from #) is a fixed marker for the reason and independent of the language. The answer comes from memory and costs nothing. There is no time of the check in the answer.

*Quelle: src/&lt;App&gt;.Api.V3/Health/HealthController.cs and HealthResource.cs; src/NzbDrone.Core/HealthCheck/HealthCheckService.cs, Results() and ProcessHealthChecks(); HealthCheck.cs*

**Nachgeprüft:** incomplete. Fields, types and list handling are right. Not true without exception: 'the end of wikiUrl is a fixed marker and independent of the language'. If a check passes no marker, HealthCheck builds it from the TRANSLATED message (src/NzbDrone.Core/HealthCheck/HealthCheck.cs: `MakeWikiUrl(wikiFragment ?? MakeWikiFragment(message))`). This applies to NamingConfigCheck (Radarr v7.1.2.11103) and MetadataCheck (Sonarr v4.0.20.3014); for ServerSideNotificationService the address comes from the project's own server. All checks that matter for searching pass a fixed marker in all four tags. Full form: https://wiki.servarr.com/radarr/system#&lt;marker&gt; and https://wiki.servarr.com/sonarr/system#&lt;marker&gt;.

</details>

<details>
<summary>3 health: complete list of sources (Radarr, 35 in 7.1.2)</summary>

WARNING only: AllowedHostsCheck (no list of allowed host names and login not always required), ApiKeyValidationCheck (API key too short), AppDataLocationCheck (data folder inside the program folder), DownloadClientRemovesCompletedDownloadsCheck (client removes finished downloads itself), DownloadClientRootFolderCheck (client downloads into a root folder), DownloadClientSortingCheck (client sorts files itself), ImportMechanismCheck (completed download handling is off), IndexerDownloadClientCheck (indexer points to a missing or disabled client), IndexerJackettAllCheck (unsupported Jackett 'all' address), IndexerSearchCheck \[MARK: NO INDEXER CAN BE SEARCHED\], PTPOldSettingsCheck (outdated indexer settings), ReleaseBranchCheck (unknown update branch), SlackUrlCheck (Discord address in a Slack notification). ERROR only: ImportListRootFolderCheck (root folder of an import list missing), MountCheck (library is mounted read-only), MovieCollectionRootFolderCheck (root folder of a collection missing), NamingConfigCheck (outdated naming tokens), OidcConfigurationCheck (OIDC login set up incorrectly), ProxyCheck (proxy does not work), RecyclingBinCheck (recycle bin not writable), RemotePathMappingCheck (download path not usable), RemovedMovieCheck (movie deleted from TMDb), RootFolderCheck \[MARK: ROOT FOLDER MISSING\], SqliteVersionCheck (SQLite too old), SystemTimeCheck (clock off by a day or more). ERROR or WARNING: DownloadClientCheck \[MARK: NO DOWNLOAD CLIENT (warning) / NOT REACHABLE (error)\], DownloadClientStatusCheck \[MARK: clients blocked after failures; error = all, warning = some\], ImportListStatusCheck (lists blocked; error = all), IndexerLongTermStatusCheck \[MARK: INDEXERS DOWN for more than 6 h; error = all, warning = some\], IndexerStatusCheck \[MARK: INDEXERS DOWN for less than 6 h; error = all, warning = some\], IndexerRssCheck (error = no indexer with RSS, warning = all RSS indexers blocked), NotificationStatusCheck (notifications blocked; error = all), UpdateCheck (error = update cannot be installed, warning = new version available). NOTICE, WARNING or ERROR: PackageGlobalMessageCheck (message of the package maintainer), ServerSideNotificationService (message from the project's own server).

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/\*.cs (34 classes) and src/NzbDrone.Core/HealthCheck/ServerSideNotificationService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: complete list of sources (Sonarr, 29 in 4.0.20)</summary>

WARNING only: AllowedHostsCheck, ApiKeyValidationCheck, AppDataLocationCheck, DownloadClientRemovesCompletedDownloadsCheck, DownloadClientRootFolderCheck, DownloadClientSortingCheck, ImportMechanismCheck, IndexerDownloadClientCheck, IndexerJackettAllCheck, IndexerSearchCheck \[MARK: NO INDEXER CAN BE SEARCHED\], MetadataCheck (Kometa metadata will be dropped). ERROR only: ImportListRootFolderCheck, MountCheck (series drive mounted read-only), ProxyCheck, RecyclingBinCheck, RemotePathMappingCheck, RemovedSeriesCheck (series deleted from TheTVDB), RootFolderCheck \[MARK: ROOT FOLDER MISSING\], SystemTimeCheck. ERROR or WARNING: DownloadClientCheck \[MARK: NO DOWNLOAD CLIENT (warning) / NOT REACHABLE (error)\], DownloadClientStatusCheck \[MARK: clients blocked; error = all, warning = some\], ImportListStatusCheck, IndexerLongTermStatusCheck \[MARK: INDEXERS DOWN for more than 6 h\], IndexerStatusCheck \[MARK: INDEXERS DOWN for less than 6 h\], IndexerRssCheck, NotificationStatusCheck, UpdateCheck. NOTICE, WARNING or ERROR: PackageGlobalMessageCheck, ServerSideNotificationService. Meaning of the shared names as in Radarr. Sonarr does not have MovieCollectionRootFolderCheck, NamingConfigCheck, OidcConfigurationCheck, PTPOldSettingsCheck, ReleaseBranchCheck, RemovedMovieCheck, SlackUrlCheck and SqliteVersionCheck.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/\*.cs (28 classes) and src/NzbDrone.Core/HealthCheck/ServerSideNotificationService.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: mark 'no indexer can be searched'</summary>

source IndexerSearchCheck, type ALWAYS warning, never error. Three reasons are tested in this order and only the first hit is reported; tell them apart by the end of wikiUrl. (a) #no-indexers-available-with-automatic-search-enabled-radarr-will-not-provide-any-automatic-search-results (in Sonarr with 'sonarr' instead of 'radarr'): no indexer has automatic search switched on, so searches via command are pointless. (b) #no-indexers-available-with-interactive-search-enabled: concerns only the manual search in the UI; commands still work. (c) #indexers-are-unavailable-due-to-failures: all indexers with automatic search are blocked at the moment, so a search is pointless now. Case (b) hides case (c). Only indexers with valid settings count. Tags are not considered: a movie or series can still be left without a suitable indexer although this check is fine.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/IndexerSearchCheck.cs, Check(); src/NzbDrone.Core/Indexers/IndexerFactory.cs, AutomaticSearchEnabled()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: mark 'indexers are down'</summary>

IndexerStatusCheck covers blocked indexers whose series of failures began less than 6 hours ago, IndexerLongTermStatusCheck those older than 6 hours. In both: error = the number in this group equals the number of ALL enabled indexers, warning = some. If all indexers are down but split over both groups, both report only warning. 'Enabled' means RSS, automatic or interactive search is on, so indexers that are not used for automatic searches count too. For the decision 'can I search now' IndexerSearchCheck with the marker #indexers-are-unavailable-due-to-failures is the exact sign, not these two.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/IndexerStatusCheck.cs and IndexerLongTermStatusCheck.cs, Check(); src/NzbDrone.Core/Indexers/IndexerDefinition.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: mark 'no download client or not reachable'</summary>

DownloadClientCheck: warning with wikiUrl ending #no-download-client-is-available = no enabled client; error with #unable-to-communicate-with-download-client = a client cannot be reached. The check stops at the FIRST unreachable client, so the others may still work. It really contacts every enabled client. DownloadClientStatusCheck (#download-clients-are-unavailable-due-to-failures): error = all enabled clients are blocked, warning = some; it only appears after at least 5 minutes of failures. For 'no client works at all' use DownloadClientStatusCheck with type error or DownloadClientCheck with type warning.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/DownloadClientCheck.cs and DownloadClientStatusCheck.cs, Check(); src/NzbDrone.Core/Download/DownloadClientStatusService.cs*

**Nachgeprüft:** wrong. Types and markers are right. Wrong is 'It really contacts every enabled client'. The check only calls `downloadClient.GetItems();` and never reads the result (src/NzbDrone.Core/HealthCheck/Checks/DownloadClientCheck.cs, Check(), all four tags). For Sabnzbd, Aria2, TorrentBlackhole, UsenetBlackhole and Pneumatic GetItems() is an iterator (`yield return`, e.g. src/NzbDrone.Core/Download/Clients/Sabnzbd/Sabnzbd.cs lines 186-195), so no request is sent and this check can NEVER report them as unreachable. Really contacted are qBittorrent, Deluge, NZBGet, NzbVortex, Transmission, rTorrent, uTorrent, Flood, Hadouken, Download Station, Freebox and, in Radarr v7.1.2.11103, RQBit. Clients in back-off are tested too (GetDownloadClients() without the filter). For SABnzbd only DownloadClientStatusCheck helps, after at least 5 minutes of failures; these are recorded by RefreshMonitoredDownloads, which does read the list (DownloadMonitoringService.cs: `downloadClient.GetItems().ToList()`).

</details>

<details>
<summary>3 health: mark 'root folder missing'</summary>

RootFolderCheck, type error, wikiUrl ending #missing-root-folder. It only covers root folders used by at least one movie/series (for paths outside every root folder: the parent folder). The path is only in the translated message. ImportListRootFolderCheck and (Radarr) MovieCollectionRootFolderCheck also speak of missing root folders but only concern import lists and collections, not searching. Also useful: MountCheck, type error, marker #movies-mount-ro (Radarr) or #series-mount-ro (Sonarr) = library is read-only, imports will fail.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/RootFolderCheck.cs and MountCheck.cs, Check()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: how often the checks run, how old a result can be</summary>

Runs: (a) once right after app start; (b) once more with the first event after 15 minutes of running time; (c) every 6 hours through the task CheckHealth; (d) on certain events, 5 s after the first of them. Indexer and client checks react to adding, changing, deleting and to every change of the failure state, so an outage normally shows up seconds after the failed request. RootFolderCheck has no event for a vanished drive (only start, 6-hour run, deleting or moving a movie/series, failed import) and can be up to 6 hours old; GET /api/v3/rootfolder is live. The END of a block triggers no event: the entries stay until the next request to this indexer (RSS sync by default every 30 minutes in Radarr, 15 minutes in Sonarr) or until the next 6-hour run. The results of a run are stored only when all checks of that run are finished, some of which use the internet; if one check throws an exception, the whole run is discarded and the old results stay. lastExecution of CheckHealth in system/task shows only (c) and manually started runs.

*Quelle: src/NzbDrone.Core/HealthCheck/HealthCheckService.cs; src/NzbDrone.Core/Jobs/TaskManager.cs; src/NzbDrone.Core/Configuration/ConfigService.cs, RssSyncInterval*

**Nachgeprüft:** incomplete. Times and triggers are right. Missing: (1) 'If one check throws, the whole run is discarded' is not a rare case. UpdateCheck asks the project's update server without any try/catch as soon as the installed build is older than 14 days (src/NzbDrone.Core/HealthCheck/Checks/UpdateCheck.cs: `if (BuildInfo.BuildDateTime < DateTime.UtcNow.AddDays(-14))`; src/NzbDrone.Core/Update/UpdateCheckService.cs and UpdatePackageProvider.cs, GetLatestUpdate(); all four tags). Without internet, or with that server down, the start run, the run after 15 minutes and every 6-hour run are therefore lost completely, including RootFolderCheck, IndexerSearchCheck and DownloadClientCheck; after a start without internet the list can stay \[\]. ProxyCheck does the same if the proxy's host name cannot be resolved (`Dns.GetHostAddresses` stands outside its try). Runs started by indexer or client events contain only the checks for these events and are not affected. (2) RootFolderCheck also runs again after a successful import if it had failed before (RootFolderCheck.cs: `CheckOn(typeof(MoviesImportedEvent), CheckOnCondition.FailedOnly)`, Sonarr: EpisodeImportedEvent). (3) MountCheck, SystemTimeCheck and AppDataLocationCheck react to no event at all; SqliteVersionCheck (Radarr) is not part of the 6-hour run.

</details>

<details>
<summary>3 health: are the source values stable?</summary>

Yes. No source value was renamed or removed between the oldest and the newest version. New: Radarr 7.1.2 has AllowedHostsCheck, NamingConfigCheck and OidcConfigurationCheck; Sonarr 4.0.20 has AllowedHostsCheck and MetadataCheck. The wikiUrl markers of all checks relevant for searching are identical too; in Radarr only those of ImportListStatusCheck and MountCheck changed. The message texts did change in places. The tool should react only to a fixed list of known sources and ignore the rest.

*Quelle: src/NzbDrone.Core/HealthCheck/Checks/\*.cs, compared by class name and marker in all four tags*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>3 health: how long an indexer or client stays blocked</summary>

Indexer: 1 minute after the first failure, then 5, 15, 30, 60 minutes, 3, 6, 12, 24 hours, one step up per further failure and one step down per success. DNS and connection errors do not raise the step. After a request limit (HTTP 429 or a limit reported by the indexer) the block lasts as long as the indexer demands, otherwise at least 1 hour. During the first 15 minutes after app start the step does not rise and a block lasts 5 minutes at most (except for request limits). Download client: no block during the first 5 minutes of failures, then up to 60 minutes at most. The v3 API has no endpoint that returns the end of a block.

*Quelle: src/NzbDrone.Core/ThingiProvider/Status/EscalationBackOff.cs and ProviderStatusServiceBase.cs, RecordFailure(); src/NzbDrone.Core/Download/DownloadClientStatusService.cs; src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases()*

**Nachgeprüft:** wrong. The ladder, the start-up rule and the client rule are right. Wrong is 'DNS and connection errors do not raise the step'. RecordConnectionFailure() is only called for a WebException with status NameResolutionFailure or ConnectFailure (src/NzbDrone.Core/Indexers/HttpIndexerBase.cs, FetchReleases()). The app's HTTP code never delivers one for a failed connection: src/NzbDrone.Common/Http/Dispatchers/ManagedHttpDispatcher.cs creates WebException only for ReceiveFailure and Timeout. Refused connections and DNS errors arrive as HttpRequestException (dotnet/runtime v6.0.36 and v10.0.0, ConnectHelper.cs, CreateWrappedException(): `new HttpRequestException(`), fall into the last `catch (Exception ex)` and call the normal RecordFailure(), which raises the step. Same in all four tags (from reading, not tried). So a longer internet outage drives all indexers up the ladder and they stay blocked, up to 24 hours, although the connection is back. Further: after a request limit the demanded time (or 1 hour) is rounded UP to the next step of the ladder (src/NzbDrone.Core/ThingiProvider/Status/ProviderStatusServiceBase.cs: `CalculateBackOffPeriod(status) < minimumBackOff`), e.g. 90 minutes become 3 hours, at most 24 hours, and the raised step stays. A success lowers the step by only one but ends the block at once (`status.DisabledTill = null`). The state is stored in the database and survives a restart.

</details>

<details>
<summary>4 diskspace: fields and coverage (Radarr)</summary>

GET /api/v3/diskspace returns a plain array; item: path, label, freeSpace, totalSpace (bytes). id is missing, label is missing if there is none. path is NOT the root folder but the drive or mount point: on Windows for example D:\ or \\server\share, on Linux the mount point. Covered: (1) the path root of every existing root folder used by at least one movie; (2) all mounted drives of type Fixed or Network. On Linux the path root is always /, so (1) only yields / there, which in Docker is the container's own file system; the media drive only appears through (2). Left out in (2): /boot, /etc, /var/lib, /snap, Docker's own mounts, .timemachine, and every file system type the app does not know as fixed or network. The list is sorted by path.

*Quelle: src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, GetFixedDisksRootPaths() and GetMoviesRootPaths(); src/Radarr.Api.V3/DiskSpace/DiskSpaceResource.cs; src/NzbDrone.Mono/Disk/ProcMountProvider.cs and FindDriveType.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>4 diskspace: coverage (Sonarr)</summary>

Same fields and same principle as in Radarr, with series instead of movies, but in ALL versions only mounted drives of type Fixed. Under Linux/Docker a library on a network drive (cifs, nfs) therefore does not appear at all; its free space is only available through GET /api/v3/rootfolder. On Windows a network path is included if at least one series is stored there. Not sorted: drives with series first, then the others.

*Quelle: src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, GetFixedDisksRootPaths() and GetSeriesRootPaths()*

**Nachgeprüft:** incomplete. Right, with two additions for both Sonarr tags (v4.0.10.2544, v4.0.20.3014): virtiofs mounts are not recognised and are missing just like network drives (src/NzbDrone.Mono/Disk/FindDriveType.cs has no entry `virtiofs`; Radarr has it from v7.1.0.10948), and .timemachine is not excluded (src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, `_regexSpecialDrive`).

</details>

<details>
<summary>4 diskspace: cost, unreadable paths, network drives</summary>

Nothing is cached: every request reads all movie/series paths from the database, checks each root folder for existence and queries all drives, some of them several times. There is no timeout in the code, so a hanging network drive can hold up the answer; the tool needs its own timeout. A path that cannot be read is left out and only logged; the others are still returned. A path whose size is unknown (null) is left out too. Exception on Windows: if the system call fails, freeSpace and totalSpace are 0. So a missing entry means 'unknown', and totalSpace 0 also means 'unknown', not 'full'.

*Quelle: src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs, GetDiskSpace(); src/NzbDrone.Windows/Disk/DiskProvider.cs, DriveFreeSpaceEx(); src/NzbDrone.Mono/Disk/DiskProvider.cs, GetAvailableSpace()*

**Nachgeprüft:** incomplete. Right except for the logging and one cache. Failures are logged only for the path roots of movie/series root folders (Warn `Unable to get free space for: `); for all other drives the message is suppressed (src/NzbDrone.Core/DiskSpace/DiskSpaceService.cs: `GetDiskSpace(optionalRootFolders, true)`, all four tags), and a path whose size is null is left out without any message from this service. 'Nothing is cached' holds for the sizes; the assignment path -&gt; root folder is cached for one day (src/NzbDrone.Core/RootFolders/RootFolderService.cs, GetBestRootFolderPath(): `TimeSpan.FromDays(1)`, all four tags). How long a dead network drive blocks the answer stays open: nothing in the code limits it.

</details>

<details>
<summary>4 disk full: limit from which the app rejects releases</summary>

GET /api/v3/config/mediamanagement contains minimumFreeSpaceWhenImporting (in MB, 1 MB = 1024\*1024 bytes, default 100, smallest allowed value 100) and skipFreeSpaceCheckWhenImporting (default false). During a search a release is rejected if free space on the drive of the movie/series folder minus the release size is below this limit; on a full drive a search therefore brings nothing. If the free space cannot be determined, the release is accepted. With skipFreeSpaceCheckWhenImporting=true nothing is checked.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs, IsSatisfiedBy(); src/&lt;App&gt;.Api.V3/Config/MediaManagementConfigResource.cs; src/NzbDrone.Core/Configuration/ConfigService.cs*

**Nachgeprüft:** incomplete. Fields, defaults and calculation are right. 'If the free space cannot be determined, the release is accepted' is not generally true: (1) Windows, all four tags: if the size query fails, 0 is returned instead of null (src/NzbDrone.Windows/Disk/DiskProvider.cs, DriveFreeSpaceEx(): `return 0;`), so every release is REJECTED (src/NzbDrone.Core/DecisionEngine/Specifications/FreeSpaceSpecification.cs: `if (remainingSpace <= 0)`, 'Importing after download will exceed available disk space'). (2) Radarr v5.10.4.9218: a missing drive throws DirectoryNotFoundException, which DownloadDecisionMaker.cs, EvaluateSpec() turns into a rejection (`return new Rejection($"{spec.GetType().Name}: {e.Message}")`), so here too everything is rejected; the exception is caught from v5.12.1.9289 on. Accepted is only the case null (Linux: no matching mount) and, in the versions with the catch, a missing drive.

</details>

<details>
<summary>5 rootfolder: fields and cost</summary>

GET /api/v3/rootfolder returns a plain array; item: id, path, accessible (bool, always present), freeSpace (bytes, optional), unmappedFolders (optional array of name, path, relativePath). There is no totalSpace in the answer. Yes, it is expensive: for every root folder the app checks the folder, determines the free space and lists ALL subfolders (one level deeper for each path separator in the configured folder format), then compares them with all movie/series paths. Nothing is cached and the listing cannot be switched off. The root folders are processed one after the other with at most 5 s waiting time each, so the answer can take 5 s times the number of root folders. After the limit the work goes on in the background. GET /api/v3/rootfolder/{id} does the same for one folder; ?timeout=false removes the limit. Query it rarely, not before every search.

*Quelle: src/NzbDrone.Core/RootFolders/RootFolderService.cs, AllWithUnmappedFolders(), GetDetails(), GetUnmappedFolders(); src/&lt;App&gt;.Api.V3/RootFolders/RootFolderController.cs and RootFolderResource.cs*

**Nachgeprüft:** incomplete. Right for the list. GET /api/v3/rootfolder/{id} does NOT behave the same: RootFolderService.Get(int id, bool timeout) has no try/catch, so an error while reading the folder gives HTTP 500, whereas the list catches it and returns the folder with unmappedFolders \[\] (src/NzbDrone.Core/RootFolders/RootFolderService.cs, Get() and AllWithUnmappedFolders(): `folder.UnmappedFolders = new List<UnmappedFolder>();`, all four tags). The list also skips a path that is not valid for the operating system (`folder.Path.IsPathValid(PathValidationType.CurrentOs)`; accessible=false, no freeSpace); the single request does not have this protection. An unknown id gives 404.

</details>

<details>
<summary>5 rootfolder: meaning of accessible, when freeSpace is null</summary>

freeSpace is nullable internally; null means that the field is MISSING in the JSON. It is missing if the folder does not exist (accessible=false, unmappedFolders missing too), if the 5 s ran out before, if no matching mount was found (Linux), or if reading threw an exception (accessible can then still be true and unmappedFolders is \[\]). On Windows a failed system call gives 0 instead. accessible=true only means that the folder exists, not that it is writable. accessible=false can also mean that the drive did not answer within 5 s. If a mount is gone but its empty folder still exists, accessible stays true and freeSpace belongs to the disk underneath (follows from the plain existence check). The type of the mount does not matter here, so network drives are included, unlike in diskspace.

*Quelle: src/NzbDrone.Core/RootFolders/RootFolderService.cs, GetDetails(); src/NzbDrone.Common/Disk/DiskProviderBase.cs, FolderExists() and GetMount()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6 movie/{id}: fields that matter</summary>

GET /api/v3/movie/{id}: monitored (bool), hasFile (bool), movieFileId (0 = no file), isAvailable (bool; already includes minimumAvailability and the availability delay from the settings), minimumAvailability, qualityProfileId, lastSearchTime (missing if never searched), movieFile (missing without a file) with id, quality, languages, size, dateAdded, qualityCutoffNotMet and more.

*Quelle: src/Radarr.Api.V3/Movies/MovieController.cs, GetResourceById() and MapToResource(); src/Radarr.Api.V3/Movies/MovieResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6 movie/{id} versus list: file with its score?</summary>

No. The list GET /api/v3/movie and the single GET /api/v3/movie/{id} are built the same way: BOTH contain movieFile with qualityCutoffNotMet, and NEITHER contains the real custom format score. In 7.1.2 movieFile.customFormatScore and customFormats are missing. The real score is in GET /api/v3/moviefile?movieId=&lt;id&gt; (repeatable: movieId=1&amp;movieId=2; returns an array) or GET /api/v3/moviefile/{movieFileId}, and in movieFile inside GET /api/v3/wanted/cutoff. moviefile without movieId or movieFileIds answers 400.

*Quelle: src/Radarr.Api.V3/Movies/MovieController.cs, MapToResource() and list method; src/Radarr.Api.V3/MovieFiles/MovieFileResource.cs, ToResource(); MovieFileController.cs, GetMovieFiles()*

**Nachgeprüft:** wrong. Wrong is 'and in movieFile inside GET /api/v3/wanted/cutoff'. The entries of wanted/cutoff (and wanted/missing) contain NO movieFile at all in v5.10.4.9218 and v7.1.2.11103: MovieRepository.PagedQuery() loads only Movie and MovieMetadata (src/NzbDrone.Core/Movies/MovieRepository.cs: `_database.QueryJoined<Movie, MovieMetadata>`), Movie.MovieFile is a plain property and stays null, and MovieResource.cs maps `model.MovieFile?.ToResource(...)`, so the field is left out. The real score is only available through GET /api/v3/moviefile?movieId=&lt;id&gt; or GET /api/v3/moviefile/{movieFileId}. The rest is right; the misleading customFormatScore = 0 in movie/{id} lasts up to v5.22.3.9889, from v5.22.4.9896 the field is missing (src/Radarr.Api.V3/MovieFiles/MovieFileResource.cs: `int? CustomFormatScore`).

</details>

<details>
<summary>6 episode/{id}: fields that matter</summary>

GET /api/v3/episode/{id} always contains series (with monitored, qualityProfileId, seasons\[\] with seasonNumber and monitored; without statistics), episodeFile (missing without a file) with the REAL customFormatScore, customFormats and qualityCutoffNotMet, and images. Further fields: id, seriesId, episodeFileId (0 = no file), seasonNumber, episodeNumber, airDate, airDateUtc, lastSearchTime (missing if never searched), hasFile, monitored. There is no isAvailable; use airDateUtc. The monitored flag of the season is only in series.seasons. The list GET /api/v3/episode needs seriesId (optionally with seasonNumber), episodeIds (repeatable) or episodeFileId, otherwise 400; there series, episodeFile and images only come with includeSeries, includeEpisodeFile, includeImages = true, and episodeFile then also has the real score.

*Quelle: src/Sonarr.Api.V3/Episodes/EpisodeControllerWithSignalR.cs, GetResourceById() and MapToResource(); EpisodeController.cs, GetEpisodes(); EpisodeResource.cs; src/Sonarr.Api.V3/EpisodeFiles/EpisodeFileResource.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6 unknown id (Radarr)</summary>

GET /api/v3/movie/{id} answers 404. In 7.1.2 the body is empty, so do not try to parse JSON. Only evaluate the status code.

*Quelle: src/Radarr.Http/REST/RestController.cs, GetResourceByIdWithErrorHandler(); src/NzbDrone.Core/Datastore/BasicRepository.cs, Get(int id)*

**Nachgeprüft:** incomplete. 404 is right, the open point can be settled. v5.10.4.9218 (net6.0) sends a JSON body: {"type":"https://tools.ietf.org/html/rfc7231#section-6.5.4","title":"Not Found","status":404,"traceId":"..."}. Reason: the API attribute switches on ASP.NET's API behaviour (src/Radarr.Http/VersionedApiControllerAttribute.cs: `IApiBehaviorMetadata`), which turns NotFound() into ProblemDetails (dotnet/aspnetcore v6.0.36: ClientErrorResultFilter.cs, src/Shared/ProblemDetailsDefaults.cs); there is no field `message`. v7.1.2.11103: empty body; this applies from v7.0.0.10815 on (src/Radarr.Http/REST/RestController.cs: `return TypedResults.NotFound();`), v6.4.4.10685 still uses NotFound(). Evaluating only the status code remains the right advice.

</details>

<details>
<summary>6 unknown id (Sonarr)</summary>

GET /api/v3/episode/{id} answers 404 through the MVC method NotFound(). The body is created by ASP.NET and not by the app (exact content open). Only evaluate the status code.

*Quelle: src/Sonarr.Http/REST/RestController.cs, GetResourceByIdWithErrorHandler(); src/NzbDrone.Core/Datastore/BasicRepository.cs, Get(int id)*

**Nachgeprüft:** incomplete. 404 is right, the open point can be settled. Both tags (v4.0.10.2544 and v4.0.20.3014, both net6.0) send a JSON body {"type":"https://tools.ietf.org/html/rfc7231#section-6.5.4","title":"Not Found","status":404,"traceId":"..."}, because src/Sonarr.Http/VersionedApiControllerAttribute.cs implements `IApiBehaviorMetadata` and ASP.NET then turns NotFound() into ProblemDetails (dotnet/aspnetcore v6.0.36: ClientErrorResultFilter.cs, src/Shared/ProblemDetailsDefaults.cs). It has no fields message/description like the app's own errors. Only evaluate the status code.

</details>

<details>
<summary>6 episode list with an unknown id: HTTP 500</summary>

GET /api/v3/episode?episodeIds=1&amp;episodeIds=2 answers 500 (JSON with message and description) as soon as ONE of the ids does not exist or an id is given twice, because the number of rows must match exactly. Safer: remove duplicates and query by seriesId, or fetch single ids and handle 404.

*Quelle: src/NzbDrone.Core/Datastore/BasicRepository.cs, Get(IEnumerable&lt;int&gt; ids); src/Sonarr.Api.V3/Episodes/EpisodeController.cs, GetEpisodes()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>6 qualityCutoffNotMet: what it says</summary>

It compares only the quality of the file with the cutoff of the quality profile (if upgrades are not allowed: with the first allowed quality). The custom format score plays no part. false therefore does not mean that the profile's custom format target has been reached.

*Quelle: src/NzbDrone.Core/DecisionEngine/Specifications/UpgradableSpecification.cs, QualityCutoffNotMet()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7 command list and command/{id}: what is contained, for how long</summary>

GET /api/v3/command returns ALL commands of every kind that are in the app's memory (searches, RSS sync, refreshes, health checks and so on): running ones first, then queued, then ended ones; within a status by priority. Plain array, not paged, cheap. Ended commands stay at least 5 minutes and are removed by a clean-up that runs every 5 minutes, so they vanish after about 5 to 10 minutes. GET /api/v3/command/{id} looks in memory first, then in the database, where an ended command is deleted by the clean-up one day after its end; after that 404.

*Quelle: src/&lt;App&gt;.Api.V3/Commands/CommandController.cs, GetStartedCommands(); src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, CleanCommands(); CommandRepository.cs, Trim(); CommandPriorityComparer.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7 command: fields and values</summary>

id, name, commandName, message, body, priority (low, normal, high), status (queued, started, completed, failed, aborted, cancelled, orphaned), result (unknown, successful, unsuccessful), queued, started, ended, duration, exception, trigger (unspecified, manual, scheduled), clientUserAgent, stateChangeTime, sendUpdatesToClient, updateScheduledTask, lastExecutionTime. Fields without a value are missing.

*Quelle: src/&lt;App&gt;.Api.V3/Commands/CommandResource.cs; src/NzbDrone.Core/Messaging/Commands/CommandStatus.cs, CommandResult.cs, CommandTrigger.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7 command: searches by people or other tools, ids in body</summary>

Yes. Searches that a person starts in the UI or another tool starts as a command are in the list, with their ids in body: MoviesSearch has body.movieIds; EpisodeSearch body.episodeIds; SeasonSearch body.seriesId and body.seasonNumber; SeriesSearch body.seriesId. The general searches MissingMoviesSearch and CutoffUnmetMoviesSearch (Radarr) and MissingEpisodeSearch and CutoffUnmetEpisodeSearch (Sonarr) appear too, but without the ids of the single items. Everything started through the API has trigger manual, no matter whether by a person, another tool or your own; searches the app starts itself have unspecified. clientUserAgent is normally missing. So remember your own command ids to tell them apart. NOT in the list: the interactive search in the UI (GET /api/v3/release), because it is not a command.

*Quelle: src/NzbDrone.Core/IndexerSearch/MoviesSearchCommand.cs, EpisodeSearchCommand.cs, SeasonSearchCommand.cs; src/&lt;App&gt;.Api.V3/Commands/CommandController.cs; src/&lt;App&gt;.Api.V3/Indexers/ReleaseController.cs*

**Nachgeprüft:** incomplete. Right, but there is a way to mark the tool's own commands. clientUserAgent is normally missing only because the app reads a header literally named UserAgent, without a hyphen (src/&lt;App&gt;.Api.V3/Commands/CommandController.cs, StartCommand(): `command.ClientUserAgent = Request.Headers["UserAgent"];`, all four tags). A tool that additionally sends the header `UserAgent: <own name>` with its POST finds this name again in clientUserAgent and body.clientUserAgent (CommandResource.cs: `UserAgentParser.SimplifyUserAgent(model.Body.ClientUserAgent)`; only values starting with Mozilla/5.0 are suppressed). It is stored with the body. It is not part of the equality test (CommandEqualityComparer.cs skips properties declared in Command), so if an equal command of somebody else is already queued or running, you get that one back without your name. From reading, not tried on a running app.

</details>

<details>
<summary>7 command: the same command twice</summary>

If an equal command (same name and same set of ids; order and duplicates do not matter) is queued or running, POST creates nothing new and returns the existing command with its id. \[1\] and \[1,2\] are not equal and run separately, so the same movie can be searched twice. Before sending, compare the ids in body of all queued and started commands yourself. After the end an equal command is created anew.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandQueueManager.cs, Push(); CommandEqualityComparer.cs, Equals()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7 command: result gets lost later, behaviour after a restart</summary>

result and message are only reliable while the command is still in memory (about 5 to 10 minutes after its end). At the end only the end time, status, duration and exception are written to the database, and message is never stored. Later GET /api/v3/command/{id} returns result unknown and no message, although status completed or failed is right. After an app restart, commands that were running have the status orphaned (only found by id), and queued ones are put back into the queue.

*Quelle: src/NzbDrone.Core/Messaging/Commands/CommandRepository.cs, End() and OrphanStarted(); CommandQueueManager.cs, Requeue(); src/NzbDrone.Core/Datastore/TableMapping.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>7 command: search without a usable indexer</summary>

If no indexer is left (all blocked, none with automatic search, or none whose tags match the movie/series), the search command still ends normally, without results. The app then does NOT update lastSearchTime. If at least one indexer was used, lastSearchTime is set, even if the request to it failed. Comparing lastSearchTime before and after therefore shows whether a search really took place.

*Quelle: src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs, Dispatch()*

**Nachgeprüft:** incomplete. Right for the case described. Three additions for the comparison of lastSearchTime (src/NzbDrone.Core/IndexerSearch/ReleaseSearchService.cs): (1) All four tags: the interactive search in the UI sets lastSearchTime too (Dispatch() does not distinguish: `if (indexers.Any())`), so a changed value does not prove that the own command caused it. (2) Sonarr, both tags: SeasonSearch sets it for ALL episodes of the season (standard and anime series), also for unmonitored ones and ones with a file (`_episodeService.UpdateLastSearchTime(criteriaBase.Episodes)`). (3) Sonarr, both tags: an unchanged value has a second possible cause: nothing to search. For an anime season without a monitored, already aired episode, a daily season without a monitored episode with an air date, or a season number without episodes, no request is sent and the command still ends as completed although the indexers are fine (SearchAnimeSeason(), SearchDailySeason(), GetSceneSeasonMappings()).

</details>

<details>
<summary>8 ready: /ping</summary>

GET or HEAD /ping (not under /api/v3, but below the URL base if one is set) needs no API key and is the cheapest check: 200 with {"status":"OK"}, or 500 with {"status":"Error"} if the database cannot be read (result cached for 5 s). While the app is starting it answers 503. It does not prove that the API key is right, nor whether it is Radarr or Sonarr that answers.

*Quelle: src/&lt;App&gt;.Http/Ping/PingController.cs, GetStatus()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8 ready: system/status and version header</summary>

GET /api/v3/system/status needs the API key, only reads values from memory and is therefore cheap too. Useful fields: appName (Radarr or Sonarr), instanceName, version, startTime (changes with every restart), migrationVersion, databaseType, urlBase, isDocker, isWindows, isLinux. It is the best single check, because it proves key, app and version at the same time. In addition, API answers carry the header X-Application-Version, also the 503 during start-up, but not a 401.

*Quelle: src/&lt;App&gt;.Api.V3/System/SystemController.cs, GetStatus(); src/&lt;App&gt;.Http/Middleware/VersionMiddleware.cs; src/NzbDrone.Host/Startup.cs, Configure()*

**Nachgeprüft:** wrong. Wrong is 'only reads values from memory'. Every request opens the main database twice: for databaseVersion (`dbConnection.ServerVersion`) and for migrationVersion (`SELECT "Version" from "VersionInfo" ORDER BY "Version" DESC LIMIT 1`), src/NzbDrone.Core/Datastore/Database.cs, used by src/&lt;App&gt;.Api.V3/System/SystemController.cs, GetStatus(), all four tags. It is still cheap, but it is also a database check: with an unreadable database it answers 500, and a 200 proves that the database can be read. The rest is right; isContainerized exists in Radarr from v6.4.4.10684.

</details>

<details>
<summary>8 answers during start-up and database migration</summary>

Two phases. (1) Database migration: it runs before the web server starts listening, so there is no HTTP answer at all (connection refused). (2) Then, until start-up is finished: 503 for everything. Paths under /api get JSON with the one field errorMessage (text: &lt;App&gt; is starting up, please try again later), all others incl. /ping get the same text as text/plain. Authentication comes first: a wrong or missing API key gives 401 even in phase 2. Right after phase 2 the queue and health are still empty (see questions 1 and 3), so wait a few minutes after startTime before trusting them.

*Quelle: src/&lt;App&gt;.Http/Middleware/StartingUpMiddleware.cs, InvokeAsync(); src/NzbDrone.Host/Startup.cs, Configure()*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8 access: API key and missing URL base (Radarr)</summary>

API key as header X-Api-Key, as Authorization: Bearer or as query parameter apikey; missing or wrong = 401 with an empty body. If a URL base is configured and the tool leaves it out, the app redirects to the address with the URL base: 307 in 7.1.2, so the method is kept.

*Quelle: src/Radarr.Http/Middleware/UrlBaseMiddleware.cs, InvokeAsync(); src/Radarr.Http/Authentication/ApiKeyAuthenticationHandler.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8 access: API key and missing URL base (Sonarr)</summary>

API key as header X-Api-Key, as Authorization: Bearer or as query parameter apikey; missing or wrong = 401 with an empty body. A missing URL base leads to a 307 redirect that keeps the method.

*Quelle: src/Sonarr.Http/Middleware/UrlBaseMiddleware.cs, InvokeAsync(); src/Sonarr.Http/Authentication/ApiKeyAuthenticationHandler.cs*

**Nachgeprüft:** confirmed

</details>

<details>
<summary>8 access: AllowedHosts filter in the newest versions</summary>

The newest versions of both apps have a setting AllowedHosts. If it is filled, requests with another host name are rejected before anything else happens, including the API and /ping. Always allowed are localhost, 127.0.0.1, \[::1\] and the machine's own name; empty = everything allowed. A tool that uses a Docker service name or an IP address can be locked out by this. If it is empty and login is not always required, health shows the permanent warning AllowedHostsCheck.

*Quelle: src/NzbDrone.Host/Startup.cs, Configure(); src/NzbDrone.Core/HealthCheck/Checks/AllowedHostsCheck.cs; src/NzbDrone.Core/Configuration/ConfigFileProvider.cs*

**Nachgeprüft:** incomplete. Right, and the open point can be settled: a rejected request gets HTTP 400 with Content-Type text/html and the text 'Bad Request - Invalid Hostname' (dotnet/aspnetcore v6.0.36 and v10.0.0, HostFilteringMiddleware.cs; IncludeFailureMessage is true by default and the apps do not change it). The app's code is in src/NzbDrone.Host/ConfigureHostFilteringOptions.cs. The filter exists in Radarr from v6.4.3.10645 (not in v6.4.2.10590) and in Sonarr from v4.0.19.3006 (not in v4.0.19.3001). Details: several names are separated by comma or semicolon; '\*' allows everything; '\*.domain' works as a wildcard; a request without a Host name is let through (`options.AllowEmptyHosts = true`); the setting can also come from the server options/environment (ConfigFileProvider.cs: `_serverOptions.AllowedHosts ?? GetValue("AllowedHosts", string.Empty)`); Radarr v7.1.2.11103 ignores bind addresses such as 0.0.0.0 in the list.

</details>

<details>
<summary>all questions: format of the JSON answers</summary>

Field names and enum values in camelCase. Fields with the value null are LEFT OUT completely, id also when it is 0; so always read with a default value. Times are UTC in the form yyyy-MM-ddTHH:mm:ssZ without fractions. Durations (timeleft, duration, lastDuration) are .NET texts: hh:mm:ss, with leading days (1.02:03:04) and possibly fractions of a second. Error answers: 500 as an object with message and description; validation errors 400 as an array; 400 for missing parameters as an object with message.

*Quelle: src/NzbDrone.Common/Serializer/System.Text.Json/STJson.cs, STJUtcConverter.cs, STJTimeSpanConverter.cs; src/&lt;App&gt;.Http/ErrorManagement/&lt;App&gt;ErrorPipeline.cs*

**Nachgeprüft:** incomplete. Names, enum values, left-out null fields, times and durations are right in all four tags. The list of error formats is not complete: (1) A parameter that cannot be converted or a malformed JSON body gives 400 as ASP.NET ProblemDetails (object with type, title, status, traceId and errors), not an array and without message (`IApiBehaviorMetadata` in VersionedApiControllerAttribute.cs, all four tags). (2) 404 for an unknown id: ProblemDetails in Radarr v5.10.4.9218 and both Sonarr tags, empty body in Radarr v7.1.2.11103. (3) 401: empty body. (4) 503 during start-up: object with only errorMessage. (5) 400 of the host filter: text/html. (6) An Accept header that does not allow JSON is answered with 406 by the MVC endpoints (src/NzbDrone.Host/Startup.cs: `options.ReturnHttpNotAcceptable = true;`). In the 500 object, description is the complete exception text including the stack trace (&lt;App&gt;ErrorPipeline.cs: `Description = exception?.ToString()`), so do not show it to users. The tool should look at the status code first and treat every error body as optional.

</details>

<details>
<summary><b>Offen geblieben und überraschend</b></summary>

- Exact body of the 404 in Radarr 5.10.4 and in both Sonarr versions: it is created by ASP.NET, not by the app's source. Only rely on the status code.
- Exact answer when the AllowedHosts filter rejects a request (probably 400): it comes from the framework, not from the app's source.
- How long GET /api/v3/diskspace hangs on a dead network drive: there is no timeout in the code, it depends on the operating system.
- That the path root on Linux is always / is behaviour of .NET, not visible in the app's source. The statement about Docker in question 4 builds on it; one look at a real Linux installation would confirm it.
- Which messages and types the project's own server sends for ServerSideNotificationService cannot be seen in the source.
- Only the oldest and newest tags were read (plus a comparison of the four Sonarr builds 4.0.10.2544, .2579, .2624, .2656). In which version in between something changed, for example network drives in Radarr's diskspace, is open.
- Nothing was tried on a running installation; all statements come from reading the source.
- Version tags: Radarr v5.10.4.9218 is the only 5.10.4 tag, v7.1.2.11103 the newest release tag. For Sonarr v4.0.20.3014 and v4.0.20.3012 point to the same commit.
- 'No indexer can be searched' (IndexerSearchCheck) is only a warning, never an error. A tool that reacts only to errors misses exactly the most important case.
- IndexerSearchCheck has three reasons under the same source and type. One of them (interactive search is off) does not concern the tool and hides the serious one. Only the end of wikiUrl tells them apart; message is translated.
- If all indexers are down but some for less and some for more than 6 hours, both status checks report only a warning.
- Health can be outdated in both directions: the end of a block triggers no event (entry can stay for up to one RSS interval, at worst 6 hours), and a vanished root folder may only be noticed after 6 hours. Do not use health as a hard lock without a time limit.
- An empty health list right after the start does not mean healthy, only not checked yet. One check that throws discards the results of its whole run.
- Do not treat 'health is not empty' as a problem: the newest versions can show a permanent AllowedHostsCheck warning. Use a fixed list of sources.
- Queue 0 can mean 'download client not reachable': its downloads disappear from the queue instead of being shown as an error.
- totalCount also contains stuck imports and unknown downloads. A tool that waits for an empty queue can wait forever because of one forgotten entry.
- Sonarr counts episodes, not downloads: one season pack can exceed a queue limit on its own, and its full size is repeated in every entry. Group by downloadId.
- Radarr's movie endpoints never return the real custom format score: 0 in 5.10.4 (looks real), field missing in 7.1.2. Use /api/v3/moviefile.
- Fields with null are missing instead of being null, for example freeSpace, lastSearchTime, movieFile, trackedDownloadState.
- The queue fields are called sizeleft and timeleft, not sizeLeft and timeLeft.
- queue/details in Sonarr ignores episodeIds as soon as seriesId is given.
- GET /api/v3/episode?episodeIds=... answers 500 if a single id is unknown or given twice.
- diskspace does not contain network drives under Linux/Docker, except in Radarr 7.1.2, and its path is the drive or mount point, not the root folder. A missing entry means unknown, not full.
- On Windows free space 0 can also mean that the query failed; with totalSpace 0 it is certainly not a full disk.
- rootfolder lists all subfolders on disk at every request and can take 5 s per root folder. accessible=false can also just be a timeout.
- A search without a usable indexer ends as completed without an error. The only sign is that lastSearchTime has not changed. Tags can cause this for single movies or series although health is fine.
- Too many searches can lock the tool out itself: after a request limit an indexer is blocked for at least 1 hour if it gives no time of its own.
- With a missing URL base Radarr 5.10.4 redirects with 302; a POST can silently become a GET, and no search is started although the answer is 200.
- During start-up even /ping answers 503, during the database migration there is no answer at all, and a wrong API key gives 401 before the 503.
- All API commands have trigger manual, so the tool cannot tell its own searches from others by it; remember the command ids. The interactive search in the UI is not in the command list at all.
- The result of a command is only available for about 5 to 10 minutes after its end; later it says unknown.
- Commands are only merged if the set of ids is exactly the same; \[1\] and \[1,2\] both run.
- The Sonarr 4.0.10 builds are not all equal: up to .2579 a pending release of a deleted series makes the queue endpoints answer 500; fixed from .2624 on.
- The Sonarr repository also contains Radarr tags (v4.1 to v4.7 and v5.\*). For Sonarr v4 only v4.0.\* counts; otherwise 'newest tag' picks the wrong app.
- Outcome of a search: for MoviesSearch, EpisodeSearch and SeasonSearch `result` is never `unsuccessful`; at the end CommandQueueManager.cs sets Successful if nothing else was reported, and only DownloadedMovieCommandService.cs / DownloadedEpisodesCommandService.cs report Unsuccessful. completed + successful therefore says nothing about finds. The number is only in `message` (English, not translated, only while the command is in memory): 'Completed search for {0} movies. {1} reports downloaded.' (MoviesSearchService.cs), 'Episode search completed. {0} reports downloaded.' (EpisodeSearchService.cs; written once per episode, so with several ids only the number of the last episode remains), 'Season search completed. {0} reports downloaded.' (SeasonSearchService.cs). Radarr v5.10.4.9218 and v7.1.2.11103, Sonarr v4.0.10.2544 and v4.0.20.3014.
- Before sending, every id must exist and be listed only once. MoviesSearch loads all ids in one go; a single unknown or duplicate id makes the whole command end as failed without searching any movie (MoviesSearchService.cs: `_movieService.GetMovies(message.MovieIds)`; BasicRepository.cs: `Expected query to return ...`, both Radarr tags). EpisodeSearch works id by id without a try/catch: at the first unknown id, or a daily episode without an air date ('Air date is missing'), the command fails and the ids after it are not searched (EpisodeSearchService.cs, ReleaseSearchService.cs, both Sonarr tags).
- Unknown ids in list endpoints give \[\] with 200, not 404: GET /api/v3/episode?seriesId=, GET /api/v3/moviefile?movieId=, queue/details?movieId= and ?seriesId= (EpisodeController.cs, MovieFileController.cs, QueueDetailsController.cs, all four tags). Only /movie/{id} and /episode/{id} prove that an item still exists.
- To decide whether an item with a file is still 'open', the quality profile is needed: GET /api/v3/qualityprofile/{id} with upgradeAllowed, cutoff, minFormatScore, cutoffFormatScore (QualityProfileResource.cs, all four tags). The API has no flag for the custom format target; compare customFormatScore of the file yourself. The app's own test is score &lt; cutoffFormatScore; with upgradeAllowed=false it uses minFormatScore from Radarr v5.16.0.9485 and Sonarr v4.0.11.2680 on (UpgradableSpecification.cs, CustomFormatCutoffNotMet()). Radarr's wanted/cutoff looks only at quality (MovieCutoffService.cs).
- A tag mismatch (no indexer for this title although health is fine) can be detected beforehand: GET /api/v3/indexer returns enableAutomaticSearch and tags for each indexer (IndexerResource.cs, ProviderResource.cs). Usable are indexers without tags or with a tag in common with movie.tags / series.tags (ReleaseSearchService.cs, Dispatch(): `i.Definition.Tags.Empty() || i.Definition.Tags.Intersect(...)`, all four tags).
- Rule behind isAvailable in Radarr (src/NzbDrone.Core/Movies/Movie.cs, IsAvailable(), same in v5.10.4.9218 and v7.1.2.11103): minimumAvailability tba/announced = always available; inCinemas with a cinema date = that date; otherwise the earlier of digital and physical release; if both are missing, cinema date + 90 days; without any date never. The availability delay in days is added.
- rootfolder: the values are filled in the order accessible, freeSpace, unmappedFolders (RootFolderService.cs, GetDetails(), all four tags). If only listing the subfolders takes longer than 5 s, accessible=true and freeSpace are already valid and only unmappedFolders is missing; that is not a sign of a disk problem.
- errors in queue/status is practically never true in the newest versions either: RejectedImportService.cs calls Fail(), but DownloadProcessingService.cs handles the entry in the same run (ProcessFailed()) and it leaves the queue; it only stays if there is no grab history for the download. For stuck downloads look at warnings and at trackedDownloadState importBlocked/importPending. Fail() exists from Radarr v5.22.0.9808 and Sonarr v4.0.11.2724.
- The number of commands that run at the same time is not fixed in Radarr: environment variable THREAD\_LIMIT (2 to 10, default 2) plus 1, so 3 by default; Sonarr always 3 (src/NzbDrone.Core/Messaging/Commands/CommandExecutor.cs, all four tags). RefreshMonitoredDownloads has high priority but cannot interrupt running searches.
- No reading endpoint makes the app test an indexer or client right now. POST /api/v3/downloadclient/testall and /indexer/testall do (also for SABnzbd), but they have side effects: a successful test lowers the failure step and lifts the block, a failed one counts as a further failure (ProviderControllerBase.cs, TestAll(); DownloadClientFactory.cs and IndexerFactory.cs, Test(), all four tags).
- Formalities of POST /api/v3/command: Content-Type must be application/json (`[Consumes("application/json")]`); an unknown command name gives 500, not 400/404, because the type is looked up with Single(); upper/lower case of the name does not matter; the answer is 201 even if an already existing equal command is returned (CommandController.cs, all four tags).
- Right after the 503 phase ends the start work may still be running: AppLifetime.cs sets `_runtimeInfo.IsStarting = false` before it publishes ApplicationStartedEvent (all four tags). Do not send commands in the first seconds, and trust queue and health only some minutes after startTime.
- Open point 'versions in between', settled by comparing the release tags. Radarr, first tag with the change: free-space check catches a missing drive v5.12.1.9289; redirect 307 instead of 302 v5.12.2.9335; queue endpoints no longer 500 for a deleted movie v5.15.0.9412; queue status as enum v5.15.1.9463; customFormatScore missing instead of 0 v5.22.4.9896; diskspace with network drives and sorted by path v5.26.2.10099; AllowedHosts filter and marker #movies-mount-ro v6.4.3.10645; 404 without body v7.0.0.10815; virtiofs v7.1.0.10948. Sonarr: pending-release fix and status enum v4.0.10.2624; AllowedHosts filter v4.0.19.3006.
- Open point 'path root on Linux', settled: .NET always returns / for an absolute path (dotnet/runtime v6.0.36 and v10.0.0, Path.Unix.cs, GetPathRoot(): `return IsPathRooted(path) ? PathInternal.DirectorySeparatorCharAsString : string.Empty;`). The statement about Docker in question 4 holds.
- Remain open: how long diskspace hangs on a dead network drive (no time limit in the code), which messages the project's server sends for ServerSideNotificationService (only the first entry of its list is used, type and address come from the server), and everything that only a test on a running installation could show.
- The note about the tags in the Sonarr repository is incomplete: besides v4.1 to v4.7 and v5.\* it also contains Radarr's v6.0 to v6.4 tags and eight Radarr tags inside the v4.0 family (v4.0.0.5745 to v4.0.5.5981). The tags v5.0.0.12 to v5.0.0.3190 exist only there, so they are not Radarr's. 'Only v4.0.\* counts' is therefore not enough: sort by the third number (v4.0.20.\*), not by the build number.

</details>
