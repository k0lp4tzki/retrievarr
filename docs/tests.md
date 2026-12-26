# Tests

[← Startseite](../README.md)

Stand des letzten vollständigen Laufs: **451 von 453 Tests bestanden, 0 fehlgeschlagen.** 2 lassen sich unter Windows nicht ausführen, weil es dort keine Unix-Rechte und Signale gibt. Zusammen enthalten sie 16.195 einzelne Prüfungen und brauchen 153 Sekunden.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/bilder/tests-dunkel.svg">
  <img alt="Anmeldung und Zugang: 57, Angriffe von außen: 40, API-Keys: 18, Bibliothek und Plan: 73, Suchen auslösen: 114, Störungen: 47, Seite: 62, Start und Quellcode: 42" src="../docs/bilder/tests-hell.svg" width="100%">
</picture>

Selbst nachprüfen kannst du das so:

```
bun install
bun run check
```

## Womit getestet wird

- **Echte Prozesse.** Viele Tests starten das ganze Programm mit Webserver, Worker und Datenbank.
- **Nachgebaute Apps.** Ein kleines Radarr und Sonarr antwortet wie das Original, auf Wunsch auch falsch, endlos oder gar nicht. Die Regeln dafür stammen aus dem [öffentlichen Quellcode](pruefberichte/recherche.md) der beiden.
- **Nachgebauter Browser.** Er bedient die Seite wie ein Mensch, zeigt aber nicht, ob sie gut aussieht. Das hat die KI zusätzlich in einem echten Browser angesehen.

## Alle Bereiche

### Anmeldung und Zugang

Wer darf was, und lässt sich das umgehen?

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `routes` | **Was ohne Anmeldung erreichbar ist.** Ruft jede Adresse ohne Sitzung auf. Alles außer den wenigen öffentlichen muss mit 401 antworten. Deckt die Huntarr-Befunde 1 bis 4, 7, 13 und 15 ab. | 12 | 496 | 847 ms | ✅ |
| `login` | **Erstes Konto und Passwörter.** Einrichtung nur einmal und nur mit Code aus dem Log, Passwörter als Argon2id. | 8 | 49 | 14,8 s | ✅ |
| `guessing` | **Passwörter ausprobieren.** Fünf Versuche je Adresse, auch bei gefälschten Headern und vielen Anfragen zugleich. | 9 | 36 | 30,8 s | ✅ |
| `lockout` | **Niemand sperrt den Besitzer aus.** Die Sperre gegen Rateversuche darf nicht selbst zur Waffe werden. | 8 | 106 | 67,3 s | ✅ |
| `sessions` | **Sitzungen.** Wie lange eine Anmeldung gilt, wie sie endet und was davon auf der Festplatte bleibt. | 12 | 84 | 38,0 s | ✅ |
| `races` | **Gleichzeitige Anfragen.** Was sich ändert, während ein Passwort geprüft wird oder eine App noch antwortet, muss zählen. | 8 | 18 | 17,1 s | ✅ |

<details>
<summary>Alle 57 Tests dieses Bereichs, im Wortlaut</summary>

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

### Angriffe von außen

Fremde Webseiten, fremde Server, fremde Daten.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `websites` | **Angriffe durch fremde Webseiten.** Fälschen von Anfragen, fremde Domains auf den eigenen Server zeigen lassen, Hochladen von Dateien. | 12 | 729 | 478 ms | ✅ |
| `arr` | **Zugriff auf Radarr und Sonarr.** Hängende, endlose und falsche Antworten, gesperrte Adressen, Zertifikate, nur erlaubte Aufrufe. | 16 | 12.196 | 12,7 s | ✅ |
| `robust` | **Böswillige oder riesige Daten.** Nichts, was einmal angenommen wurde, darf das Programm später unbrauchbar machen. | 12 | 116 | 21,1 s | ✅ |

<details>
<summary>Alle 40 Tests dieses Bereichs, im Wortlaut</summary>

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
- ✅ what an app sends too much of does not stay in memory
- *a Sonarr that keeps the lists of four series open*
  - ✅ does not fill the memory with what nobody needs
  - ✅ is stopped by one limit for all of them
