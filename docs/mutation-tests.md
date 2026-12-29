# Mutation tests: the test of the tests

[← Start page](../README.md) · [All tests](tests.md)

**568 of 568 built-in mistakes were noticed.**

Three more mistakes can only be built in and checked on Linux. All of them were noticed there, [on GitHub](ci.md#the-second-upload):

- a program that was killed leaves its two processes behind
- a closed terminal leaves temporary files behind
- a pipe in place of the secret holds up the start

A test that always passes proves nothing. That is why `dev/prove-tests.ts` builds in typical mistakes, each into its own copy of the program: a forgotten check, a swapped character, a missing line. Every mistake belongs to a test that has to notice it. If the test stays green, it is too weak and gets improved.

That was necessary several times. Before the first upload, four tests missed their mistake, two of them about deleting from the database without a trace, one about lists that reload. Another one noticed its mistake only sometimes, depending on how busy the computer was. The first run on GitHub then found one more: a test with a fixed time limit was too lenient for the faster computer there. And before the second upload, one mistake got through on a computer under double load, because the mistake itself waited too briefly to show. The program was right every time, only the tests or the mistakes were not exact enough. Both were corrected.

```
bun dev/prove-tests.ts
```

## All built-in mistakes

On the left is the mistake, on the right the test that noticed it, both word for word from the source code.

<details>
<summary><b>What can be reached without a login</b>: 9 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | all commands open to everyone | without a login &gt; only the agreed addresses are marked as open |
| ✅ | every address containing "login" is open | without a login &gt; every other address answers 401 and gives nothing away |
| ✅ | cookie alone is enough | without a login &gt; half a login is no login |
| ✅ | malformed requests fill the log | malformed requests are refused without an error in the log |
| ✅ | commands are open until there is an account | without a login &gt; and before there is an account, no command works either |
| ✅ | event list open to everyone | without a login &gt; only the agreed addresses are marked as open |
| ✅ | forwarded requests count as local | without a login &gt; forged headers do not open anything |
| ✅ | token without cookie is enough | without a login &gt; half a login is no login |
| ✅ | files are served by name | addresses that look similar &gt; cannot fetch files from the server |

</details>

<details>
<summary><b>First account and passwords</b>: 5 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | setup stays open | setup &gt; needs the code from the log, works once and cannot be repeated |
| ✅ | a second setup replaces the account | setup &gt; two requests at the same moment create one account only |
| ✅ | unknown names are answered faster | passwords &gt; the answer does not reveal whether name or password was wrong |
| ✅ | setup code is not checked | setup &gt; needs the code from the log, works once and cannot be repeated |
| ✅ | cheap password hash | passwords &gt; are stored as Argon2id with 64 MiB and three passes |

</details>

<details>
<summary><b>Guessing passwords</b>: 8 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | no limit per address | guessing &gt; stops after five attempts per address, even with the right password and forged headers |
| ✅ | no limit for the old password | guessing &gt; of the old password in a hijacked session stops after five attempts |
| ✅ | X-Forwarded-For is read from the left | X-Forwarded-For &gt; counts from the right, so that the client cannot choose its own address |
| ✅ | attempts count too late | guessing &gt; a flood at the same moment gets no extra attempts |
| ✅ | a guess does not count if the sender breaks off | guessing &gt; gets no extra attempts by breaking off before the answer |
| ✅ | X-Forwarded-For is always believed | X-Forwarded-For &gt; is ignored unless the sender is an entered proxy |
| ✅ | guesses at the old password look like failed logins | guessing &gt; of the old password in a hijacked session stops after five attempts |
| ✅ | refused attempts still cost a password check | guessing &gt; a flood at the same moment gets no extra attempts |

</details>

<details>
<summary><b>Nobody locks the owner out</b>: 15 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a login before a reset still counts | a limit &gt; knows an address by a login or the setup only, and not forever |
| ✅ | a clock set right locks for years | a limit &gt; lasts minutes, even if the clock was wrong and is set right |
| ✅ | a crowd at the door uses up the attempts of the owner | a limit &gt; counts only what was checked &gt; so a crowd at the door does not use up the attempts of the owner |
| ✅ | old attempts hold up the login after a reset | a limit &gt; does not hold up the login after a reset, however often the old password was tried |
| ✅ | strangers can block a password change | a limit &gt; for all strangers together does not lock out who signed in from there before |
| ✅ | a lock for all strangers goes unnoticed | a limit &gt; for all strangers together does not lock out who signed in from there before |
| ✅ | a login of the owner gives strangers new attempts | a limit &gt; for all strangers together does not lock out who signed in from there before |
| ✅ | addresses stay known forever | a limit &gt; knows an address by a login or the setup only, and not forever |
| ✅ | wrong setup codes are limited per address only | a limit &gt; counts only what was checked &gt; so waiting as told is enough, however often someone tried in between |
| ✅ | wrong setup codes block the right one | a limit &gt; for setup codes never holds up the right one |
| ✅ | strangers can hold up the login after a reset | a limit &gt; knows an address by a login or the setup only, and not forever |
| ✅ | refused attempts count as well | a limit &gt; counts only what was checked &gt; so thousands of refused attempts from elsewhere do not wipe out a lock |
| ✅ | no limit for all strangers together | a limit &gt; for all strangers together does not lock out who signed in from there before |
| ✅ | strangers can lock out the owner | a limit &gt; for all strangers together does not lock out who signed in from there before |
| ✅ | the list has an entry about the lock for every attempt | a limit &gt; for all strangers together does not lock out who signed in from there before |

</details>

<details>
<summary><b>Sessions</b>: 13 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | sessions are stored readably | sessions &gt; neither half of the login is stored readably |
| ✅ | a new password leaves other sessions open | sessions &gt; changing the password needs the old one and ends all other sessions, a stolen copy of this one included |
| ✅ | broken-off requests fill the log | events also go to the log, which nobody can fill or empty through the page |
| ✅ | unused sessions stay open | sessions &gt; end after a day without use, and after a week in any case |
| ✅ | events only stand in the list | events also go to the log, which nobody can fill or empty through the page |
| ✅ | a flood pushes out other events | a flood of one kind of event does not push out the others |
| ✅ | planted cookies lock the user out | sessions &gt; planted cookies from another program do not lock the user out |
| ✅ | password change without the old password | sessions &gt; changing the password needs the old one and ends all other sessions, a stolen copy of this one included |
| ✅ | scripts can read the cookie | sessions &gt; the cookie is closed to scripts and other websites |
| ✅ | logout ends nothing on the server | sessions &gt; logout and logout everywhere end sessions on the server |
| ✅ | an old cookie next to the right one signs out | sessions &gt; planted cookies from another program do not lock the user out |
| ✅ | sessions last forever | sessions &gt; end after a day without use, and after a week in any case |
| ✅ | a reset in the wrong folder claims success | forgotten password &gt; a reset in the wrong folder says so instead of claiming success |

</details>

<details>
<summary><b>Requests at the same moment</b>: 7 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a login outlives the old password | while a password is still being checked &gt; a login does not outlive the old password |
| ✅ | an outdated setup code still works | while a password is still being checked &gt; an outdated setup code creates no account |
| ✅ | a slow change overwrites a newer one | while an app has not answered yet &gt; a slow change does not overwrite a newer one |
| ✅ | a slow request outlives the logout | a request that is still arriving does not outlive "sign out everywhere" |
| ✅ | a password change outlives a newer one | while a password is still being checked &gt; two password changes at once cannot both succeed |
| ✅ | more connections than allowed | while an app has not answered yet &gt; many at once cannot exceed the limit, and none is stored twice |
| ✅ | a deleted connection comes back | while an app has not answered yet &gt; a deleted connection does not come back |

</details>

<details>
<summary><b>Attacks by foreign websites</b>: 7 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | foreign websites can send commands | a foreign website &gt; cannot change anything, even with a stolen login |
| ✅ | the answer to a foreign name shows the right one | a foreign website &gt; whoever just typed the name of the server learns what to do, but not which address is set |
| ✅ | inline scripts are allowed | the page itself &gt; allows no inline scripts, no foreign sources and no framing |
| ✅ | unknown fields are accepted | uploads and forms &gt; every POST has a list of allowed fields and refuses others |
| ✅ | foreign domains are answered | a foreign website &gt; cannot point its own domain at this server |
| ✅ | foreign websites can read answers | a foreign website &gt; is never allowed to read an answer |
| ✅ | forms and uploads are accepted | uploads and forms &gt; are refused by every address |

</details>

<details>
<summary><b>Access to Radarr and Sonarr</b>: 18 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a variable of the system turns off the check of certificates | Radarr and Sonarr &gt; get the key only with a valid certificate, whatever a variable of the system says |
| ✅ | one more readable path | Radarr and Sonarr &gt; are only read by a check, and only at the agreed addresses |
| ✅ | a list may end early | a badly behaving app &gt; gets the same reading as from the standard parser, wherever its answer is cut |
| ✅ | a deleted connection is still being read | a check &gt; ends at once when the connection is deleted |
| ✅ | no size limit | a badly behaving app &gt; that sends without end is cut off |
| ✅ | items are only looked at in the end | a badly behaving app &gt; that sends without end is cut off |
| ✅ | an app that hangs holds up the check of the others | a badly behaving app &gt; does not hold up the page or the other app |
| ✅ | a check may take forever | a check &gt; of an app that answers just quickly enough every time does not go on forever |
| ✅ | names are not looked up | addresses &gt; cannot be disguised by another notation or by a name |
| ✅ | writing to the apps | Radarr and Sonarr &gt; are only read by a check, and only at the agreed addresses |
| ✅ | a bracket within a text cuts an item | Radarr and Sonarr &gt; are only read by a check, and only at the agreed addresses |
| ✅ | compressed answers are unpacked | a badly behaving app &gt; that sends a tiny file which unpacks to 50 MB is not unpacked |
| ✅ | the time for a check starts anew with every answer | a check &gt; of an app that answers just quickly enough every time does not go on forever |
| ✅ | one endless item fills the memory | a badly behaving app &gt; that sends without end is cut off |
| ✅ | a failed check goes on in the background | a check &gt; asks for nothing more after the first failure |
| ✅ | a huge library breaks a page | absurd values from an app break no page |
| ✅ | special addresses are allowed | addresses &gt; of cloud credential services and special ranges are never contacted |
| ✅ | no time limit | a badly behaving app &gt; that never answers or never finishes is given up in time |

</details>

<details>
<summary><b>Malicious or huge data</b>: 14 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | an accepted name breaks every page | every name and address that the input accepts also fits into the answers |
| ✅ | one broken library hides all others | a library that cannot be evaluated hides neither the others nor itself |
| ✅ | some titles grow to eighteen times their length | no title grows while it is made ready for sorting |
| ✅ | episodes stay in memory as they were sent | a Sonarr that keeps the lists of four series open &gt; does not fill the memory with what nobody needs |
| ✅ | titles made for that hold up the open items | the largest library that is accepted &gt; may have titles that take very long to compare as in a dictionary |
| ✅ | an episode joins a planned season unnoticed | the plan is another one as soon as one more episode joins a season, even with the same number of searches |
| ✅ | new episodes of a huge library hold up the worker | the largest library that is accepted &gt; does not hold up the worker with new episodes that change the plan again and again |
| ✅ | an unfit answer looks like a wrong request | an answer that does not fit is a mistake in here: the log names the field, never the value |
| ✅ | large collections do not fit | a movie list of one answer has room for the largest collections |
| ✅ | seasons of similar titles get mixed up | open items are in the order of a dictionary, and seasons stay together |
| ✅ | titles made for that hold up the plan | the largest library that is accepted &gt; may have titles that take very long to compare as in a dictionary |
| ✅ | a cut-off text keeps the long one in memory | what an app sends too much of does not stay in memory |
| ✅ | every open list has a limit of its own | a Sonarr that keeps the lists of four series open &gt; is stopped by one limit for all of them |
| ✅ | a date at the end of all dates breaks the overview | a date at the very end of all dates takes nothing away, neither from this app nor from the others |

</details>

<details>
<summary><b>API keys go in, never out</b>: 25 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a failed attempt notes what was typed | a failed connection &gt; always gives the same answer, so it cannot be used to look around in the network |
| ✅ | a part of the own key is accepted as a name | API keys &gt; are refused in every other field, because names and addresses are stored as they are |
| ✅ | a stored key is accepted as a name | API keys &gt; that are stored and look unusual are recognised as a whole |
| ✅ | a key as the address is looked up in the network | API keys &gt; are refused in every other field, because names and addresses are stored as they are |
| ✅ | a secret of zero bytes is accepted | the encryption &gt; refuses a weak secret, and a folder in place of the file |
| ✅ | a deleted connection stays in the database | a deleted connection and a replaced key are gone from the files at once |
| ✅ | keys are stored readably | API keys &gt; do not appear in any answer, header, log line or file, whatever is called |
| ✅ | a new address keeps the old key | a stolen login &gt; cannot redirect a stored key to another server |
| ✅ | paths from the library are passed on | API keys &gt; neither do paths and file names from the library |
| ✅ | unlimited attempts to find open ports | a failed connection &gt; can only happen ten times in ten minutes, even if other attempts work |
| ✅ | the secret is read by its name | the encryption &gt; judges and reads the file it has opened, even if someone exchanges it meanwhile |
| ✅ | failed connections go unnoticed | a failed connection &gt; always gives the same answer, so it cannot be used to look around in the network |
| ✅ | the own key is accepted as a name | API keys &gt; are refused in every other field, because names and addresses are stored as they are |
| ✅ | other keys are accepted as a name | API keys &gt; are refused in every other field, because names and addresses are stored as they are |
| ✅ | a stored key can be found out bit by bit | a stolen login &gt; cannot find out a stored key bit by bit |
| ✅ | a blank hides a key in the address | API keys &gt; are refused in every other field, because names and addresses are stored as they are |
| ✅ | a key stays because another program is reading the file | a key can be deleted while another program is reading the file |
| ✅ | a folder is taken for the secret | the encryption &gt; refuses a weak secret, and a folder in place of the file |
| ✅ | a deleted connection stays in a side file | a deleted connection and a replaced key are gone from the files at once |
| ✅ | an answer contains a key | API keys &gt; do not appear in any answer, header, log line or file, whatever is called |
| ✅ | keys are not bound to the address | a stolen login &gt; changing the address in the database does not help either |
| ✅ | redirects are followed | a stolen login &gt; an app that answers with a redirect does not get the key forwarded |
| ✅ | failures reveal what runs at an address | a failed connection &gt; always gives the same answer, so it cannot be used to look around in the network |
| ✅ | the secret is judged by its name | the encryption &gt; judges and reads the file it has opened, even if someone exchanges it meanwhile |
| ✅ | own successes allow further attempts | a failed connection &gt; can only happen ten times in ten minutes, even if other attempts work |

</details>

<details>
<summary><b>Judging the library</b>: 15 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | locked profiles are searched | sorting by the rules of the profile &gt; without upgrades in the profile, only missing items count |
| ✅ | old versions with incomplete answers are accepted | the app behind an address &gt; must not be too old, because old versions leave out files without saying so |
| ✅ | two languages of one track count as two tracks | stored language and audio track &gt; a track that the app leaves out for lack of a language is noticed by the number of tracks |
| ✅ | texts that nobody needs fill the memory | stored language and audio track &gt; a track that the app leaves out for lack of a language is noticed by the number of tracks |
| ✅ | one unusual score hides the whole app | every score that fits into the apps is accepted, because some use the largest one as "never enough" |
| ✅ | nobody notices that an episode of a season is not monitored | Sonarr &gt; a season with an episode that is not monitored is marked, because Sonarr turns down every pack of it |
| ✅ | an episode whose file vanishes while reading is forgotten | Sonarr &gt; a season with an episode that is not monitored is marked, because Sonarr turns down every pack of it |
| ✅ | another language in the profile keeps the long waiting time | counting begins anew with every change of a profile that can make another release fit, but not with its name |
| ✅ | rule violations go unnoticed | sorting by the rules of the profile &gt; each case gets the right reason |
| ✅ | a quality that is not allowed is searched forever | sorting by the rules of the profile &gt; a quality above the cutoff that the profile does not allow is never searched, because nothing can replace it |
| ✅ | unreleased movies count as missing | Radarr &gt; something is only missing once it has been released, whatever minimum availability is set |
| ✅ | an unknown language counts as one that does not fit | stored language and audio track &gt; nothing is claimed when a track has no language or nothing is known |
| ✅ | a track without a language goes unnoticed | stored language and audio track &gt; a track that the app leaves out for lack of a language is noticed by the number of tracks |
| ✅ | a movie whose file vanishes while reading is forgotten | Radarr &gt; a file that vanishes while reading does not stop the check |
| ✅ | a smaller step between two scores keeps the long waiting time | counting begins anew with every change of a profile that can make another release fit, but not with its name |

</details>

<details>
<summary><b>Order, waiting times, limits</b>: 32 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | weights are ignored | the order of searches &gt; a thousand missing titles never push out the upgrades |
| ✅ | no upper limit for searches | limits &gt; cannot be set higher than the fixed maximum |
| ✅ | a PROPER in the way is not mentioned | hints &gt; a PROPER that only another PROPER can replace is named, if the setting is to blame |
| ✅ | no limit per day | limits &gt; hold for every hour and every day, wherever these begin |
| ✅ | a clock that is set back gives a new budget | limits &gt; are not lifted by a clock that was set back, and not locked for years either |
| ✅ | a new problem keeps the long waiting time | waiting times &gt; start again with another profile or another problem, but never below 7 days |
| ✅ | searches by others do not count | waiting times &gt; also count for a search by the app or by hand, from the later one of both |
| ✅ | a season does not wait for its episodes | waiting times &gt; a season is due with the first of its episodes, but waits until none was searched or loaded within a week |
| ✅ | two open episodes are enough for a season that is almost complete | seasons &gt; of which nothing is there are searched as a whole from two episodes on, because Sonarr takes a pack only then |
| ✅ | a season is searched while one of its episodes is being loaded | seasons &gt; are searched as a whole only if every episode in them may be loaded or replaced &gt; and not while one of them is being loaded |
| ✅ | a season search replaces files that nobody wants to replace | seasons &gt; are searched as a whole only if every episode in them may be loaded or replaced &gt; and not over a file if only missing ones are wanted |
| ✅ | the calendar forgets what was searched today | the calendar &gt; plans no more than the limits allow, and never in the past |
| ✅ | the calendar plans something for yesterday | the calendar &gt; plans no more than the limits allow, and never in the past |
| ✅ | a search at midnight counts for both days | the calendar &gt; counts what was searched on each day |
| ✅ | the countdown ends when a new episode only joins a season that still waits | taking turns &gt; knows that a new episode joins the search for its season, and that this one waits for all of them |
| ✅ | other seasons are forgotten in the countdown | taking turns &gt; knows that a new episode joins the search for its season, and that this one waits for all of them |
| ✅ | new releases are searched at once | the order of searches &gt; new releases are left to the apps for two weeks |
| ✅ | specials and anime are searched as a season | seasons &gt; specials and anime stay single, because Sonarr asks for each of their episodes anyway |
| ✅ | no limit per hour | limits &gt; hold for every hour and every day, wherever these begin |
| ✅ | all searches of an hour go out at once | limits &gt; spread the searches over the hour |
| ✅ | the waiting time never grows | waiting times &gt; grow from 7 days over 14 and 30 to 90 |
| ✅ | a new file that is as bad starts the counting again | waiting times &gt; go on growing if a new file has the same problem again |
| ✅ | what has just been loaded is searched at once | waiting times &gt; count as well from when something was last seen in the queue |
| ✅ | a short season is only searched by single episodes | seasons &gt; of which nothing is there are searched as a whole from two episodes on, because Sonarr takes a pack only then |
| ✅ | a season is searched that Sonarr turns down as a whole | seasons &gt; two are enough only if Sonarr would take a pack of the whole season |
| ✅ | a season is searched although a reason in it is switched off | seasons &gt; are searched as a whole only if every episode in them may be loaded or replaced &gt; and not if one of them has a reason that is switched off |
| ✅ | the calendar plans more than the limits allow | the calendar &gt; plans no more than the limits allow, and never in the past |
| ✅ | the calendar plans more than the limits allow after a search that is not shown | the calendar &gt; a search that is not shown takes its place away all the same |
| ✅ | the calendar shows what still has to wait on the first day | the calendar &gt; adds what waits on the day when its turn comes |
| ✅ | the countdown knows nothing of the new releases | taking turns &gt; knows the day when the first new release gets its turn |
| ✅ | a new episode only counts for itself | taking turns &gt; knows that a new episode joins the search for its season, and that this one waits for all of them |
| ✅ | the countdown names a date that a season has postponed | taking turns &gt; knows the right moment for any library: before it, nothing is due |

</details>

<details>
<summary><b>State of the app before a search</b>: 5 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | every episode of a season counts as a download | the queue &gt; counts a season in one download once, and its size as well |
| ✅ | a drive that says nonsense blocks all folders | a drive that says nonsense about its space does not make the other folders unreadable |
| ✅ | a list of downloads without end fills the memory | the queue &gt; may be long, but not endless |
| ✅ | the disk of the outer folder counts for the inner one | something lies in the innermost folder that contains it |
| ✅ | a folder without end fills the memory | a folder may name many things that the app does not know, but not without end |

</details>

<details>
<summary><b>Triggering searches</b>: 93 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a search goes out without asking first | the only thing an app is asked to do &gt; is never sent to the wrong app, for a wrong number or without permission |
| ✅ | Sonarr is told to search a movie | the only thing an app is asked to do &gt; is never sent to the wrong app, for a wrong number or without permission |
| ✅ | searches are on from the start | the dry run &gt; never sends anything, however long it lasts |
| ✅ | searches stay on behind a new address | a connection &gt; that moves to another address goes back to the dry run, but its limits still count |
| ✅ | a stop is not stored later on | the emergency stop &gt; counts even if it cannot be written to the disk, and is written as soon as that works |
| ✅ | a stop only counts for the next step | the emergency stop &gt; lets nothing through any more, not even what was already on its way to the app |
| ✅ | a restart ends the stop | the emergency stop &gt; survives a restart and ends only when someone says so |
| ✅ | after a stop, a search seems to run for ever | the emergency stop &gt; still lets the page see how the last search ended |
| ✅ | two programs with the same data search at the same time | the limits &gt; are asked about once more in the very step in which a search is noted, like everything else |
| ✅ | a connection that is added again gets a new budget | the limits &gt; cannot be started anew by deleting a connection and adding it again |
| ✅ | switched off in another program comes too late | the limits &gt; are asked about once more in the very step in which a search is noted, like everything else |
| ✅ | files that vanish again while reading are not counted later | files that vanish &gt; still count if they are back for a moment, just while a check reads them |
| ✅ | the files of an open loss fill the disk | files that vanish &gt; do not fill the disk while a loss is open, even if the app names other ones with every check |
| ✅ | files that a search has found missing count as accepted | files that vanish &gt; since the last check do not count as accepted, even if a search has already come across them |
| ✅ | a click that comes too late forgets what has vanished since | files that vanish &gt; are not forgotten by a click that comes too late |
| ✅ | a search goes out although files are missing | the limits &gt; are asked about once more in the very step in which a search is noted, like everything else |
| ✅ | a season is searched although its files have just vanished | files that vanish &gt; are noticed for a season as well, together with what is finished in it |
| ✅ | a check in the middle of a loss splits it into two harmless ones | files that vanish &gt; are counted over a whole day, because an app notices a missing disk one title after the other |
| ✅ | after a day, a loss that nobody has looked at is forgotten | files that vanish &gt; are counted over a whole day, because an app notices a missing disk one title after the other |
| ✅ | a movie that is no longer monitored is searched | right before a search, the item is read again &gt; and one that is no longer monitored is left out |
| ✅ | every search has the same reason | a search &gt; takes turns with those for other reasons, in the agreed shares and also over a restart |
| ✅ | a library that was read long ago is good enough | an app that cannot take a search &gt; or was not read for a day is not searched |
| ✅ | to start the waiting times anew means to search at once | the waiting times &gt; started anew do not mean that something is searched at once, even if the app has not noted its search |
| ✅ | a download client that does not answer is overlooked | an app that cannot take a search &gt; all clients blocked: waits and says why |
| ✅ | it is overlooked that no indexer may be asked | an app that cannot take a search &gt; no indexer to search: waits and says why |
| ✅ | own downloads that are stuck do not count | an app that cannot take a search &gt; takes no more once the downloads started from here fill the queue, also if they are paused |
| ✅ | disks are woken up although nobody wants that | an app that cannot take a search &gt; is asked about its folders only if the rest is fine, and never with the limit 0 |
| ✅ | the search of someone else is overlooked | an app that cannot take a search &gt; a search by someone else: waits and says why |
| ✅ | a check during a step counts as seen | an app that cannot take a search &gt; is looked at again soon if its library was read while it was just answering |
| ✅ | after a restart, nobody knows what was being loaded | what stands in the queue of the app &gt; is known again after a restart, even if the app has forgotten it |
| ✅ | an app that does not answer is asked again and again | an app that cannot take a search &gt; says why if it does not answer, and is tried again later |
| ✅ | more vanished files are accepted than anyone has seen | files that vanish &gt; are accepted only as many as someone has seen |
| ✅ | a full disk is overlooked | an app that cannot take a search &gt; a full disk: waits and says why |
| ✅ | vanished files go unnoticed in the dry run | files that vanish &gt; are noticed in the dry run as well |
| ✅ | a missing disk makes everything load again | files that vanish &gt; all at once end the searches until they are back |
| ✅ | unknown space counts as enough | an app that cannot take a search &gt; space of which nothing is known: waits and says why |
| ✅ | a download that was just started takes no space | an app that cannot take a search &gt; has to look at its disks once an hour at most, and again after a download was started |
| ✅ | without an indexer, the waiting time grows | a search &gt; that no indexer has seen is named as such, and makes nobody wait longer the next time |
| ✅ | a search that has failed holds up all others | a search &gt; that fails, vanishes or never ends does not block the ones after it |
| ✅ | the same app is searched twice under two addresses | a connection &gt; to an app that is connected already is refused, also under another address |
| ✅ | a deleted connection leaves old copies of its titles behind | a connection &gt; that is deleted leaves nothing of a long history in the file, not even between its tables |
| ✅ | the calendar shows the searches of all apps | the limits &gt; count separately for each app |
| ✅ | the time of the next search moves with every look | the limits &gt; allow the next search at a time that does not move, although no two clocks agree exactly |
| ✅ | data that is locked at the wrong moment ends the program | an app that cannot take a search &gt; does not end the program if the data is locked right after there was nothing to do |
| ✅ | the calendar only counts what it shows | the overview &gt; plans less for today after a search that was turned down, although the calendar does not show it |
| ✅ | what gets its turn while the plan is made is forgotten | an app that cannot take a search &gt; is not forgotten if it gets its turn while the plan is being made |
| ✅ | the number of a movie is not checked | the only thing an app is asked to do &gt; is never sent to the wrong app, for a wrong number or without permission |
| ✅ | a request that was ended still goes out | the only thing an app is asked to do &gt; needs an app that still wants to talk: nothing is noted or sent once a request was ended |
| ✅ | a stop that cannot be stored does not count | the emergency stop &gt; counts even if it cannot be written to the disk, and is written as soon as that works |
| ✅ | nobody learns that a stop could not be stored | the emergency stop &gt; counts even if it cannot be written to the disk, and is written as soon as that works |
| ✅ | a stop in another program comes too late | the emergency stop &gt; is asked about once more in the moment of sending |
| ✅ | searches go on although the end of the stop was not stored | the emergency stop &gt; stays if its end cannot be written to the disk, also if the stop itself could not |
| ✅ | a restart gives a new budget | the limits &gt; survive a restart |
| ✅ | two programs with the same data share no limits | the limits &gt; are asked about once more in the very step in which a search is noted, like everything else |
| ✅ | two programs with the same data search for the same thing | the limits &gt; are asked about once more in the very step in which a search is noted, like everything else |
| ✅ | all apps share one budget | the limits &gt; count separately for each app |
| ✅ | files that arrive while a loss is open are not counted later | files that vanish &gt; count as well if they have only arrived or come back while a loss was open |
| ✅ | files that vanish while reading are not counted later | files that vanish &gt; are not forgotten if they vanish just while a check reads them |
| ✅ | files that vanished during the check count as accepted | files that vanish &gt; during the check that someone is asked about do not count as accepted |
| ✅ | while a loss is open, old files push out the ones that are there | files that vanish &gt; do not fill the disk while a loss is open, even if the app names other ones with every check |
| ✅ | files that vanish between two checks are searched | files that vanish &gt; are noticed right before a search, even if the last check still knew them |
| ✅ | a check that failed looks like no reason to wait | files that vanish &gt; are noticed right before a search, even if the last check still knew them |
| ✅ | files that vanish over weeks end the searches | files that vanish &gt; day by day are nothing special |
| ✅ | the log can hold up a search after the last look at the stop | the emergency stop &gt; has nothing between it and the request, not even a line in the log |
| ✅ | nothing is read again before its search | right before a search, the item is read again &gt; and one that is no longer monitored is left out |
| ✅ | a restart in the middle of a loss forgets its first half | files that vanish &gt; are counted over a whole day, because an app notices a missing disk one title after the other |
| ✅ | a series that is no longer monitored is searched | right before a search, the item is read again &gt; and in Sonarr, series and episode both have to be monitored |
| ✅ | what is being loaded is searched | what stands in the queue of the app &gt; is left alone, and for a week after that |
| ✅ | the queue has no limit | an app that cannot take a search &gt; a full queue: waits and says why |
| ✅ | to start the waiting times anew changes nothing | the waiting times &gt; can be started anew, and then a week is enough again |
| ✅ | a download of unknown episodes is overlooked | what stands in the queue of the app &gt; can be any episode, if Sonarr does not know more than the series |
| ✅ | forgotten downloads of others end all searches | an app that cannot take a search &gt; a hundred paused downloads of others: goes on |
| ✅ | a missing download client is overlooked | an app that cannot take a search &gt; no download client: waits and says why |
| ✅ | indexers that do not answer are overlooked | an app that cannot take a search &gt; all indexers down: waits and says why |
| ✅ | one full disk ends the searches for all of them | an app that cannot take a search &gt; for one folder is still searched for the others, and says which one is left out |
| ✅ | a finding that does not matter ends all searches | an app that cannot take a search &gt; no search by hand: goes on |
| ✅ | a new check does not end a break | an app that cannot take a search &gt; is looked at again as soon as its library was read again |
| ✅ | a change during a step is forgotten | an app that cannot take a search &gt; is looked at again soon if a setting was changed while it was just answering |
| ✅ | a disk that is missing is overlooked | an app that cannot take a search &gt; a folder that is gone: waits and says why |
| ✅ | disks are woken up before every search | an app that cannot take a search &gt; has to look at its disks once an hour at most, and again after a download was started |
| ✅ | files that vanish at the last moment are overlooked | files that vanish &gt; may be the news of a check that has only just ended, so the next search waits for a look at it |
| ✅ | what is still to come needs no space | an app that cannot take a search &gt; a queue that will fill the disk: waits and says why |
| ✅ | files that have vanished just now are accepted unseen | files that vanish &gt; are accepted only as many as someone has seen |
| ✅ | single files that vanish end all searches | files that vanish &gt; one by one are simply missing |
| ✅ | a whole check is overwritten by a single item | a whole check that ends while an item is just being read again is not overwritten by that |
| ✅ | nobody learns that no indexer was asked | a search &gt; that no indexer has seen is named as such, and makes nobody wait longer the next time |
| ✅ | vanished files are only noted | files that vanish &gt; all at once end the searches until they are back |
| ✅ | a search that never ends holds up all others | a search &gt; that fails, vanishes or never ends does not block the ones after it |
| ✅ | a deleted connection leaves its titles behind | a connection &gt; is deleted even if there is no space to write the file anew |
| ✅ | without space on the disk, no connection can be deleted | a connection &gt; is deleted even if there is no space to write the file anew |
| ✅ | something is due, and nobody looks for ten minutes | an app that cannot take a search &gt; is not looked at before something is due, and then at once |
| ✅ | the calendar forgets what counts for the limits without being shown | the overview &gt; plans less for today after a search that was turned down, although the calendar does not show it |
| ✅ | nobody tells the page when something is due again | the overview &gt; names the moment when something is due again, also if that is a new release |

</details>

<details>
<summary><b>Switching on and off</b>: 7 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the emergency stop ends without the password | the emergency stop &gt; works for all apps with one click, survives a restart and needs the password to end |
| ✅ | a missing recycling bin goes unnoticed | whoever has no recycle bin has to say that this is fine |
| ✅ | the page does not say how many vanished files it has shown | waiting times can be started anew, and vanished files can be accepted |
| ✅ | any password will do to switch searches on | nothing is searched until someone switches it on, with the password |
| ✅ | vanished files are accepted without the password | waiting times can be started anew, and vanished files can be accepted |
| ✅ | what was never read can be switched on | what was never read cannot be switched on |
| ✅ | nobody is told that a new address has switched them off | behind a new address, nothing is searched until someone switches it on again |

</details>

<details>
<summary><b>Page and worker in containers</b>: 48 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a container runs as root | a container &gt; has the role of its user and of nobody else |
| ✅ | page and worker are the same user | a container &gt; has the role of its user and of nobody else |
| ✅ | an empty field in Unraid stops the start | a container &gt; has fixed places, and takes only the settings that belong to its role |
| ✅ | the page may have the secret | a container &gt; does not start without its folders, and the page not with the secret |
| ✅ | data without a folder on the server is lost | a container &gt; does not start without its folders, and the page not with the secret |
| ✅ | a file system that can be written counts as protected | a container &gt; says which of its protections are missing |
| ✅ | a missing no-new-privileges goes unnoticed | a container &gt; says which of its protections are missing |
| ✅ | files of others stop the start | a container &gt; starts with a new folder, whatever its rights, as long as it is its own |
| ✅ | the repair gives the folder to the wrong one | a container &gt; names the command for a folder that Unraid or Docker has created |
| ✅ | a database that was open is used again | a container &gt; stops at every single file and folder that others can open, and says what that may have meant |
| ✅ | nobody is told that others could read the data | a container &gt; stops at every single file and folder that others can open, and says what that may have meant |
| ✅ | a worker that is gone counts as healthy | a container &gt; is told apart from one that does not answer |
| ✅ | the repair takes over a folder with foreign things | a container &gt; takes a folder with foreign things in it for the wrong one, and offers no command |
| ✅ | a folder that shows nothing counts as new | a container &gt; does not call a folder new if it cannot look into it |
| ✅ | a way that is closed to the page counts as open | a container &gt; of the worker ends if the page and its emergency stop could no longer get through |
| ✅ | the page trusts a folder of its own | page and worker as two users &gt; meet in the folder of the worker, and in no other |
| ✅ | a container starts with any word | a container &gt; refuses to start with anything but its few words |
| ✅ | the worker starts in a folder of someone else | page and worker as two users &gt; the worker opens no socket in a folder of someone else, not even at the start |
| ✅ | the emergency stop needs the same version | page and worker as two users &gt; with different versions, only the emergency stop goes through, both ways round |
| ✅ | a second worker takes over the socket | two workers with one socket &gt; are impossible: the second one does not start, and the first one keeps its socket |
| ✅ | a proxy makes the page look ill | a container &gt; is told apart from one that does not answer |
| ✅ | a worker cannot start again after a crash | two workers with one socket &gt; one that hangs or hangs up counts as well, one that has crashed does not |
| ✅ | a program goes on after a failed check | a container &gt; ends as soon as a check fails while it is running, and only once |
| ✅ | a worker that nobody can stop any more goes on | two workers with one socket &gt; if it happens all the same, the one that nobody can stop any more ends itself |
| ✅ | any user may be the page | a container &gt; has the role of its user and of nobody else |
| ✅ | the places in the container can be moved | a container &gt; has fixed places, and takes only the settings that belong to its role |
| ✅ | the page in the container cannot be reached | a container &gt; has fixed places, and takes only the settings that belong to its role |
| ✅ | a single file of the secret goes unnoticed | a container &gt; does not start without its folders, and the page not with the secret |
| ✅ | the secret is lost with the next update | a container &gt; does not start without its folders, and the page not with the secret |
| ✅ | capabilities that are left go unnoticed | a container &gt; says which of its protections are missing |
| ✅ | a new folder that is open stops the start | a container &gt; starts with a new folder, whatever its rights, as long as it is its own |
| ✅ | a folder of another user is used | a container &gt; names the command for a folder that Unraid or Docker has created |
| ✅ | the repair hands the folder of the worker to the page | a container &gt; never offers to take the folder of the other one |
| ✅ | a secret that was open is used again | a container &gt; stops at every single file and folder that others can open, and says what that may have meant |
| ✅ | a side file that is gone ends the program | a container &gt; does not stumble over a side file that is gone a moment later |
| ✅ | a failed check ends the program again and again | a container &gt; ends as soon as a check fails while it is running, and only once |
| ✅ | a worker with a wrong group cannot be reached by the page | a container &gt; has the role of its user and of nobody else |
| ✅ | the repair changes everything below the folder | a container &gt; names the command for a folder that Unraid or Docker has created |
| ✅ | a worker goes on although the page cannot get to it | a container &gt; of the worker ends if the page and its emergency stop could no longer get through |
| ✅ | the wrong group on the way goes unnoticed | a container &gt; of the worker ends if the page and its emergency stop could no longer get through |
| ✅ | the log names an address that leads nowhere | a container &gt; does not call its own address the one of the server |
| ✅ | the page trusts a folder that others can change | page and worker as two users &gt; meet in the folder of the worker, and in no other |
| ✅ | a page of another version can change something | page and worker as two users &gt; with different versions, only the emergency stop goes through, both ways round |
| ✅ | another version looks like a worker that is gone | page and worker as two users &gt; with different versions, only the emergency stop goes through, both ways round |
| ✅ | a worker that hangs counts as gone | two workers with one socket &gt; one that hangs or hangs up counts as well, one that has crashed does not |
| ✅ | a worker cannot start again after a crash on Linux | two workers with one socket &gt; a socket left over from a crash is recognized on every system, and nothing else is taken for one |
| ✅ | a system that says nothing ends the worker | two workers with one socket &gt; if it happens all the same, the one that nobody can stop any more ends itself |
| ✅ | a stop during the start is lost | a container &gt; can be stopped while it is still starting |

</details>

<details>
<summary><b>Image, templates and workflows</b>: 36 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the image is built on any Bun | the image &gt; is built from fixed parts and in no other way |
| ✅ | the version of Bun stands in a second place | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | nobody looks who signed the checksum of Bun | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | the step that gets Bun goes on after an error | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | Bun is loaded again after it was checked | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | a preview of Bun passes as the finished version | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | a link in the image of Bun leads to the file it is compared with | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | the image is built without that comparison | the image &gt; is only built after its Bun was compared with the signed one |
| ✅ | the step that gets Bun is told to go on after an error | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | a foreign program builds the image | the image &gt; is built from fixed parts and in no other way |
| ✅ | the key of the makers of Bun is exchanged | the image &gt; knows the makers of Bun by their key |
| ✅ | the image contains whatever lies around | the image &gt; contains only the program, belongs to root and never runs as root |
| ✅ | everyone can open the volume of the secret | the image &gt; prepares the two volumes for the worker |
| ✅ | compose.yaml forgets a protection | the protections of a container &gt; are all in compose.yaml |
| ✅ | a template forgets a protection | the protections of a container &gt; are all in the templates for Unraid |
| ✅ | a failed check of the image does not block the merge | no check can fail without blocking the merge |
| ✅ | any result counts as passed | no check can fail without blocking the merge |
| ✅ | an image is published without a person | only one job may publish an image, and it waits for the checks and for a person |
| ✅ | the image keeps the old libraries of the system | the image &gt; is built from fixed parts and in no other way |
| ✅ | any Bun fits the Dockerfile | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | a wrong signature of Bun is no reason to stop | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | the checksum of Bun is not compared | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | an older Bun passes as a new one | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | nobody compares Bun with the one in its image | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | Bun runs before it was compared with the one in its image | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | the image is checked with a Bun that nobody has checked | the image &gt; is only built after its Bun was compared with the signed one |
| ✅ | a further step replaces the Bun that was checked | the image &gt; and all checks use the same Bun, whose version stands in one place only |
| ✅ | the image contains a second Bun that is found first | the image &gt; is built from fixed parts and in no other way |
| ✅ | a second key counts as well | the image &gt; knows the makers of Bun by their key |
| ✅ | the image starts as root | the image &gt; contains only the program, belongs to root and never runs as root |
| ✅ | a typing error loads a package from the internet | the image &gt; loads no packages and no file with settings |
| ✅ | compose.yaml gives the secret to the page | the protections of a container &gt; are all in compose.yaml |
| ✅ | a template mounts both folders of the data | the protections of a container &gt; are all in the templates for Unraid |
| ✅ | after a failure, the last job is skipped | no check can fail without blocking the merge |
| ✅ | a check may fail | no check can fail without blocking the merge |
| ✅ | an image is published before the checks are through | only one job may publish an image, and it waits for the checks and for a person |

</details>

<details>
<summary><b>Trouble while searching</b>: 20 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | settings that nobody understands count as the usual ones | data on disk &gt; that nobody understands any more searches nothing, until someone saves the settings again |
| ✅ | a clock that is set back twice stops all searches | a clock &gt; that is set back twice does not keep anything back |
| ✅ | searches in the future count for ever | a clock &gt; that is set back does not end the searches for long, not even with a restart |
| ✅ | data that is locked for a moment ends the program | the program goes on if its data cannot be read for a moment |
| ✅ | with a wrong clock, the program forgets what was in the queue | a clock &gt; that is years ahead for an hour does not make the program forget what it has done |
| ✅ | what was turned down has to wait | whatever an app answers to a search &gt; one that was turned down waits as long as before |
| ✅ | a full disk is blamed on the app | a disk that is full &gt; ends the searches before they are sent, and the app is not to blame |
| ✅ | the history grows without end | what is kept on disk does not grow without end |
| ✅ | what was searched long ago is kept for ever | what is kept on disk does not grow without end |
| ✅ | a clock that jumps gives more searches | a clock &gt; that jumps to and fro gives no more searches than the limits allow |
| ✅ | a search that was turned down stands in the calendar | whatever an app answers to a search &gt; 400: refused |
| ✅ | the settings of version 0.1 are not understood | data on disk &gt; from version 0.1 goes on working, and nothing is searched because of that |
| ✅ | a wrong clock from before is taken for the present one | a clock &gt; that was wrong once and is set back again later changes nothing about waiting times and limits |
| ✅ | searches in the future do not count | a clock &gt; that is far behind after a start still counts what was searched before |
| ✅ | data that is locked for a moment ends the checks | the program goes on if its data cannot be read for a moment |
| ✅ | with a wrong clock, the program forgets what it has searched | a clock &gt; that is years ahead for an hour does not make the program forget what it has done |
| ✅ | a search goes out although it cannot be noted | a disk that is full &gt; ends the searches before they are sent, and the app is not to blame |
| ✅ | an app that names other downloads every time fills the disk | what an app calls queued cannot fill the disk either |
| ✅ | a search whose answer got lost is sent again | whatever an app answers to a search &gt; nothing at all: unknown |
| ✅ | a search is not noted before it goes out | wherever the program ends, no search is ever sent twice |

</details>

<details>
<summary><b>When nothing works any more</b>: 16 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a full disk looks like a mistake in the program | while nothing can be stored &gt; neither signing out nor a new password looks as if it had worked, or works by half |
| ✅ | locked data holds up every request | while nothing can be stored &gt; another program that has locked the data holds up one request a minute, not each of them |
| ✅ | a login is reset although nobody will ever see that | while nothing can be stored &gt; a forgotten password is not reset by half |
| ✅ | the socket is used through a link of someone else | the way to the part that searches &gt; is never taken through a folder of someone else, who could read along there |
| ✅ | nobody notices that the worker is gone | the way to the part that searches &gt; is mentioned in the log when it is gone and when it is back, but not with every request |
| ✅ | a session that is over counts if it cannot be deleted | while nothing can be stored &gt; a session that is over does not count, even if it cannot be deleted |
| ✅ | with a full disk, nobody gets through to the stop | while nothing can be stored &gt; the emergency stop gets through, and stays |
| ✅ | a folder that was tidied away stays away | the way to the part that searches &gt; is opened again after someone has tidied up the folder for temporary files |
| ✅ | with a full disk, whoever is using the page is signed out after a day | while nothing can be stored &gt; whoever is using the page stays signed in, but not for longer than a week |
| ✅ | a new password is stored although the old sessions stay | while nothing can be stored &gt; neither signing out nor a new password looks as if it had worked, or works by half |
| ✅ | with a full disk, a stop counts as failed | while nothing can be stored &gt; the emergency stop gets through, and stays |
| ✅ | a full disk looks like a worker that is gone | while nothing can be stored &gt; whatever else fails says why, instead of blaming the part that searches |
| ✅ | new keys are sent through a folder of someone else | the way to the part that searches &gt; is never taken through a folder of someone else, who could read along there |
| ✅ | a worker that is gone fills the log | the way to the part that searches &gt; is mentioned in the log when it is gone and when it is back, but not with every request |
| ✅ | a socket that was tidied away stays away | the way to the part that searches &gt; is opened again after someone has tidied up the folder for temporary files |
| ✅ | the worker opens its socket in a folder of someone else | the way to the part that searches &gt; is never taken through a folder of someone else, who could read along there |

</details>

<details>
<summary><b>Everything the page shows</b>: 24 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the login does not say that the stop failed | the login says so if the emergency stop did not get through because the last one had expired |
| ✅ | the login praises an emergency stop that nobody can reach | the login does not praise the emergency stop if nobody can get to it |
| ✅ | an app that was never read gets the all-clear | the program &gt; claims no result before there is one, and shows it as soon as it is there |
| ✅ | an old settings page overwrites newer settings | the program &gt; an old settings page does not undo what was changed elsewhere |
| ✅ | a refresh rebuilds the page even if nothing is new | the program &gt; a running check moves neither the focus nor anything else, unless something is new |
| ✅ | a refresh rebuilds a page opened in the meantime | the program &gt; a late answer changes nothing on the page that was opened in the meantime |
| ✅ | the logout leaves the token behind | the program &gt; ends with the logout, on the server too |
| ✅ | a late refusal signs out a newer login | the program &gt; a late refusal does not sign out a newer login of another tab |
| ✅ | the login page believes in a login without asking | half a login ends at the login form instead of going back and forth |
| ✅ | a cancelled connection is created | the program &gt; while something is being sent, its window stays, and closing it by force means cancel |
| ✅ | the pace in the settings stays the old one | the program &gt; the settings follow at once what someone enters |
| ✅ | a list goes on with entries of another check | the program &gt; the next part of a list always fits behind the ones before |
| ✅ | a late refresh throws a longer list back | the program &gt; the next part of a list always fits behind the ones before |
| ✅ | settings can be saved only once | the program &gt; an old settings page does not undo what was changed elsewhere |
| ✅ | a late answer rewrites the address | the program &gt; a late answer changes nothing on the page that was opened in the meantime |
| ✅ | a refresh throws the focus back to the top | the program &gt; a running check moves neither the focus nor anything else, unless something is new |
| ✅ | a changed form still says that it is saved | the program &gt; nothing looks saved that is not |
| ✅ | a window closes while something is being sent | the program &gt; while something is being sent, its window stays, and closing it by force means cancel |
| ✅ | the first connection does not show up | the program &gt; shows the first connection and its result without another click |
| ✅ | a page stays on "no result yet" | the program &gt; claims no result before there is one, and shows it as soon as it is there |
| ✅ | a new password signs out this device as well | the program &gt; a new password signs this device in again and all copies of its login out |
| ✅ | a list goes on with the days of other settings | the program &gt; the next part of a list always fits behind the ones before |
| ✅ | every key in the settings writes all texts anew | the program &gt; the settings follow at once what someone enters |
| ✅ | the settings name a pace for a number that cannot be saved | the program &gt; the settings follow at once what someone enters |

</details>

<details>
<summary><b>Switches and emergency stop</b>: 10 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | a stop takes away what someone was just typing | on the page &gt; the emergency stop works from every page, while its end needs the password |
| ✅ | vanished files are not shown | on the page &gt; nothing goes on after many files have vanished, until someone confirms that |
| ✅ | the filter of the history does nothing | on the page &gt; the history lists what was searched, on request only what has started a download |
| ✅ | the calendar never shows a search that was done | on the page &gt; nobody switches the searches on without the password, or without knowing about the recycling bin |
| ✅ | the switch turns the searches on without the password | on the page &gt; nobody switches the searches on without the password, or without knowing about the recycling bin |
| ✅ | nobody is asked about the recycling bin | on the page &gt; nobody switches the searches on without the password, or without knowing about the recycling bin |
| ✅ | a long list falls back to its beginning by itself | on the page &gt; the plan says why something waits, and offers a way to shorten that |
| ✅ | a longer list keeps its old dates after a new start | on the page &gt; the plan says why something waits, and offers a way to shorten that |
| ✅ | a new address switches the searches off without a word | on the page &gt; a new address switches the searches off, and nobody can overlook that |
| ✅ | the overview asks for no calendar | on the page &gt; nobody switches the searches on without the password, or without knowing about the recycling bin |

</details>

<details>
<summary><b>Every state of the overview</b>: 88 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the stop vanishes if nobody knows what is going on | beside the menu &gt; the stop is there even if nobody knows what is going on, and says whether it got through |
| ✅ | a stop that worked elsewhere looks as if it had failed | beside the menu &gt; a stop that another device has done in the meantime has not failed |
| ✅ | what went wrong vanishes with the next look | what went wrong stays beside its button, although the page looks again by itself |
| ✅ | what went wrong moves to another app of the same name | what went wrong stays in the right card, even if two apps have the same name |
| ✅ | the note about a list that had to start again is over before it can be read | the note about that is there even if the new start takes long |
| ✅ | a late part of an old list starts the new one again | a part of the old list that arrives after the new one changes nothing any more |
| ✅ | trying again takes away what went wrong | what went wrong is not lost if its button is gone at that moment, or if someone tries to load the page again |
| ✅ | an answer from a proxy counts as a stop | beside the menu &gt; only Retrievarr itself can say that a stop has got through |
| ✅ | with a login of the proxy, nobody learns that the stop failed | beside the menu &gt; whoever is sent to the login by the stop learns there that it did not get through |
| ✅ | a list that fails late freezes the page that is open by now | a list that fails late changes nothing on the page that is open by now |
| ✅ | what went wrong stays on every page | what went wrong stays beside its button, although the page looks again by itself |
| ✅ | a list that had to start again never looks again | a list that had to start again says so for a while, and then looks again by itself |
| ✅ | a list that could not be made longer stays as it is after another tab | a list that could not be made longer still looks again by itself |
| ✅ | the sign that a stop did not get through vanishes with the next look | beside the menu &gt; the stop is there even if nobody knows what is going on, and says whether it got through |
| ✅ | a server that hangs keeps the stop grey | no request waits for ever, or the button for the stop would stay grey as well |
| ✅ | a slow answer to a longer list ends all further looks | a list that could not be made longer still looks again by itself |
| ✅ | a stop that is not on the disk looks like any other | beside the menu &gt; a stop that is not on the disk is shown as such |
| ✅ | nobody sees what is left out | the card also says what is left out, and how much of the limits is used up |
| ✅ | an overview without connections never looks again | the overview looks again by itself, whatever it shows |
| ✅ | an open overview stays as it is | the overview looks again by itself, whatever it shows |
| ✅ | something opens in the card of another app | what someone has opened stays open while the page looks again |
| ✅ | more was searched than is allowed, and the bar leaves its place | the card also says what is left out, and how much of the limits is used up |
| ✅ | a plan that is not going to happen looks like any other | the calendar &gt; looks different if nothing of the plan is going to happen |
| ✅ | every look builds the page again because time has passed | the time that is left counts down by itself, and the ring with it |
| ✅ | a countdown that is over goes below zero | the time that is left counts down by itself, and the ring with it |
| ✅ | an app without a result cannot be switched off | an app that was never read says so, instead of promising a search |
| ✅ | all cards look alike | each state says what goes on, or why nothing does |
| ✅ | the countdown runs towards a search that does not come | each state says what goes on, or why nothing does |
| ✅ | the countdown forgets the new releases | each state says what goes on, or why nothing does |
| ✅ | the focus is lost when a number changes | the focus stays on a link, although the number in it has changed |
| ✅ | the countdown believes the clock of the device | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | only a server that is ahead counts | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | the calendar begins with the day of the device | the calendar &gt; begins with the day that it is on the server |
| ✅ | what has passed goes by another clock than what comes | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | an update hides that a stop did not get through | a page that is still open after an update loads itself again, unless someone would lose something |
| ✅ | the settings name a pace that the worker does not keep | the settings name the pace that the worker really keeps |
| ✅ | an update does not wait for the answer to a click | a page that is still open after an update loads itself again, unless someone would lose something |
| ✅ | a time of day does not fit to the clock on the wall | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | only the English settings name a wrong pace | every code has its own text in both languages |
| ✅ | nobody on a phone learns about the hints | the menu shows how much is open, and how many hints there are |
| ✅ | a library is at its target although something is left | says how far a library is, and never 100 % while something is left |
| ✅ | whoever has to act has to click first | each state says what goes on, or why nothing does |
| ✅ | a page from the middle of an update stays open | a page that was opened in the middle of an update loads itself again as soon as that is over |
| ✅ | whoever has to sign in does not learn that the stop failed | beside the menu &gt; whoever is sent to the login by the stop learns there that it did not get through |
| ✅ | after the login, nobody remembers the failed stop | what went wrong stays beside its button, although the page looks again by itself |
| ✅ | a look that fails takes away what went wrong | what went wrong stays beside its button, although the page looks again by itself |
| ✅ | a late part of a list with another filter starts the new one again | a late part of a list with another filter does not start the new one again |
| ✅ | the focus moves to the link of another app with the same name | the same goes for the links between the apps above a list |
| ✅ | the note about a list that had to start again vanishes at once | a list that had to start again says so for a while, and then looks again by itself |
| ✅ | what went wrong is lost if its button is gone at that moment | what went wrong is not lost if its button is gone at that moment, or if someone tries to load the page again |
| ✅ | a stop that did not get through looks as if it had | beside the menu &gt; the stop is there even if nobody knows what is going on, and says whether it got through |
| ✅ | a page of a proxy counts as an answer | beside the menu &gt; a logout that did not work does not look like one |
| ✅ | an error of a proxy is shown as undefined | beside the menu &gt; an error of a proxy is put into words as well |
| ✅ | the focus moves to another app of the same name | the focus stays with the right app, even if two have the same name |
| ✅ | a list that did not get longer never looks again | a list that could not be made longer still looks again by itself |
| ✅ | a slow answer hides a stop | beside the menu &gt; a slow answer from before does not hide a stop |
| ✅ | an app that was never read promises a search | an app that was never read says so, instead of promising a search |
| ✅ | a late part of an old list keeps the new one from looking again | a part of the old list that arrives while the new one is loading changes nothing any more |
| ✅ | a break has no words | each state says what goes on, or why nothing does |
| ✅ | a failed logout looks like a logout | beside the menu &gt; a logout that did not work does not look like one |
| ✅ | what went wrong is lost if the page was filled in the meantime | what went wrong stays beside its button, although the page looks again by itself |
| ✅ | an overview that could not be loaded gives up | the overview looks again by itself, whatever it shows |
| ✅ | what someone has opened closes by itself | what someone has opened stays open while the page looks again |
| ✅ | the menu shows old numbers | the menu shows how much is open, and how many hints there are |
| ✅ | nobody sees that a limit is used up | the card also says what is left out, and how much of the limits is used up |
| ✅ | a plan looks like any other although files are missing | the calendar &gt; looks different if nothing of the plan is going to happen |
| ✅ | the calendar stands still while the page stays open | the calendar &gt; moves on at midnight, also while the page stays open |
| ✅ | the ring runs over its end | the time that is left counts down by itself, and the ring with it |
| ✅ | nobody explains the emergency stop | each state says what goes on, or why nothing does |
| ✅ | a pause looks like nothing | each state says what goes on, or why nothing does |
| ✅ | an old check hides behind a new one | the page names the oldest check, and none as long as an app was never checked |
| ✅ | the countdown forgets the limits | each state says what goes on, or why nothing does |
| ✅ | an error stays beside a switch that has worked | an error at the switch is gone once the search is off |
| ✅ | the countdown jumps back to the clock of the device after a second | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | an old page stays open after an update | a page that is still open after an update loads itself again, unless someone would lose something |
| ✅ | an update closes a question that is open | a page that is still open after an update loads itself again, unless someone would lose something |
| ✅ | an update hides what went wrong at a switch | a page that is still open after an update loads itself again, unless someone would lose something |
| ✅ | an update throws someone out of a long list | an update does not throw anyone out of a long list |
| ✅ | clocks that fit together again leave a rest behind | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | the countdown stands still | the time that is left counts down by itself, and the ring with it |
| ✅ | a slow answer moves the countdown | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | the settings name a rounded pace as if it were exact | the settings name the pace that the worker really keeps |
| ✅ | a day of the calendar has 24 hours | the calendar &gt; begins every day at midnight, also when the clocks change |
| ✅ | a new check seems to be a day old | a countdown goes by the clock of the server, and the times of day by the one in this device |
| ✅ | a card says the same thing twice | nothing is said twice in one card |
| ✅ | the stop is only one reason among others | each state says what goes on, or why nothing does |
| ✅ | what went wrong moves to another card with the same name | what went wrong stays in the right card, even if two apps have the same name |
| ✅ | an old error keeps a page that does not understand the answers | a page that does not understand the new version loads itself again, whatever went wrong before |

</details>

<details>
<summary><b>Light and dark</b>: 6 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the page asks the system for the wrong colours | without a choice, the page follows the system |
| ✅ | the page stays light when the system gets dark | without a choice, the page follows the system |
| ✅ | nobody sees which colours are chosen | the choice is made beside the menu, and stays |
| ✅ | the choice between light and dark does nothing | a choice counts more than the system, and nonsense counts as none |
| ✅ | the page is white for a moment in a dark room | every page decides about its colours before it is drawn |
| ✅ | a choice only counts after a new start | the choice is made beside the menu, and stays |

</details>

<details>
<summary><b>The way of a user</b>: 2 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | locked items count as finished | the overview adds up |
| ✅ | every check starts the lists again | all pages of a list have the same mark, until the list itself is another one |

</details>

<details>
<summary><b>The start</b>: 37 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | the web process prints what was typed | both processes together &gt; start with one command, answer only with a login and never write an API key readably |
| ✅ | open files count as fine | the start &gt; judges the rights of files |
| ✅ | a setting in small letters is ignored | the start &gt; stops at an unknown setting, so there is no hidden switch and no silent typo |
| ✅ | the secret may lie next to the keys | the start &gt; keeps the secret that opens the keys out of the data folder |
| ✅ | a link leads the secret into the data folder | the start &gt; is not fooled by links or unusual names when it looks where the secret lies |
| ✅ | others can open the login data | the start &gt; looks after the rights of its files &gt; and closes every folder, both databases and the secret to others |
| ✅ | others can read the secret | the start &gt; looks after the rights of its files &gt; and closes every folder, both databases and the secret to others |
| ✅ | a proxy of the system sees every key | the start &gt; forgets settings of the system that would show every key to a proxy or on the screen |
| ✅ | a locked folder stays behind with its secrets | the end waits until a folder can be deleted, instead of leaving secrets behind |
| ✅ | open files are only reported | the start &gt; looks after the rights of its files &gt; and does not start if that is impossible |
| ✅ | own certificates that are missing go unnoticed | the start &gt; stops if the file with own certificates is missing or holds none, because Bun would go on without a word |
| ✅ | keys from variables reach the program | the start &gt; gives each process only what it needs, and API keys from variables to none |
| ✅ | the log does not hide secrets | the log &gt; hides known secrets and keeps every event on one line |
| ✅ | a demo leaves the files of older ones behind | both processes together &gt; of the demo need nothing but the command, and an old demo that was cut off disappears |
| ✅ | two programs share one port | both processes together &gt; start with one command, answer only with a login and never write an API key readably |
| ✅ | marking text in the window holds up both processes | the start &gt; is the only one that writes to the window, because marking text there holds up everyone who does |
| ✅ | lines that nobody takes use up the memory | the start &gt; goes on to take the lines of the others while the window takes none, and leaves some out in the end |
| ✅ | the log looks complete until the next line | the start &gt; says that lines are missing even if there is no further one |
| ✅ | one failed line ends the log | the start &gt; goes on to take the lines of the others while the window takes none, and leaves some out in the end |
| ✅ | root is accepted | the start &gt; is refused for root |
| ✅ | a short form of a path becomes a folder in the project | the start &gt; takes complete paths only, because nobody replaces the short form of a home folder in them |
| ✅ | the secret may end up in the project folder | the start &gt; puts the secret into the project folder only if someone wants that |
| ✅ | unknown settings are ignored | the start &gt; stops at an unknown setting, so there is no hidden switch and no silent typo |
| ✅ | a folder like ..secret counts as outside | the start &gt; is not fooled by links or unusual names when it looks where the secret lies |
| ✅ | others can open the connections | the start &gt; looks after the rights of its files &gt; and closes every folder, both databases and the secret to others |
| ✅ | others can open the folder of the secret | the start &gt; looks after the rights of its files &gt; and closes every folder, both databases and the secret to others |
| ✅ | the secret lies in the project folder by default | the start &gt; stops if the file with own certificates is missing or holds none, because Bun would go on without a word |
| ✅ | Bun prints every request with its key | the start &gt; forgets settings of the system that would show every key to a proxy or on the screen |
| ✅ | own certificates do not reach the worker | the start &gt; gives each process only what it needs, and API keys from variables to none |
| ✅ | open to the network by default | the start &gt; listens on this computer only, unless told otherwise |
| ✅ | the web process learns where the secret is | the start &gt; gives each process only what it needs, and API keys from variables to none |
| ✅ | a typed key can blank out the log | the log &gt; always names the event, even if someone calls that a secret |
| ✅ | half a secret stays in the log | the log &gt; hides a secret that is cut off at the end of a long text |
| ✅ | a demo deletes the files of another one that is still running | both processes together &gt; of the demo need nothing but the command, and an old demo that was cut off disappears |
| ✅ | nobody learns that lines are missing | the start &gt; goes on to take the lines of the others while the window takes none, and leaves some out in the end |
| ✅ | every missing line is mentioned | the start &gt; says that lines are missing even if there is no further one |
| ✅ | a full window holds up both processes after a while | the start &gt; goes on to take the lines of the others while the window takes none, and leaves some out in the end |

</details>

<details>
<summary><b>Rules for the source code</b>: 8 mistakes</summary>

|  | Built-in mistake | Noticed by |
|---|---|---|
| ✅ | Bun reports crashes to its makers | dependencies &gt; Bun reads no stray .env file and reports nothing to its makers |
| ✅ | one more connection to the outside | connections to the outside &gt; exist in three places only |
| ✅ | titles become markup | foreign text &gt; is never turned into markup or code |
| ✅ | one more task of the apps | connections to the outside &gt; name three searches and no other task of the apps |
| ✅ | a new dependency | dependencies &gt; the running program has none |
| ✅ | the web process opens keys itself | separation &gt; the web process contains no code that can open keys |
| ✅ | a key in the repository | secrets &gt; are not in the repository |
| ✅ | one more way to change something in the apps | connections to the outside &gt; to Radarr and Sonarr can only read, except for one address |

</details>
