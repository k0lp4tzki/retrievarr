# Tests

[← Start page](../README.md)

State of the last complete run: **536 of 539 tests passed, 0 failed.** 3 cannot run on Windows, because Unix permissions, signals and named pipes do not exist there. On Linux, they passed [on GitHub](ci.md#the-second-upload). Together, the tests contain 38,306 single checks and take 75 seconds.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/images/tests-dark.svg">
  <img alt="Login and access: 57, Attacks from outside: 42, API keys: 20, Library and plan: 80, Triggering searches: 120, Containers: 40, Trouble: 49, Page: 89, Start and source code: 42" src="../docs/images/tests-light.svg" width="100%">
</picture>

This is how you can check it yourself:

```
bun install
bun run check
```

## What the tests work with

- **Real processes.** Many tests start the whole program with web server, worker and database.
- **Stand-in apps.** A small Radarr and Sonarr answers like the original and, on request, also wrongly, endlessly or not at all. The rules for it come from the [public source code](reports/research.md) of the two.
- **Stand-in browser.** It uses the page like a human, but does not show whether it looks good. For that, the AI also looked at the page in a real browser.

## All areas

### Login and access

Who may do what, and is there a way around it?

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `routes` | **What can be reached without a login.** Calls every address without a session. Everything but the few public ones has to answer with 401. Covers the Huntarr findings 1 to 4, 7, 13 and 15. | 12 | 500 | 403 ms | ✅ |
| `login` | **First account and passwords.** Setup only once and only with the code from the log, passwords as Argon2id. | 8 | 49 | 12.5 s | ✅ |
| `guessing` | **Guessing passwords.** Five attempts per address, even with forged headers and many requests at once. | 9 | 36 | 16.9 s | ✅ |
| `lockout` | **Nobody locks the owner out.** The protection against guessing must not become a weapon itself. | 8 | 106 | 44.0 s | ✅ |
| `sessions` | **Sessions.** How long a login lasts, how it ends, and what remains of it on the disk. | 12 | 84 | 34.1 s | ✅ |
| `races` | **Requests at the same moment.** Whatever changes while a password is being checked or an app is still answering has to count. | 8 | 18 | 12.3 s | ✅ |

<details>
<summary>All 57 tests of this area, word for word</summary>

**routes**

- *without a login*
  - ✅ only the agreed addresses are marked as open
  - ✅ every other address answers 401 and gives nothing away
  - ✅ and before there is an account, no command works either
  - ✅ the cookie alone only opens the files of the page, which are the same for everyone
  - ✅ the start page shows the login instead of the program
  - ✅ half a login is no login
  - ✅ forged headers do not open anything
  - ✅ other methods do not slip through
- ✅ malformed requests are refused without an error in the log
- *addresses that look similar*
  - ✅ lead to 401 without a login
  - ✅ cannot fetch files from the server
- *what Huntarr had and Retrievarr does not*
  - ✅ no Plex, no recovery, no uploads, no second way in: not even with a login

**login**

- *setup*
  - ✅ needs the code from the log, works once and cannot be repeated
  - ✅ two requests at the same moment create one account only
  - ✅ a client cannot claim that setup is still running
  - ✅ a restart makes the old code invalid, and none is printed once the account exists
- *passwords*
  - ✅ are stored as Argon2id with 64 MiB and three passes
  - ✅ never appear in the log
  - ✅ the answer does not reveal whether name or password was wrong
- ✅ setup codes are really random

**guessing**

- *guessing*
  - ✅ stops after five attempts per address, even with the right password and forged headers
  - ✅ a flood at the same moment gets no extra attempts
  - ✅ gets no extra attempts by breaking off before the answer
  - ✅ of the old password in a hijacked session stops after five attempts
  - ✅ cannot fill the memory with made-up addresses
  - ✅ counts a whole IPv6 household as one sender
- *X-Forwarded-For*
  - ✅ is ignored unless the sender is an entered proxy
  - ✅ counts from the right, so that the client cannot choose its own address
  - ✅ from a proxy separates the visitors, but still grants no access

**lockout**

- *a limit*
  - ✅ for all strangers together does not lock out who signed in from there before
  - ✅ for setup codes never holds up the right one
- *counts only what was checked &gt; a limit*
  - ✅ so thousands of refused attempts from elsewhere do not wipe out a lock
  - ✅ so waiting as told is enough, however often someone tried in between
  - ✅ so a crowd at the door does not use up the attempts of the owner
- *a limit*
  - ✅ lasts minutes, even if the clock was wrong and is set right
  - ✅ does not hold up the login after a reset, however often the old password was tried
  - ✅ knows an address by a login or the setup only, and not forever

**sessions**

- *sessions*
  - ✅ the cookie is closed to scripts and other websites
  - ✅ with HTTPS the cookie is limited to HTTPS and this host
  - ✅ neither half of the login is stored readably
  - ✅ planted cookies from another program do not lock the user out
  - ✅ logout and logout everywhere end sessions on the server
  - ✅ changing the password needs the old one and ends all other sessions, a stolen copy of this one included
  - ✅ end after a day without use, and after a week in any case
- ✅ a flood of one kind of event does not push out the others
- ✅ events also go to the log, which nobody can fill or empty through the page
- *forgotten password*
  - ✅ can only be reset on the server itself, and that ends every session
  - ✅ a code that got lost can be replaced
  - ✅ a reset in the wrong folder says so instead of claiming success

**races**

- ✅ a request that is still arriving does not outlive "sign out everywhere"
- *while a password is still being checked*
  - ✅ a login does not outlive the old password
  - ✅ a login or a password change does not outlive a reset on the server
  - ✅ two password changes at once cannot both succeed
  - ✅ an outdated setup code creates no account
- *while an app has not answered yet*
  - ✅ a deleted connection does not come back
  - ✅ a slow change does not overwrite a newer one
  - ✅ many at once cannot exceed the limit, and none is stored twice

</details>

### Attacks from outside

Foreign websites, foreign servers, foreign data.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `websites` | **Attacks by foreign websites.** Forged requests, foreign domains that point to the own server, uploads of files. | 12 | 729 | 607 ms | ✅ |
| `arr` | **Access to Radarr and Sonarr.** Hanging, endless and wrong answers, blocked addresses, certificates, only allowed calls. | 16 | 12,196 | 12.1 s | ✅ |
| `robust` | **Malicious or huge data.** Nothing that was accepted once may make the program unusable later. | 14 | 119 | 20.5 s | ✅ |

<details>
<summary>All 42 tests of this area, word for word</summary>

**websites**

- *a foreign website*
  - ✅ cannot change anything, even with a stolen login
  - ✅ is never allowed to read an answer
  - ✅ cannot point its own domain at this server
  - ✅ whoever just typed the name of the server learns what to do, but not which address is set
  - ✅ accepted names are IP addresses and localhost, or only the configured address
  - ✅ without a login the health check answers one word
- *uploads and forms*
  - ✅ are refused by every address
  - ✅ every POST has a list of allowed fields and refuses others
  - ✅ large requests are cut off
- *the page itself*
  - ✅ every answer carries the protective headers
  - ✅ allows no inline scripts, no foreign sources and no framing
  - ✅ contains no inline code and no foreign addresses

**arr**

- *Radarr and Sonarr*
  - ✅ are only read by a check, and only at the agreed addresses
  - ✅ get the key only with a valid certificate, whatever a variable of the system says
- ✅ a certificate of one's own counts only if someone names its file
- *a badly behaving app*
  - ✅ that never answers or never finishes is given up in time
  - ✅ that sends without end is cut off
  - ✅ that sends a tiny file which unpacks to 50 MB is not unpacked
  - ✅ that sends something else is refused, without its text reaching anyone
  - ✅ gets the same reading as from the standard parser, wherever its answer is cut
  - ✅ does not hold up the page or the other app
- *a check*
  - ✅ ends at once when the connection is deleted
  - ✅ asks for nothing more after the first failure
  - ✅ of an app that answers just quickly enough every time does not go on forever
- ✅ absurd values from an app break no page
- *addresses*
  - ✅ of cloud credential services and special ranges are never contacted
  - ✅ cannot be disguised by another notation or by a name
  - ✅ are only accepted in a simple form

**robust**

- ✅ every name and address that the input accepts also fits into the answers
- ✅ an answer that does not fit is a mistake in here: the log names the field, never the value
- ✅ a library that cannot be evaluated hides neither the others nor itself
- ✅ a date at the very end of all dates takes nothing away, neither from this app nor from the others
- ✅ what an app sends too much of does not stay in memory
- *a Sonarr that keeps the lists of four series open*
  - ✅ does not fill the memory with what nobody needs
  - ✅ is stopped by one limit for all of them
- ✅ a movie list of one answer has room for the largest collections
- *the largest library that is accepted*
  - ✅ gets a plan in an acceptable time, even if everything is in one season
  - ✅ does not hold up the worker with new episodes that change the plan again and again
  - ✅ may have titles that take very long to compare as in a dictionary
- ✅ the plan is another one as soon as one more episode joins a season, even with the same number of searches
- ✅ no title grows while it is made ready for sorting
- ✅ open items are in the order of a dictionary, and seasons stay together

</details>

### API keys

Keys go in, but never come out again.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `secrets` | **API keys go in, never out.** Looks for test keys in every answer, every log and every file, even disguised. Checks encryption and deletion. | 20 | 217 | 11.6 s | ✅ 1 skipped |

<details>
<summary>All 20 tests of this area, word for word</summary>

**secrets**

- *API keys*
  - ✅ do not appear in any answer, header, log line or file, whatever is called
  - ✅ are refused in every other field, because names and addresses are stored as they are
  - ✅ that are stored and look unusual are recognised as a whole
  - ✅ neither do paths and file names from the library
  - ✅ never reach the files of the web process, not even encrypted
- ✅ a deleted connection and a replaced key are gone from the files at once
- ✅ a key can be deleted while another program is reading the file
- *a stolen login*
  - ✅ cannot redirect a stored key to another server
  - ✅ cannot find out a stored key bit by bit
  - ✅ can rename without the key, and the connection keeps working
  - ✅ an app that answers with a redirect does not get the key forwarded
  - ✅ changing the address in the database does not help either
- *the encryption*
  - ✅ opens only with the same secret, the same owner and unchanged content
  - ✅ gives a different result every time
  - ✅ refuses a weak secret, and a folder in place of the file
  - ✅ judges and reads the file it has opened, even if someone exchanges it meanwhile
  - ⏭️ does not wait at a pipe in place of the file
  - ✅ without the key file, a copied database is worthless, and the program says so
- *a failed connection*
  - ✅ always gives the same answer, so it cannot be used to look around in the network
  - ✅ can only happen ten times in ten minutes, even if other attempts work

</details>

### Library and plan

What is searched, and in which order?

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `library` | **Judging the library.** Does Retrievarr decide like Radarr and Sonarr what is missing or violates the profile? | 28 | 100 | 280 ms | ✅ |
| `plan` | **Order, waiting times, limits.** Shares of the reasons, season searches, growing waiting times and upper limits. | 45 | 21,692 | 1.8 s | ✅ |
| `condition` | **State of the app before a search.** Queue, free space and messages of the app, even with absurd values. | 7 | 28 | 2.4 s | ✅ |

<details>
<summary>All 80 tests of this area, word for word</summary>

**library**

- *sorting by the rules of the profile*
  - ✅ each case gets the right reason
  - ✅ without upgrades in the profile, only missing items count
  - ✅ a quality above the cutoff that the profile does not allow is never searched, because nothing can replace it
  - ✅ what the app would never replace is not called finished
  - ✅ nothing is searched that the app would turn down anyway
- *Radarr*
  - ✅ only monitored movies count, with name, cutoff group and score
  - ✅ large libraries are read completely
  - ✅ a file that vanishes while reading does not stop the check
  - ✅ a movie of which Radarr does not know yet whether it has a file waits for the next check
  - ✅ something is only missing once it has been released, whatever minimum availability is set
  - ✅ allowed qualities are read from single entries and from groups
  - ✅ a single quality as cutoff also gets its name
- ✅ counting begins anew with every change of a profile that can make another release fit, but not with its name
- ✅ every score that fits into the apps is accepted, because some use the largest one as "never enough"
- *Sonarr*
  - ✅ only monitored episodes of monitored series count, and only once they have aired
  - ✅ a season with an episode that is not monitored is marked, because Sonarr turns down every pack of it
  - ✅ specials and anime are marked, because Sonarr asks for each of their episodes anyway
- *the app behind an address*
  - ✅ has to be the chosen one
  - ✅ must not be too old, because old versions leave out files without saying so
- *stored language and audio track*
  - ✅ a stored language without a track is noticed
  - ✅ both spellings of a code are the same language
  - ✅ additional tracks are fine
  - ✅ nothing is claimed when a track has no language or nothing is known
  - ✅ a track in a regional variant counts for the language itself
  - ✅ rare codes that the apps translate themselves are known
  - ✅ codes are read from the text of the app
  - ✅ a track that the app leaves out for lack of a language is noticed by the number of tracks
  - ✅ names that every JavaScript object knows are no languages

**plan**

- *the order of searches*
  - ✅ a thousand missing titles never push out the upgrades
  - ✅ the share of an empty reason goes to the others
  - ✅ never searched comes first, then what has waited longest
  - ✅ weight 0 switches a reason off
  - ✅ new releases are left to the apps for two weeks
- *seasons*
  - ✅ four or more gaps become one search, fewer stay single
  - ✅ of which nothing is there are searched as a whole from two episodes on, because Sonarr takes a pack only then
  - ✅ different reasons in one season still need one search only
  - ✅ different seasons and series are not mixed
  - ✅ specials and anime stay single, because Sonarr asks for each of their episodes anyway
  - ✅ a file with several episodes counts once
  - ✅ two are enough only if Sonarr would take a pack of the whole season
- *are searched as a whole only if every episode in them may be loaded or replaced &gt; seasons*
  - ✅ and not while one of them is being loaded
  - ✅ and not if one of them has a reason that is switched off
  - ✅ and not over a file if only missing ones are wanted
- *seasons*
  - ✅ every wanted episode is covered exactly once
- *waiting times*
  - ✅ grow from 7 days over 14 and 30 to 90
  - ✅ also count for a search by the app or by hand, from the later one of both
  - ✅ start again with another profile or another problem, but never below 7 days
  - ✅ go on growing if a new file has the same problem again
  - ✅ are as short as after the first search again if someone starts them anew
  - ✅ a wrong clock locks nothing for years, and does not lift anything either
  - ✅ count as well from when something was last seen in the queue
  - ✅ a season is due with the first of its episodes, but waits until none was searched or loaded within a week
  - ✅ what waits is sorted by the day it is due
- *taking turns*
  - ✅ goes on where the last search has stopped
  - ✅ leaves out what cannot be loaded at the moment, and names it
  - ✅ knows the day when the first new release gets its turn
  - ✅ knows that a new episode joins the search for its season, and that this one waits for all of them
  - ✅ knows the right moment for any library: before it, nothing is due
  - ✅ a reason without anything to search saves up no turns
- *the calendar*
  - ✅ counts what was searched on each day
  - ✅ plans no more than the limits allow, and never in the past
  - ✅ a search that is not shown takes its place away all the same
  - ✅ adds what waits on the day when its turn comes
- *limits*
  - ✅ spread the searches over the hour
  - ✅ hold for every hour and every day, wherever these begin
  - ✅ are not lifted by a clock that was set back, and not locked for years either
  - ✅ cannot be set higher than the fixed maximum
  - ✅ the smaller limit decides
- *hints*
  - ✅ a clean library has none
  - ✅ each problem is named with its details
  - ✅ a quality that the profile does not allow is named, unless the target is reached or a better one is due
  - ✅ a PROPER that only another PROPER can replace is named, if the setting is to blame
  - ✅ a file with two episodes is reported once

**condition**

- *the queue*
  - ✅ counts a season in one download once, and its size as well
  - ✅ may be long, but not endless
  - ✅ with absurd values is refused or understood as nothing, never as a number that breaks the sum
- ✅ one answer that is missing is enough to know nothing
- ✅ a drive that says nonsense about its space does not make the other folders unreadable
- ✅ a folder may name many things that the app does not know, but not without end
- ✅ something lies in the innermost folder that contains it

</details>

### Triggering searches

Only what was agreed, only as often as allowed, never after the emergency stop.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `searcher` | **Triggering searches.** Dry run, limits, emergency stop, vanished files and the last check before sending. | 110 | 418 | 60.9 s | ✅ |
| `switches` | **Switching on and off.** The whole way from the click to the stand-in app. | 8 | 58 | 26.9 s | ✅ |
| `half-year` | **Random simulation over months.** Weeks full of random crashes, wrong clocks and failures in fast motion. No limit may ever be broken. | 2 | 8 | 50.6 s | ✅ |

<details>
<summary>All 120 tests of this area, word for word</summary>

**searcher**

- *the only thing an app is asked to do*
  - ✅ is a search for one movie, one episode or one season
  - ✅ is never sent to the wrong app, for a wrong number or without permission
  - ✅ needs an app that still wants to talk: nothing is noted or sent once a request was ended
- *the dry run*
  - ✅ never sends anything, however long it lasts
  - ✅ already remembers what was being loaded
- *the overview*
  - ✅ plans less for today after a search that was turned down, although the calendar does not show it
  - ✅ names the moment when something is due again, also if that is a new release
- *a search*
  - ✅ is followed until it is over, and its result is kept
  - ✅ has started as many downloads as the app says, unless that is nonsense
  - ✅ that no indexer has seen is named as such, and makes nobody wait longer the next time
  - ✅ that fails, vanishes or never ends does not block the ones after it
  - ✅ that brings a new file every time, but never a good one, comes at longer and longer intervals
  - ✅ of a file with two episodes asks for the first one only, and both have to wait
  - ✅ of a season covers all of its open episodes
  - ✅ takes turns with those for other reasons, in the agreed shares and also over a restart
  - ✅ does not end with the first one: everything gets its turn, and nothing gets it twice
- *right before a search, the item is read again*
  - ✅ and one that is no longer monitored is left out
  - ✅ and one that is no longer available is left out
  - ✅ and one that was deleted is left out
  - ✅ and one that has a good file by now is left out
  - ✅ and one that was searched by someone else is left out
  - ✅ and in Sonarr, series and episode both have to be monitored
  - ✅ and it is judged by its file, whatever the movie itself says about the score
- ✅ a whole check that ends while an item is just being read again is not overwritten by that
- *what stands in the queue of the app*
  - ✅ is left alone, and for a week after that
  - ✅ is known again after a restart, even if the app has forgotten it
  - ✅ can be any episode, if Sonarr does not know more than the series
  - ✅ keeps a season from being searched as a whole
- *an app that cannot take a search*
  - ✅ a full queue: waits and says why
  - ✅ a queue full of what still waits for its turn: waits and says why
  - ✅ 19 downloads: goes on
  - ✅ a season of 30 episodes in one download: goes on
  - ✅ a hundred paused downloads of others: goes on
  - ✅ a hundred downloads that nobody imports: goes on
  - ✅ no download client: waits and says why
  - ✅ one client of several that does not answer: goes on
  - ✅ all clients blocked: waits and says why
  - ✅ one client of several blocked: goes on
  - ✅ no indexer to search: waits and says why
  - ✅ no indexer that answers: waits and says why
  - ✅ all indexers down: waits and says why
  - ✅ all indexers down for long: waits and says why
  - ✅ one indexer down: goes on
  - ✅ no search by hand: goes on
  - ✅ other findings: goes on
  - ✅ a search by someone else: waits and says why
  - ✅ a search by someone else that waits for its turn: waits and says why
  - ✅ a search that is over: goes on
  - ✅ another task: goes on
  - ✅ a folder that is gone: waits and says why
  - ✅ a full disk: waits and says why
  - ✅ just enough space: goes on
  - ✅ a queue that will fill the disk: waits and says why
  - ✅ a queue that will fill the disk, with the new name of the field: waits and says why
  - ✅ a folder of which nothing is known: goes on
  - ✅ space of which nothing is known: waits and says why
  - ✅ for one folder is still searched for the others, and says which one is left out
  - ✅ is asked about its folders only if the rest is fine, and never with the limit 0
  - ✅ has to look at its disks once an hour at most, and again after a download was started
  - ✅ takes no more once the downloads started from here fill the queue, also if they are paused
  - ✅ is looked at again at once when a setting was changed
  - ✅ is looked at again soon if a setting was changed while it was just answering
  - ✅ says why if it does not answer, and is tried again later
  - ✅ is not looked at before something is due, and then at once
  - ✅ is not forgotten if it gets its turn while the plan is being made
  - ✅ does not end the program if the data is locked right after there was nothing to do
  - ✅ is looked at again as soon as its library was read again
  - ✅ is looked at again soon if its library was read while it was just answering
  - ✅ or was not read for a day is not searched
  - ✅ because it is just starting is tried again by itself
- *files that vanish*
  - ✅ all at once end the searches until they are back
  - ✅ end them also after a restart, until someone says that this is right
  - ✅ while the next search is just being prepared let nothing out either
  - ✅ may be the news of a check that has only just ended, so the next search waits for a look at it
  - ✅ are noticed right before a search, even if the last check still knew them
  - ✅ one by one are searched, once a whole check has shown that it is only them
  - ✅ are noticed for a season as well, together with what is finished in it
  - ✅ are not forgotten if they vanish just while a check reads them
  - ✅ are accepted only as many as someone has seen
  - ✅ are counted over a whole day, because an app notices a missing disk one title after the other
  - ✅ day by day are nothing special
  - ✅ during the check that someone is asked about do not count as accepted
  - ✅ still count if they are back for a moment, just while a check reads them
  - ✅ are not forgotten by a click that comes too late
  - ✅ count as well if they have only arrived or come back while a loss was open
  - ✅ do not fill the disk while a loss is open, even if the app names other ones with every check
  - ✅ since the last check do not count as accepted, even if a search has already come across them
  - ✅ one by one are simply missing
  - ✅ are noticed in the dry run as well
- *the emergency stop*
  - ✅ lets nothing through any more, not even what was already on its way to the app
  - ✅ counts even if it cannot be written to the disk, and is written as soon as that works
  - ✅ stays if its end cannot be written to the disk, also if the stop itself could not
  - ✅ is asked about once more in the moment of sending
  - ✅ has nothing between it and the request, not even a line in the log
  - ✅ survives a restart and ends only when someone says so
  - ✅ still lets the page see how the last search ended
- *the limits*
  - ✅ survive a restart
  - ✅ hold for two programs with the same data together
  - ✅ are asked about once more in the very step in which a search is noted, like everything else
  - ✅ allow the next search at a time that does not move, although no two clocks agree exactly
  - ✅ count separately for each app
  - ✅ cannot be started anew by deleting a connection and adding it again
- *the waiting times*
  - ✅ can be started anew, and then a week is enough again
  - ✅ started anew do not mean that something is searched at once, even if the app has not noted its search
- *a connection*
  - ✅ that is deleted takes everything with it, also a search that is about to start
  - ✅ that is deleted leaves nothing of a long history in the file, not even between its tables
  - ✅ is deleted even if there is no space to write the file anew
  - ✅ that moves to another address goes back to the dry run, but its limits still count
  - ✅ that only gets another name or key goes on as before
  - ✅ to an app that is connected already is refused, also under another address

**switches**

- ✅ nothing is searched until someone switches it on, with the password
- ✅ whoever has no recycle bin has to say that this is fine
- ✅ what was never read cannot be switched on
- *the emergency stop*
  - ✅ works for all apps with one click, survives a restart and needs the password to end
  - ✅ also works for someone who has used up the attempts for the password
- ✅ behind a new address, nothing is searched until someone switches it on again
- ✅ waiting times can be started anew, and vanished files can be accepted
- ✅ the limits hold, however often someone presses what makes the searches look again

**half-year**

- ✅ 30 days with radarr, number 1
- ✅ 30 days with sonarr, number 1

</details>

### Containers

Two users, one secret, and only one way between them.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `container` | **Page and worker in containers.** Who may start as what, what has to be mounted, what happens when rights change, and different versions side by side. | 27 | 230 | 3.5 s | ✅ |
| `image` | **Image, templates and workflows.** Every way to start the containers has the same protections, and no check on GitHub can be skipped. | 13 | 67 | 57 ms | ✅ |

<details>
<summary>All 40 tests of this area, word for word</summary>

**container**

- *a container*
  - ✅ has the role of its user and of nobody else
  - ✅ has fixed places, and takes only the settings that belong to its role
  - ✅ does not start without its folders, and the page not with the secret
  - ✅ says which of its protections are missing
  - ✅ starts with a new folder, whatever its rights, as long as it is its own
  - ✅ names the command for a folder that Unraid or Docker has created
  - ✅ takes a folder with foreign things in it for the wrong one, and offers no command
  - ✅ does not call a folder new if it cannot look into it
  - ✅ of the worker ends if the page and its emergency stop could no longer get through
  - ✅ never offers to take the folder of the other one
  - ✅ stops at every single file and folder that others can open, and says what that may have meant
  - ✅ does not stumble over a side file that is gone a moment later
  - ✅ ends as soon as a check fails while it is running, and only once
  - ✅ is told apart from one that does not answer
  - ✅ refuses to start with anything but its few words
  - ✅ of the page can reset a forgotten password
  - ✅ can be stopped while it is still starting
  - ✅ does not call its own address the one of the server
- *page and worker as two users*
  - ✅ meet in the folder of the worker, and in no other
  - ✅ the worker opens no socket in a folder of someone else, not even at the start
  - ✅ with different versions, only the emergency stop goes through, both ways round
  - ✅ the form of the emergency stop never changes, because an older page has to be able to press it
- *two workers with one socket*
  - ✅ are impossible: the second one does not start, and the first one keeps its socket
  - ✅ a socket left over from a crash is recognized on every system, and nothing else is taken for one
  - ✅ one that hangs or hangs up counts as well, one that has crashed does not
  - ✅ if it happens all the same, the one that nobody can stop any more ends itself
- ✅ the page of the login names a command that exists, and the one for Docker as well

**image**

- *the image*
  - ✅ is built from fixed parts and in no other way
  - ✅ and all checks use the same Bun, whose version stands in one place only
  - ✅ is only built after its Bun was compared with the signed one
  - ✅ knows the makers of Bun by their key
  - ✅ contains only the program, belongs to root and never runs as root
  - ✅ prepares the two volumes for the worker
  - ✅ loads no packages and no file with settings
  - ✅ has the version of the program everywhere
- *the protections of a container*
  - ✅ are all in compose.yaml
  - ✅ are all in the templates for Unraid
  - ✅ come with one command for the folders, and with the hint which container searches
- ✅ no check can fail without blocking the merge
- ✅ only one job may publish an image, and it waits for the checks and for a person

</details>

### Trouble

Crashes, a full disk, a clock that is wrong.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `trouble` | **Trouble while searching.** Lost answers, restarts at every point, wrong clocks and full disks. | 39 | 403 | 72.3 s | ✅ |
| `unwritable` | **When nothing works any more.** The emergency stop has to get through even if nothing can be saved. | 10 | 69 | 18.1 s | ✅ |

<details>
<summary>All 49 tests of this area, word for word</summary>

**trouble**

- ✅ wherever the program ends, no search is ever sent twice
- ✅ the emergency stop holds, whatever the program is just waiting for
- *whatever an app answers to a search*
  - ✅ 200 instead of 201: done
  - ✅ nothing at all: unknown
  - ✅ a page: unknown
  - ✅ half of it: unknown
  - ✅ a number as a text: unknown
  - ✅ a negative number: unknown
  - ✅ a huge number: unknown
  - ✅ a list: unknown
  - ✅ somewhere else: refused
  - ✅ 400: refused
  - ✅ 401: refused
  - ✅ 403: refused
  - ✅ 404: refused
  - ✅ 409: refused
  - ✅ 415: refused
  - ✅ 503: refused
  - ✅ 500: unknown
  - ✅ 502: unknown
  - ✅ 504: unknown
  - ✅ the order goes out only once, also if a connection that was in use before ends without any answer
  - ✅ one that was turned down waits as long as before
  - ✅ if its answer got lost, the next one waits until the app is done
- *a clock*
  - ✅ that jumps to and fro gives no more searches than the limits allow
  - ✅ that is set back does not end the searches for long, not even with a restart
  - ✅ that is wrong after every start still counts what was searched before
  - ✅ that is far behind after a start still counts what was searched before
  - ✅ that is years ahead for an hour does not make the program forget what it has done
  - ✅ that was wrong for years and is set right again does not keep anything back
  - ✅ that was wrong once and is set back again later changes nothing about waiting times and limits
  - ✅ that is set back twice does not keep anything back
  - ✅ that stands still for a night counts as a night
- *data on disk*
  - ✅ from version 0.1 goes on working, and nothing is searched because of that
  - ✅ that nobody understands any more searches nothing, until someone saves the settings again
- ✅ what an app calls queued cannot fill the disk either
- ✅ what is kept on disk does not grow without end
- ✅ the program goes on if its data cannot be read for a moment
- *a disk that is full*
  - ✅ ends the searches before they are sent, and the app is not to blame

**unwritable**

- *while nothing can be stored*
  - ✅ the emergency stop gets through, and stays
  - ✅ whatever else fails says why, instead of blaming the part that searches
  - ✅ a session that is over does not count, even if it cannot be deleted
  - ✅ neither signing out nor a new password looks as if it had worked, or works by half
  - ✅ whoever is using the page stays signed in, but not for longer than a week
  - ✅ another program that has locked the data holds up one request a minute, not each of them
  - ✅ a forgotten password is not reset by half
- *the way to the part that searches*
  - ✅ is opened again after someone has tidied up the folder for temporary files
  - ✅ is never taken through a folder of someone else, who could read along there
  - ✅ is mentioned in the log when it is gone and when it is back, but not with every request

</details>

### Page

Used in a tiny stand-in browser.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `page` | **Everything the page shows.** Lists, dialogs, forms, focus, signing in and out. | 19 | 87 | 23.6 s | ✅ |
| `controls` | **Switches and emergency stop.** Everything that decides whether an app searches. | 6 | 32 | 9.7 s | ✅ |
| `states` | **Every state of the overview.** What the page says about each state of a search, the countdown and the calendar, and every error message, in German and English. | 47 | 573 | 17.7 s | ✅ |
| `theme` | **Light and dark.** The choice of the colours is kept, applies before the page is drawn, and both know the same ones. | 5 | 17 | 2.1 s | ✅ |
| `flow` | **The way of a user.** Through the whole program, from the browser to the stand-in Radarr. | 12 | 213 | 3.8 s | ✅ |

<details>
<summary>All 89 tests of this area, word for word</summary>

**page**

- *the program*
  - ✅ shows the first connection and its result without another click
  - ✅ claims no result before there is one, and shows it as soon as it is there
  - ✅ says why there is no result if the first check has failed
  - ✅ a running check moves neither the focus nor anything else, unless something is new
  - ✅ a late answer changes nothing on the page that was opened in the meantime
  - ✅ the next part of a list always fits behind the ones before
  - ✅ nothing looks saved that is not
  - ✅ the settings follow at once what someone enters
  - ✅ an old settings page does not undo what was changed elsewhere
  - ✅ while something is being sent, its window stays, and closing it by force means cancel
  - ✅ the entry of the open page loads it again and closes the menu
  - ✅ explains every hint and every kind of open item in words
  - ✅ a new password signs this device in again and all copies of its login out
  - ✅ a late refusal does not sign out a newer login of another tab
  - ✅ ends with the logout, on the server too
- ✅ the login says so if the emergency stop did not get through because the last one had expired
- ✅ the login does not praise the emergency stop if nobody can get to it
- ✅ half a login ends at the login form instead of going back and forth
- ✅ the first page creates the account and signs in

**controls**

- *on the page*
  - ✅ nobody switches the searches on without the password, or without knowing about the recycling bin
  - ✅ the emergency stop works from every page, while its end needs the password
  - ✅ the plan says why something waits, and offers a way to shorten that
  - ✅ the history lists what was searched, on request only what has started a download
  - ✅ nothing goes on after many files have vanished, until someone confirms that
  - ✅ a new address switches the searches off, and nobody can overlook that

**states**

- ✅ each state says what goes on, or why nothing does
- ✅ nothing is said twice in one card
- ✅ the card also says what is left out, and how much of the limits is used up
- *the calendar*
  - ✅ shows two weeks back and two weeks ahead, and names every day
  - ✅ says so if there is nothing in it
  - ✅ looks different if nothing of the plan is going to happen
  - ✅ moves on at midnight, also while the page stays open
  - ✅ begins with the day that it is on the server
  - ✅ begins every day at midnight, also when the clocks change
- ✅ says how far a library is, and never 100 % while something is left
- ✅ the time that is left counts down by itself, and the ring with it
- ✅ a countdown goes by the clock of the server, and the times of day by the one in this device
- ✅ what someone has opened stays open while the page looks again
- ✅ the focus stays on a link, although the number in it has changed
- ✅ an error at the switch is gone once the search is off
- ✅ a page that is still open after an update loads itself again, unless someone would lose something
- ✅ the settings name the pace that the worker really keeps
- ✅ the page names the oldest check, and none as long as an app was never checked
- ✅ the menu shows how much is open, and how many hints there are
- *beside the menu*
  - ✅ everybody sees whether something is searched, and how to end that
  - ✅ a stop that is not on the disk is shown as such
  - ✅ the stop is there even if nobody knows what is going on, and says whether it got through
  - ✅ only Retrievarr itself can say that a stop has got through
  - ✅ a stop that another device has done in the meantime has not failed
  - ✅ whoever is sent to the login by the stop learns there that it did not get through
  - ✅ an error of a proxy is put into words as well
  - ✅ a logout that did not work does not look like one
  - ✅ a slow answer from before does not hide a stop
- ✅ no request waits for ever, or the button for the stop would stay grey as well
- ✅ an app that was never read says so, instead of promising a search
- ✅ the overview looks again by itself, whatever it shows
- ✅ a page that was opened in the middle of an update loads itself again as soon as that is over
- ✅ a page that does not understand the new version loads itself again, whatever went wrong before
- ✅ what went wrong stays beside its button, although the page looks again by itself
- ✅ what went wrong stays in the right card, even if two apps have the same name
- ✅ an update does not throw anyone out of a long list
- ✅ a list that could not be made longer still looks again by itself
- ✅ a list that had to start again says so for a while, and then looks again by itself
- ✅ the note about that is there even if the new start takes long
- ✅ a part of the old list that arrives while the new one is loading changes nothing any more
- ✅ a part of the old list that arrives after the new one changes nothing any more
- ✅ a list that fails late changes nothing on the page that is open by now
- ✅ what went wrong is not lost if its button is gone at that moment, or if someone tries to load the page again
- ✅ the focus stays with the right app, even if two have the same name
- ✅ the same goes for the links between the apps above a list
- ✅ a late part of a list with another filter does not start the new one again
- ✅ every code has its own text in both languages

**theme**

- ✅ without a choice, the page follows the system
- ✅ a choice counts more than the system, and nonsense counts as none
- ✅ the choice is made beside the menu, and stays
- ✅ every page decides about its colours before it is drawn
- ✅ light and dark know the same colours

**flow**

- ✅ the overview adds up
- ✅ the overview counts the hints, and has a calendar for whoever says where the days begin
- ✅ findings can be filtered, searched and paged through without gaps
- ✅ the plan follows the settings
- ✅ all pages of a list have the same mark, until the list itself is another one
- ✅ a hostile title arrives as plain text and does not break anything
- ✅ hints name what blocks upgrades
- *connections*
  - ✅ are not created twice, and unknown ones are reported
  - ✅ disappear completely when deleted, even in the middle of a check
  - ✅ keep the last good result when an app is offline
- ✅ the event list shows who did what, without secrets
- ✅ without the worker, the page still answers and says so

</details>

### Start and source code

Rules that apply before the first click.

| File | Purpose | Tests | Checks | Duration | Result |
|---|---|--:|--:|--:|---|
| `start` | **The start.** Rights of the files, refusal of root, unknown settings, a clean end. Also starts the real program. | 28 | 211 | 9.9 s | ✅ 2 skipped |
| `source` | **Rules for the source code.** No dependencies, no secrets in the code, no foreign servers, only allowed commands. | 14 | 45 | 47 ms | ✅ |

<details>
<summary>All 42 tests of this area, word for word</summary>

**start**

- *the start*
  - ✅ is the only one that writes to the window, because marking text there holds up everyone who does
  - ✅ goes on to take the lines of the others while the window takes none, and leaves some out in the end
  - ✅ says that lines are missing even if there is no further one
  - ✅ is refused for root
  - ✅ judges the rights of files
- *looks after the rights of its files &gt; the start*
  - ✅ and closes every folder, both databases and the secret to others
  - ✅ and does not start if that is impossible
  - ✅ and uses no folder of another user
- *the start*
  - ⏭️ closes a data folder that others can open
  - ✅ stops at an unknown setting, so there is no hidden switch and no silent typo
  - ✅ stops at wrong values instead of guessing
  - ✅ takes complete paths only, because nobody replaces the short form of a home folder in them
  - ✅ stops if the file with own certificates is missing or holds none, because Bun would go on without a word
  - ✅ keeps the secret that opens the keys out of the data folder
  - ✅ puts the secret into the project folder only if someone wants that
  - ✅ is not fooled by links or unusual names when it looks where the secret lies
  - ✅ names an address of the page that can be opened
  - ✅ listens on this computer only, unless told otherwise
  - ✅ gives each process only what it needs, and API keys from variables to none
  - ✅ forgets settings of the system that would show every key to a proxy or on the screen
- ✅ the end waits until a folder can be deleted, instead of leaving secrets behind
- *the log*
  - ✅ hides known secrets and keeps every event on one line
  - ✅ shows a crafted title as what it is, whatever it does to a terminal
  - ✅ always names the event, even if someone calls that a secret
  - ✅ hides a secret that is cut off at the end of a long text
- *both processes together*
  - ✅ start with one command, answer only with a login and never write an API key readably
  - ⏭️ end together and tidy up, whichever way they are told to
  - ✅ of the demo need nothing but the command, and an old demo that was cut off disappears

**source**

- *dependencies*
  - ✅ the running program has none
  - ✅ development tools have fixed versions and nothing runs on install
  - ✅ Bun reads no stray .env file and reports nothing to its makers
  - ✅ the package cannot be published by accident
- *secrets*
  - ✅ are not in the repository
- *foreign text*
  - ✅ is never turned into markup or code
  - ✅ never becomes part of a database command
- *connections to the outside*
  - ✅ exist in three places only
  - ✅ to Radarr and Sonarr can only read, except for one address
  - ✅ name three searches and no other task of the apps
  - ✅ never go without a valid certificate
  - ✅ name no foreign server anywhere in the program
- *separation*
  - ✅ the web process contains no code that can open keys
  - ✅ settings come from the known list only

</details>

## Long-term simulation

A stand-in Radarr or Sonarr goes through 90 days in fast motion, with random crashes, wrong clocks, full disks, emergency stops and failures. It is checked from the point of view of the app: never more searches than allowed, never anything twice, nothing after the emergency stop. Every seed leads to a different course.

| Seeds | Radarr | Sonarr | Result |
|---|---|---|---|
| 200 to 212 | 13 of 13 passed | 13 of 13 passed | earlier state, nothing found |
| 300 to 312 | 12 passed, 1 failed | 12 passed, 1 failed | two findings, see below |
| 400 to 413 | 14 of 14 passed | 14 of 14 passed | after the correction |
| 300, 301, 310, 311 | 2 of 2 passed | 2 passed, 1 failed | repeated before round 10, see below |
| 500 to 506 | 7 of 7 passed | 6 of 6 passed | before round 10, for Sonarr up to 505 |
| 600 to 605 | 6 of 6 passed | 6 of 6 passed | last run at home |
| 208011167368 to 371 | 4 of 4 passed | 4 of 4 passed | first run on GitHub, seeds calculated from the ID of the run |
| 208048517732 to 735 | 4 of 4 passed | 3 passed, 1 failed | run after the third upload, see below |
| 208048517732 to 735 | 4 of 4 passed | 4 of 4 passed | after the correction, at home |
| 7000 to 7007 | 8 of 8 passed | 8 of 8 passed | after the correction, with almost seven times as many changes of the clock |
| 8000 to 8003 | 4 of 4 passed | 4 of 4 passed | version 0.3, at home |
| 9000 to 9003 | 4 of 4 passed | 4 of 4 passed | version 0.4, at home |

The two failures in the second row, and the one after the third upload:

- **Radarr, seed 300: a real error.** If the clock of the computer had been years ahead and was then set right, the program forgot earlier attempts to search. Fixed.
- **Sonarr, seed 310: the simulation was too strict.** It objected to a season search because an episode of that season that is not monitored was being downloaded. Sonarr does not search for such episodes at all. The program was right, the simulation was corrected.
- **Sonarr, seed 208048517732: too strict, and an error next to it.** The clock was set back by 500 days and later forward by two. An episode was then searched after five days instead of seven, which is a [known limit](../SECURITY-CONCEPT.md). The simulation knew this case only without the first change and was corrected. Because a check became less strict, two agents looked for what it might hide now, and found a [real error](reports/round-15.md): after a clock that had been wrong and was right again, another change could make the program forget its limits. Fixed, and the simulation notices it now.

When it was repeated, seed 310 first stopped after 60 seconds. That was the time limit of the test, because four simulations were running at once. With a higher limit and started alone, it passed. The normal test suite includes a shorter simulation over 30 days for each app.

## Checks by hand

| What | Result |
|---|---|
| **Decision rules.** Does Retrievarr decide like Radarr and Sonarr when a file may be replaced? | 1470 cases played through (version 0.1) and compared with the rules from their source code. 102 differed at first and were corrected in round 2, since then all agree. If the app prefers PROPER and REPACK, which is its default, it accepts only such a release in 85 of them. The page points this out |
| **Real library, read only.** Does the program read real answers of Radarr and Sonarr correctly? | Yes. Nothing was searched or changed there |
| **Real Windows console.** Does the program keep running while someone selects text in the window? | 1500 of 1500 requests answered, 992 before the correction |
| **Look of the page.** Is it displayed correctly in a real browser, also narrow and dark? | Looked at by the AI, and the errors found were fixed |
| **Small computer.** Do the tests also pass on two busy processors, as GitHub gives them to private repositories? | Not at first. Three tests failed: two had time limits that were too tight, one did not wait for a step that was still running. The mutation tests also missed two built-in mistakes, because two tests looked too early. The program worked correctly every time, the tests were corrected. After that, two complete runs passed. This was simulated on Windows, not on GitHub |
| **Fast computer.** Do the tests notice every built-in mistake there, too? | Not at first. In the first run on GitHub, one of 399 mistakes went unnoticed: a test measured slow sorting against a fixed limit, and the computer there was fast enough to stay below it. The test now measures on the spot how much the slow way has to compute, and compares with that. It counts the computing time of its own process, because a first version with the clock failed by chance on a busy computer |
| **Slow disk.** Do the tests also pass if every write takes long? | Not at first. After the second upload, the demo needed more than the ten seconds that a test on Windows allowed. Before it writes its first line, it saves 130 times, and at home that alone is almost half of its preparation. That the disk was the reason on GitHub is a conclusion, it could not be measured there. The test now waits up to 40 seconds and says if the program has ended |
| **Busy computer, version 0.3.** Do the tests notice every built-in mistake under full load? | Not at first. One of 463 went unnoticed, because a test looked at the page after a fixed tenth of a second, before the wrong answer had arrived. It now waits until the page has every answer. In the repetition, half of the check stopped because Windows kept a temporary folder locked. The check now waits for that, and the half was repeated from the start |
| **Finished repository, version 0.4.** Do the tests also pass there, and not only in the folder of the development? | Not at first. A new test looked for the version on a page that has another name there, and failed only on GitHub. It now looks at every page, and the whole check runs in the finished repository before an upload |
| **Getting Bun for the checks.** Is an exchanged Bun noticed, now that its version stands in the `Dockerfile` only? | Yes. The step was played through with made-up releases, real signatures and a stand-in for Docker, and 34 of 34 cases ended as they should. Among them were another file, another signature, a checksum written around the signed part, an old version or a preview that is passed off as the new one, and a file that differs from the one in the official image. That one was stopped before it ran. The real files of 1.4.5 and 1.5.0 were compared, too, and in both cases the official image contains exactly the Bun that its makers have signed. The change of the pull request to 1.5.0 passes the tests of the image and their mutation tests at home. Whether the program itself works with 1.5.0 is for the checks on GitHub to show |
| **Real API keys.** Are they anywhere in the project files? | No hit |

## The way there

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/images/test-growth-dark.svg">
  <img alt="From 127 to 539 tests." src="../docs/images/test-growth-light.svg" width="100%">
</picture>

The tests ran all the time during the development. Recorded are 322 runs with 33,240 tests carried out in total, 92 of the runs with at least one failure. Seven of the runs took place on GitHub, their results come from the logs there. The time is the moment in which a result was recorded. The runs of the agents come on top of that.

The run at 15:05 is red as well. Five tests failed, four of which stood still for over a minute at the same moment. The AI had started two searches through tens of thousands of files on the side and slowed the computer down with them. The run was repeated without this load and passed completely. The red runs at 17:43 and 17:57 come from the trial on small, busy computers, see "Checks by hand".

<details>
<summary>All 71 complete runs</summary>

| Time | Tests | Files | Failed | Checks | Duration |
|---|--:|--:|--:|--:|--:|
| Dec 25, 22:17 | 127 | 12 | 2 | not recorded | 13 s |
| Dec 25, 22:28 | 127 | 12 | 1 | not recorded | 14 s |
| Dec 25, 22:31 | 130 | 12 | 3 | not recorded | 13 s |
| Dec 25, 22:31 | 127 | 12 | 0 | not recorded | 14 s |
| Dec 25, 22:32 | 127 | 12 | 0 | not recorded | 14 s |
| Dec 25, 22:33 | 127 | 12 | 0 | not recorded | 13 s |
| Dec 25, 22:38 | 132 | 13 | 0 | not recorded | 18 s |
| Dec 25, 22:55 | 140 | 13 | 0 | 1,645 | 14 s |
| Dec 25, 23:12 | 150 | 14 | 4 | 13,762 | 29 s |
| Dec 25, 23:13 | 151 | 14 | 0 | 13,821 | 28 s |
| Dec 25, 23:23 | 151 | 14 | 0 | 13,840 | 27 s |
| Dec 25, 23:25 | 151 | 15 | 0 | 13,840 | 22 s |
| Dec 26, 00:12 | 188 | 16 | 1 | 14,040 | 34 s |
| Dec 26, 00:14 | 188 | 16 | 0 | not recorded | 26 s |
| Dec 26, 00:14 | 188 | 16 | 0 | not recorded | 27 s |
| Dec 26, 00:14 | 188 | 16 | 0 | not recorded | 27 s |
| Dec 26, 00:36 | 205 | 16 | 0 | 14,139 | 28 s |
| Dec 26, 00:42 | 205 | 16 | 0 | 14,139 | 28 s |
| Dec 26, 01:40 | 219 | 16 | 1 | 14,338 | 30 s |
| Dec 26, 01:51 | 220 | 16 | 0 | 14,342 | 29 s |
| Dec 26, 02:22 | 222 | 16 | 1 | 14,378 | 34 s |
| Dec 26, 02:36 | 222 | 16 | 0 | 14,382 | 32 s |
| Dec 26, 10:15 | 234 | 16 | 6 | 14,597 | 37 s |
| Dec 26, 11:38 | 384 | 23 | 0 | 15,901 | 58 s |
| Dec 26, 12:39 | 387 | 23 | 10 | 15,859 | 81 s |
| Dec 26, 12:44 | 410 | 24 | 4 | 15,996 | 86 s |
| Dec 26, 12:54 | 410 | 24 | 1 | 16,008 | 73 s |
| Dec 26, 13:42 | 428 | 24 | 0 | 16,101 | 102 s |
| Dec 26, 13:47 | 429 | 24 | 0 | 16,104 | 101 s |
| Dec 26, 14:18 | 439 | 24 | 0 | 16,144 | 88 s |
| Dec 26, 14:37 | 446 | 24 | 0 | 16,168 | 104 s |
| Dec 26, 14:57 | 446 | 24 | 0 | 16,170 | 110 s |
| Dec 26, 15:05 | 446 | 24 | 5 | 16,150 | 184 s |
| Dec 26, 15:11 | 446 | 24 | 0 | 16,170 | 64 s |
| Dec 26, 15:42 | 451 | 24 | 0 | 16,183 | 62 s |
| Dec 26, 15:58 | 451 | 24 | 0 | 16,183 | 67 s |
| Dec 26, 16:28 | 452 | 24 | 0 | 16,186 | 62 s |
| Dec 26, 16:35 | 452 | 24 | 0 | 16,186 | 63 s |
| Dec 26, 17:43 | 452 | 24 | 2 | 16,184 | 305 s |
| Dec 26, 17:49 | 452 | 24 | 0 | 16,187 | 244 s |
| Dec 26, 17:49 | 452 | 24 | 0 | 16,187 | 273 s |
| Dec 26, 17:52 | 452 | 24 | 0 | 16,187 | 140 s |
| Dec 26, 17:57 | 452 | 24 | 1 | 16,188 | 134 s |
| Dec 26, 18:04 | 452 | 24 | 0 | 16,189 | 251 s |
| Dec 26, 18:05 | 452 | 24 | 0 | 16,189 | 271 s |
| Dec 26, 18:08 | 452 | 24 | 0 | 16,189 | 122 s |
| Dec 26, 18:14 | 452 | 24 | 0 | 16,190 | 133 s |
| Dec 26, 19:41 | 453 | 24 | 0 | 16,195 | 153 s |
| Dec 26, 21:20 | 453 | 24 | 0 | 16,205 | 41 s, on GitHub (Linux) |
| Dec 26, 21:20 | 453 | 24 | 0 | 16,195 | 108 s, on GitHub (Windows) |
| Dec 26, 21:35 | 453 | 24 | 0 | 16,195 | 122 s |
| Dec 26, 22:03 | 455 | 24 | 0 | 16,197 | 69 s |
| Dec 26, 22:17 | 455 | 24 | 1 | 16,194 | 128 s, on GitHub (Windows) |
| Dec 26, 22:18 | 455 | 24 | 2 | 16,178 | 115 s, on GitHub (Windows) |
| Dec 26, 22:23 | 455 | 24 | 0 | not recorded | 65 s |
| Dec 26, 22:35 | 455 | 24 | 0 | not recorded | 59 s |
| Dec 27, 00:29 | 457 | 24 | 0 | 16,202 | 71 s |
| Dec 27, 09:58 | 488 | 26 | 1 | not recorded | 165 s |
| Dec 27, 10:24 | 493 | 26 | 0 | 16,478 | 144 s |
| Dec 27, 10:37 | 493 | 26 | 0 | 16,478 | 146 s |
| Dec 27, 10:57 | 493 | 26 | 1 | 16,489 | 53 s |
| Dec 27, 11:09 | 494 | 26 | 0 | 16,489 | 136 s |
| Dec 27, 11:16 | 494 | 26 | 1 | 16,489 | 208 s |
| Dec 27, 11:18 | 494 | 26 | 0 | not recorded | 52 s |
| Dec 27, 11:28 | 494 | 26 | 0 | 16,493 | 130 s |
| Dec 28, 10:17 | 512 | 27 | 0 | not recorded | 59,937 s |
| Dec 28, 12:07 | 532 | 27 | 0 | 38,227 | 129 s |
| Dec 28, 14:31 | 534 | 27 | 0 | 38,264 | 72 s |
| Dec 28, 14:56 | 534 | 27 | 0 | not recorded | 71 s |
| Dec 28, 16:06 | 537 | 27 | 0 | 38,273 | 85 s |
| Dec 29, 09:49 | 539 | 27 | 0 | 38,306 | 75 s |

</details>