- ✅ a movie list of one answer has room for the largest collections
- *the largest library that is accepted*
  - ✅ gets a plan in an acceptable time, even if everything is in one season
  - ✅ may have titles that take very long to compare as in a dictionary
- ✅ the plan is another one as soon as one more episode joins a season, even with the same number of searches
- ✅ no title grows while it is made ready for sorting
- ✅ open items are in the order of a dictionary, and seasons stay together

</details>

### API-Keys

Keys gehen hinein, aber nie wieder heraus.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `secrets` | **API-Keys gehen hinein, nie heraus.** Sucht Test-Keys in jeder Antwort, jedem Log und jeder Datei, auch verschleiert. Prüft die Verschlüsselung und das Löschen. | 18 | 215 | 12,4 s | ✅ |

<details>
<summary>Alle 18 Tests dieses Bereichs, im Wortlaut</summary>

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
  - ✅ without the key file, a copied database is worthless, and the program says so
- *a failed connection*
  - ✅ always gives the same answer, so it cannot be used to look around in the network
  - ✅ can only happen ten times in ten minutes, even if other attempts work

</details>

### Bibliothek und Plan

Was wird gesucht, und in welcher Reihenfolge?

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `library` | **Einordnung der Bibliothek.** Entscheidet Retrievarr wie Radarr und Sonarr, was fehlt oder gegen das Profil verstößt? | 28 | 100 | 545 ms | ✅ |
| `plan` | **Reihenfolge, Wartezeiten, Limits.** Anteile der Gründe, Staffelsuchen, wachsende Wartezeiten und Obergrenzen. | 38 | 243 | 1,0 s | ✅ |
| `condition` | **Zustand der App vor einer Suche.** Warteschlange, freier Platz und Meldungen der App, auch mit unsinnigen Werten. | 7 | 28 | 2,8 s | ✅ |

<details>
<summary>Alle 73 Tests dieses Bereichs, im Wortlaut</summary>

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
  - ✅ a reason without anything to search saves up no turns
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

### Suchen auslösen

Nur was vereinbart ist, nur so oft wie erlaubt, nie nach dem Notstopp.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `searcher` | **Suchen auslösen.** Probelauf, Limits, Notstopp, verschwundene Dateien und die letzte Prüfung vor dem Senden. | 104 | 363 | 73,5 s | ✅ |
| `switches` | **Ein- und Ausschalten.** Der ganze Weg vom Klick bis zur nachgebauten App. | 8 | 58 | 39,0 s | ✅ |
| `half-year` | **Zufallssimulation über Monate.** Wochen voller zufälliger Abstürze, falscher Uhren und Ausfälle im Zeitraffer. Kein Limit darf je verletzt werden. | 2 | 8 | 57,4 s | ✅ |

<details>
<summary>Alle 114 Tests dieses Bereichs, im Wortlaut</summary>

**searcher**

- *the only thing an app is asked to do*
  - ✅ is a search for one movie, one episode or one season
  - ✅ is never sent to the wrong app, for a wrong number or without permission
  - ✅ needs an app that still wants to talk: nothing is noted or sent once a request was ended
- *the dry run*
  - ✅ never sends anything, however long it lasts
  - ✅ already remembers what was being loaded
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

### Störungen

Abstürze, volle Festplatte, verstellte Uhr.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `trouble` | **Störungen beim Suchen.** Verlorene Antworten, Neustarts an jeder Stelle, falsche Uhren und volle Datenträger. | 37 | 380 | 90,4 s | ✅ |
| `unwritable` | **Wenn nichts mehr geht.** Der Notstopp muss auch durchkommen, wenn sich nichts speichern lässt. | 10 | 67 | 22,2 s | ✅ |

<details>
<summary>Alle 47 Tests dieses Bereichs, im Wortlaut</summary>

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

### Seite

Bedient in einem winzigen nachgebauten Browser.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `page` | **Alles, was die Seite zeigt.** Listen, Fenster, Formulare, Fokus und An- und Abmelden. | 18 | 72 | 27,5 s | ✅ |
| `controls` | **Schalter und Notstopp.** Alles, was entscheidet, ob eine App sucht. | 6 | 30 | 11,9 s | ✅ |
| `states` | **Jeder Zustand in Worten.** Jeder Zustand einer Suche und jede Fehlermeldung, auf Deutsch und Englisch. | 27 | 353 | 12,4 s | ✅ |
| `flow` | **Der Weg eines Nutzers.** Durch das ganze Programm, vom Browser bis zum nachgebauten Radarr. | 11 | 195 | 7,1 s | ✅ |

<details>
<summary>Alle 62 Tests dieses Bereichs, im Wortlaut</summary>

**page**

- *the program*
  - ✅ shows the first connection and its result without another click
  - ✅ claims no result before there is one, and shows it as soon as it is there
  - ✅ says why there is no result if the first check has failed
  - ✅ a running check moves neither the focus nor anything else, unless something is new
  - ✅ a late answer changes nothing on the page that was opened in the meantime
  - ✅ the next part of a list always fits behind the ones before
  - ✅ nothing looks saved that is not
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

- ✅ each state is one sentence that says what goes on, or why nothing does
- ✅ the card also says what is left out, what counts and what it has brought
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
- ✅ what went wrong stays beside its button, although the page looks again by itself
- ✅ what went wrong stays in the right card, even if two apps have the same name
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

**flow**

- ✅ the overview adds up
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

### Start und Quellcode

Regeln, die schon vor dem ersten Klick gelten.

| Datei | Zweck | Tests | Prüfungen | Dauer | Ergebnis |
|---|---|--:|--:|--:|---|
| `start` | **Der Start.** Rechte der Dateien, Ablehnung von Root, unbekannte Einstellungen, sauberes Ende. Startet auch das echte Programm. | 28 | 210 | 9,7 s | ✅ 2 übersprungen |
| `source` | **Regeln für den Quellcode.** Keine Abhängigkeiten, keine Geheimnisse im Code, keine fremden Server, nur erlaubte Befehle. | 14 | 42 | 127 ms | ✅ |

<details>
<summary>Alle 42 Tests dieses Bereichs, im Wortlaut</summary>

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

## Langzeitsimulation

Ein nachgebautes Radarr oder Sonarr erlebt 90 Tage im Zeitraffer, mit zufälligen Abstürzen, verstellten Uhren, vollen Festplatten, Notstopps und Ausfällen. Geprüft wird aus Sicht der App: Nie mehr Suchen als erlaubt, nie etwas doppelt, nichts nach dem Notstopp. Jeder Startwert ergibt einen anderen Verlauf.

| Startwerte | Radarr | Sonarr | Ergebnis |
|---|---|---|---|
| 200 bis 212 | 13 von 13 bestanden | 13 von 13 bestanden | früherer Stand, ohne Befund |
| 300 bis 312 | 12 bestanden, 1 fehlgeschlagen | 12 bestanden, 1 fehlgeschlagen | zwei Befunde, siehe unten |
| 400 bis 413 | 14 von 14 bestanden | 14 von 14 bestanden | nach der Korrektur |
| 300, 301, 310, 311 | 2 von 2 bestanden | 2 bestanden, 1 fehlgeschlagen | Wiederholung vor Runde 10, siehe unten |
| 500 bis 506 | 7 von 7 bestanden | 6 von 6 bestanden | vor Runde 10, bei Sonarr bis 505 |
| 600 bis 605 | 6 von 6 bestanden | 6 von 6 bestanden | letzter Stand |

Die beiden Fehlschläge der zweiten Zeile:

- **Radarr, Startwert 300: ein echter Fehler.** Lief die Uhr des Computers jahrelang vor und wurde dann richtig gestellt, vergaß das Programm frühere Suchversuche. Behoben.
- **Sonarr, Startwert 310: die Simulation war zu streng.** Sie beanstandete eine Staffelsuche, weil eine nicht überwachte Folge dieser Staffel gerade geladen wurde. Sonarr sucht solche Folgen gar nicht. Das Programm war richtig, korrigiert wurde die Simulation.

Bei der Wiederholung brach Startwert 310 zuerst nach 60 Sekunden ab. Das war das Zeitlimit des Tests, weil vier Simulationen gleichzeitig liefen. Mit höherem Limit und allein gestartet bestand er. In der normalen Testsammlung läuft je App eine kürzere Simulation über 30 Tage mit.

## Prüfungen von Hand

| Was | Ergebnis |
|---|---|
| **Entscheidungsregeln.** Entscheidet Retrievarr wie Radarr und Sonarr, wann eine Datei ersetzt werden darf? | 1470 durchgespielte Fälle (Version 0.1), verglichen mit den Regeln aus deren Quellcode. 102 wichen zuerst ab und wurden in Runde 2 korrigiert, seitdem stimmen alle überein. Zieht die App PROPER und REPACK vor, das ist ihre Voreinstellung, nimmt sie bei 85 davon nur eine solche Ausgabe an. Darauf weist die Seite hin |
| **Echte Bibliothek, nur lesend.** Liest das Programm echte Antworten von Radarr und Sonarr richtig? | Ja. Gesucht oder geändert wurde dort nichts |
| **Echte Windows-Konsole.** Läuft das Programm weiter, während jemand Text im Fenster markiert? | 1500 von 1500 Anfragen beantwortet, vor der Korrektur 992 |
| **Aussehen der Seite.** Stimmt die Darstellung in einem echten Browser, auch schmal und dunkel? | Von der KI angesehen, dabei gefundene Fehler wurden behoben |
| **Kleiner Rechner.** Bestehen die Tests auch auf zwei ausgelasteten Prozessoren, wie GitHub sie privaten Repositorys gibt? | Zuerst nicht. Drei Tests scheiterten: Zwei hatten zu knappe Zeitgrenzen, einer wartete einen laufenden Schritt nicht ab. Außerdem übersah die Fehlerprobe zwei eingebaute Fehler, weil zwei Tests zu früh nachsahen. Das Programm arbeitete jedes Mal richtig, korrigiert wurden die Tests. Danach bestanden zwei vollständige Läufe. Nachgestellt wurde das unter Windows, nicht auf GitHub |
| **Echte API-Keys.** Stehen sie irgendwo in den Projektdateien? | Kein Treffer |

## Der Weg dorthin

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/bilder/testwachstum-dunkel.svg">
  <img alt="Von 127 auf 453 Tests." src="../docs/bilder/testwachstum-hell.svg" width="100%">
</picture>

Während der Entwicklung liefen die Tests ständig. Aufgezeichnet sind 232 Läufe mit zusammen 19.078 ausgeführten Tests, davon 68 mit mindestens einem Fehlschlag. Die Läufe der Agents kommen noch dazu.

Rot ist auch der Lauf um 15:05 Uhr. Fünf Tests scheiterten, vier davon standen im selben Moment über eine Minute still. Die KI hatte nebenbei zwei Suchläufe über Zehntausende Dateien gestartet und den Rechner damit ausgebremst. Der Lauf wurde ohne diese Last wiederholt und bestand vollständig. Die roten Läufe um 17:43 und 17:57 Uhr stammen von der Probe auf kleinen, ausgelasteten Rechnern, siehe „Prüfungen von Hand“.

<details>
<summary>Alle 48 vollständigen Läufe</summary>

| Zeit | Tests | Dateien | Fehlgeschlagen | Prüfungen | Dauer |
|---|--:|--:|--:|--:|--:|
| 25.12. 22:17 | 127 | 12 | 2 | nicht notiert | 13 s |
| 25.12. 22:28 | 127 | 12 | 1 | nicht notiert | 14 s |
| 25.12. 22:31 | 130 | 12 | 3 | nicht notiert | 13 s |
| 25.12. 22:31 | 127 | 12 | 0 | nicht notiert | 14 s |
| 25.12. 22:32 | 127 | 12 | 0 | nicht notiert | 14 s |
| 25.12. 22:33 | 127 | 12 | 0 | nicht notiert | 13 s |
| 25.12. 22:38 | 132 | 13 | 0 | nicht notiert | 18 s |
| 25.12. 22:55 | 140 | 13 | 0 | 1.645 | 14 s |
| 25.12. 23:12 | 150 | 14 | 4 | 13.762 | 29 s |
| 25.12. 23:13 | 151 | 14 | 0 | 13.821 | 28 s |
| 25.12. 23:23 | 151 | 14 | 0 | 13.840 | 27 s |
| 25.12. 23:25 | 151 | 15 | 0 | 13.840 | 22 s |
| 26.12. 00:12 | 188 | 16 | 1 | 14.040 | 34 s |
| 26.12. 00:14 | 188 | 16 | 0 | nicht notiert | 26 s |
| 26.12. 00:14 | 188 | 16 | 0 | nicht notiert | 27 s |
| 26.12. 00:14 | 188 | 16 | 0 | nicht notiert | 27 s |
| 26.12. 00:36 | 205 | 16 | 0 | 14.139 | 28 s |
| 26.12. 00:42 | 205 | 16 | 0 | 14.139 | 28 s |
| 26.12. 01:40 | 219 | 16 | 1 | 14.338 | 30 s |
| 26.12. 01:51 | 220 | 16 | 0 | 14.342 | 29 s |
| 26.12. 02:22 | 222 | 16 | 1 | 14.378 | 34 s |
| 26.12. 02:36 | 222 | 16 | 0 | 14.382 | 32 s |
| 26.12. 10:15 | 234 | 16 | 6 | 14.597 | 37 s |
| 26.12. 11:38 | 384 | 23 | 0 | 15.901 | 58 s |
| 26.12. 12:39 | 387 | 23 | 10 | 15.859 | 81 s |
| 26.12. 12:44 | 410 | 24 | 4 | 15.996 | 86 s |
| 26.12. 12:54 | 410 | 24 | 1 | 16.008 | 73 s |
| 26.12. 13:42 | 428 | 24 | 0 | 16.101 | 102 s |
| 26.12. 13:47 | 429 | 24 | 0 | 16.104 | 101 s |
| 26.12. 14:18 | 439 | 24 | 0 | 16.144 | 88 s |
| 26.12. 14:37 | 446 | 24 | 0 | 16.168 | 104 s |
| 26.12. 14:57 | 446 | 24 | 0 | 16.170 | 110 s |
| 26.12. 15:05 | 446 | 24 | 5 | 16.150 | 184 s |
| 26.12. 15:11 | 446 | 24 | 0 | 16.170 | 64 s |
| 26.12. 15:42 | 451 | 24 | 0 | 16.183 | 62 s |
| 26.12. 15:58 | 451 | 24 | 0 | 16.183 | 67 s |
| 26.12. 16:28 | 452 | 24 | 0 | 16.186 | 62 s |
| 26.12. 16:35 | 452 | 24 | 0 | 16.186 | 63 s |
| 26.12. 17:43 | 452 | 24 | 2 | 16.184 | 305 s |
| 26.12. 17:49 | 452 | 24 | 0 | 16.187 | 244 s |
| 26.12. 17:49 | 452 | 24 | 0 | 16.187 | 273 s |
| 26.12. 17:52 | 452 | 24 | 0 | 16.187 | 140 s |
| 26.12. 17:57 | 452 | 24 | 1 | 16.188 | 134 s |
| 26.12. 18:04 | 452 | 24 | 0 | 16.189 | 251 s |
| 26.12. 18:05 | 452 | 24 | 0 | 16.189 | 271 s |
| 26.12. 18:08 | 452 | 24 | 0 | 16.189 | 122 s |
| 26.12. 18:14 | 452 | 24 | 0 | 16.190 | 133 s |
| 26.12. 19:41 | 453 | 24 | 0 | 16.195 | 153 s |

</details>
