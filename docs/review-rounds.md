# Review rounds

[← Start page](../README.md)

24 rounds, 132 agents, **441 findings**. 424 of them were justified: 7 high, 80 medium, 337 low. The second opinion rejected 17. Two medium findings from round 6 and the 12 from round 1 were not checked by a second agent. They were accepted as justified.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/images/findings-dark.svg">
  <img alt="Round 1: 12 findings, Round 2: 73 findings, Round 3: 33 findings, Round 4: 32 findings, Round 5: 13 findings, Round 6: 26 findings, Round 7: 18 findings, Round 8: 10 findings, Round 9: 6 findings, Round 10: 38 findings, Round 11: 17 findings, Round 12: 17 findings, Round 13: 15 findings, Round 14: 19 findings, Round 15: 12 findings, Round 16: 6 findings, Round 17: 17 findings, Round 18: 7 findings, Round 19: 26 findings, Round 20: 13 findings, Round 21: 4 findings, Round 22: 10 findings, Round 23: 12 findings, Round 24: 5 findings" src="../docs/images/findings-light.svg" width="100%">
</picture>

## How a round went

1. **Fresh eyes.** Every agent starts without a memory of the development. It gets a copy of the program and a [prompt](../prompts/README.md), from round 4 on often also the list of changes or corrections. From round 8 on, findings of earlier rounds were added, and the last agent of round 6 knew the results of the others.
2. **Proving instead of claiming.** It has to back up every suspicion, if possible with the running program, otherwise with the source code, and note what else it tried without a result.
3. **Doubting.** From round 2 on, a second agent tries to refute almost every finding.
4. **Fixing.** The main session fixes what is justified. For errors in the program, a test and an entry in the [mutation tests](mutation-tests.md) are usually added.
5. **From the start.** The next round checks the corrections, because they contain errors too. Two exceptions: the [login](security-review.md#what-was-not-checked), and the corrections from round 24, which only the tests and the main session have checked.

Every justified finding was fixed or, where that is not possible, documented as a [known limit](../SECURITY-CONCEPT.md#11-state-of-version-04).

## The rounds

| Round | Version | Agents | Findings | Justified | Duration | Report |
|---|---|--:|--:|--:|--:|---|
| **1** Security review | 0.1 | 1 | 12 | 12 | 23 min | [read](reports/round-01.md) |
| **2** Core, plan, page, documents | 0.1 | 8 | 73 | 68 | 49 min | [read](reports/round-02.md) |
| **3** Attacks on login, keys, access | 0.1 | 6 | 33 | 30 | 49 min | [read](reports/round-03.md) |
| **4** Attacks on the improved version | 0.1 | 7 | 32 | 32 | 48 min | [read](reports/round-04.md) |
| **5** Corrections checked again | 0.1 | 6 | 13 | 12 | 45 min | [read](reports/round-05.md) |
| *Research on the search commands* | 0.2 | 8 | 146 statements | – | 1:06 h | [read](reports/research.md) |
| *Criticism of the design of 0.2* | 0.2 | 3 | 36 objections | – | 23 min | [read](reports/design.md) |
| **6** Version 0.2 | 0.2 | 9 | 26 | 26 | 51 min | [read](reports/round-06.md) |
| **7** Corrections from round 6 | 0.2 | 6 | 18 | 18 | 19 min | [read](reports/round-07.md) |
| **8** Corrections from round 7 | 0.2 | 6 | 10 | 10 | 21 min | [read](reports/round-08.md) |
| **9** Corrections from round 8 | 0.2 | 4 | 6 | 6 | 12 min | [read](reports/round-09.md) |
| **10** Last corrections, repository | 0.2 | 8 | 38 | 36 | 18 min | [read](reports/round-10.md) |
| **11** Corrections from round 10 | 0.2 | 6 | 17 | 17 | 23 min | [read](reports/round-11.md) |
| **12** Before the upload | 0.2 | 6 | 17 | 14 | 43 min | [read](reports/round-12.md) |
| **13** Corrections from round 12 | 0.2 | 4 | 15 | 15 | 1:16 h | [read](reports/round-13.md) |
| **14** English version | 0.2 | 6 | 19 | 19 | 21 min | [read](reports/round-14.md) |
| **15** Loosened simulation | 0.2 | 4 | 12 | 12 | 52 min | [read](reports/round-15.md) |
| **16** Withdrawn correction | 0.2 | 3 | 6 | 6 | 6 min | [read](reports/round-16.md) |
| *Research on Docker* | 0.3 | 6 | 126 statements | – | 5 min | [read](reports/research-docker.md) |
| *Research on Unraid* | 0.3 | 2 | 41 statements | – | 7 min | [read](reports/research-unraid.md) |
| *Criticism of the containers* | 0.3 | 6 | 33 objections | – | 6 min | [read](reports/design-containers.md) |
| **17** Version 0.3, containers | 0.3 | 6 | 17 | 17 | 10 min | [read](reports/round-17.md) |
| **18** Corrections from round 17 | 0.3 | 4 | 7 | 7 | 6 min | [read](reports/round-18.md) |
| **19** Version 0.4, new overview | 0.4 | 8 | 26 | 26 | 17:20 h | [read](reports/round-19.md) |
| **20** Corrections from round 19 | 0.4 | 6 | 13 | 13 | 39 min | [read](reports/round-20.md) |
| **21** Corrections from round 20 | 0.4 | 4 | 4 | 4 | 2:03 h | [read](reports/round-21.md) |
| **22** One place for Bun | 0.4 | 6 | 10 | 9 | 11 min | [read](reports/round-22.md) |
| **23** Corrections from round 22 | 0.4 | 4 | 12 | 10 | 13 min | [read](reports/round-23.md) |
| **24** Distance in the settings | 0.4 | 4 | 5 | 5 | 29 min | [read](reports/round-24.md) |
| *Logo* | 0.2 | 5 | – | – | 6 min | [prompts](../prompts/README.md) |
| *Translation into English* | 0.2 | 6 | – | – | 5 min | [prompts](../prompts/README.md) |

Research, design, logo and translation are not review rounds in the strict sense: the research clarified how Radarr and Sonarr carry out search commands and how Docker and Unraid treat containers, the designs were criticized before anything was programmed, and the other two concern this repository.

## What was found

All 87 findings of high and medium severity in short. The 337 low ones are in the reports.

### Round 1

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | An input that passed when it was saved did not fit into the answer. After that, the page stayed unusable. | Input and output use the same check. |
| medium | A single crafted media file took down the start page for all apps. | Lists are cut to the allowed length, and an error affects only the app it comes from. |
| medium | A hostile app took down the worker and could no longer be removed on the page. | Fixed upper limits for items, bytes and time. |
| medium | After a connection was deleted, its check kept running and sent the old key. | Deleting ends a running check at once. |
| medium | A stranger could lock the owner out with wrong passwords. | Known addresses keep their own attempts, and the setup code is never held up. |
| medium | A flood of entries could empty the event list. | Every kind of entry has its own space, and everything is in the log as well. |
| medium | A stolen session could be used to explore the home network. | At most ten failed attempts in ten minutes, each of them in the event list. |

### Round 2

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | A hint claimed that an audio track was missing, although only its language tag was. | Without a language tag, nothing is claimed. |
| medium | Older versions of the apps leave files out of their answers. The page then said that everything was on target. | There are minimum versions, older ones are refused. |
| medium | Files for which no app ever accepts a replacement stayed in the plan for ever. | They count as "No upgrade possible" and are explained under "Hints". |
| medium | The same cause, found independently in the plan. | Minimum versions. |
| medium | Specials were planned as one search, but Sonarr turns that into one per episode. | They are planned and counted one by one. |
| medium | The form recommended a key file as "safer" without saying that the key lies there in plain text. | This way no longer exists. |
| medium | After connecting the first app, nothing seemed to happen. | It appears at once. |
| medium | An app that had never been checked got the message that nothing was unusual. | Without a result, none is claimed. |
| medium | Pages stayed on "No result yet" after the check had finished. | They refresh themselves. |
| medium | The label "Resolution too low" was often wrong. | It is now called "Quality too low". |
| medium | The reset command could hit the wrong folder and still report success. | It names the folder and stops if there never was an account in it. |
| medium | The instructions for HTTPS failed because of a default setting of nginx. | The guide names the lines that are needed, and the error message names the right cause. |

### Round 3

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | Requests from other addresses lifted the block on an address. | Attempts that are turned away do not count and push out no block. |
| medium | Aborted logins filled the log without a limit. | An aborted request no longer writes a line to the log. |
| medium | A stolen copy of the session survived a new password. | A new password ends all sessions, including copies of your own. |
| medium | Nowhere did it say that with `http://` the key travels through the network unencrypted. | Guide and security concept say it clearly. |
| medium | Titles that are slow to compare held up the worker for minutes. | Titles are shortened and simplified before they are sorted. |
| medium | Shortened texts kept the whole original in memory. | Only the shortened part remains. |

### Round 4

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | A correction from round 3 revealed in an error message whether a part of the stored key was right. With a stolen login and a few known characters, the rest could be guessed step by step. | The stored key is only recognized as a whole. |
| medium | A second start on the same port was not refused. The demo could show the real program that way. | The second start stops. |
| medium | A hostile Sonarr could occupy several gigabytes of memory. | Every episode is evaluated while it is read, and one upper limit applies to all lists together. |
| medium | The guide recommended HTTPS but did not mention that self-made certificates are refused. | It explains how to add your own certificates. |

### Round 6

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | A single failed read from the database ended the whole program. | It becomes a pause. |
| medium | Short seasons that are missing completely were searched episode by episode. Sonarr rejects season packs in that case. | If everything is missing, the whole season is searched from two episodes on. |
| medium | After a change of the language in the profile, the waiting times did not start again. | Every change of the profile that allows other releases counts. |
| **high** | With a full disk, the emergency stop failed. | It takes effect in memory at once and is stored as soon as that is possible again. |
| medium | The message that the emergency stop did not get through disappeared by itself after seconds. | It stays, even across a new login. |
| medium | After a disk had been missing, the page recommended something that could not help yet. | It names the step in Radarr or Sonarr first. |
| medium | The page claimed that there was no recycling bin, although one had just been set up. | Page and guide name the click on "Check now" that is needed. |
| medium | An overview left open stopped looking for news and showed outdated information. | It looks regularly for as long as it is visible. |
| medium | If the folder for temporary files was tidied up, the emergency stop no longer reached the worker. | The connection restores itself within a minute. |
| medium | On Windows, selected text in the console window halted the whole program. | Only the start process writes to the window. Page and searches keep running. |

### Round 7

| Severity | What was wrong | How it is today |
|---|---|---|
| **high** | Vanished files were searched for up to six hours before anyone noticed. | If a file is missing at the last look before a search, the whole library is checked first. |
| medium | On Windows, selected text in the console window still halted the worker once 64 KB of log had piled up, and the emergency stop did not get through. | Excess lines are left out and reported. Measured: 1500 of 1500 requests answered, 992 before. |
| medium | Any answer with status 200 counted as a success of the emergency stop, even that of a proxy. | Only Retrievarr itself can confirm it. |

### Round 8

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | With a full disk, the login page recommended an emergency stop that nobody can reach from there. | It says that you have to end the program. |

### Round 10

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | The prepared check of the workflows would always have failed on GitHub because of a line that `actionlint` objects to. | The line was rewritten. The job passed in the first run on GitHub. |
| medium | The same job would also always have failed because of `zizmor`, which reported every building block of the project itself. | This one rule is switched off, with a reason. |
| medium | The documentation promised a checksum for every program that is downloaded. Bun of all things came without one. | Bun, too, is downloaded in a fixed version and with a checksum. |
| medium | A list of unsuccessful attacks contained three that had partly succeeded at first. | They are marked. |
| medium | The documentation claimed that every agent got only a copy of the program and a prompt. Many got more. | It says what else they got. |
| medium | A report still contained figures from the real library of the owner. | They are removed and the places are marked. The number that a test used is invented today, too. |
| medium | The start page promised that every prompt is open. The conversation with the main session is not. | It says what is not published, and why. |

### Round 11

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | On Windows, the checks on GitHub would always have failed: the program `unzip`, which was to unpack Bun, is currently missing there. | On Windows, its own `tar` does this. |
| medium | The start page named only the conversation with the main session as unpublished. The design of 0.2 and other working papers are missing as well. | It names both. |

### Round 12

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | In a private repository, the checks never turn completely green with a free account, because GitHub does not allow CodeQL there. This was not mentioned anywhere. | The instructions name the jobs that stay red in that case. |
| medium | Nobody warned that making the repository public also reveals old commits, logs and the e-mail address in the commits. | The instructions say so before the first commit and before the change. |
| medium | Several tests had such tight time limits that they could fail by chance on a small computer with two processors, although the program works correctly. | The limits are wider, and two tests wait for the state instead of the clock. |
| medium | The security concept promised the merge protection as soon as the repository is on GitHub. It needs the setup first. | The sentence is corrected, and the statements about the first run now give its real result. |

### Round 13

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | The instructions for the upload gave the commands for the sender before there was a local repository. After a fresh start, the real e-mail address could have ended up in the commit unnoticed. | All commands are in the right order, and the sender is shown before the upload. |

### Round 14

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | The correction for CodeQL was incomplete. Whether others can read the file with the secret was still checked by its name, although the page claimed otherwise. | The rights are now checked on the opened file, too. A test exchanges the file in the middle of the check. |
| medium | The same error, found by a second reviewer independently. | See the row above. |
| medium | New sentences allowed a conclusion about a private detail of the owner. | They are removed before the upload. |

### Round 15

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | With a clock that had been wrong, was set right and then set back again, a restart gave a second daily limit. | The noted time is deleted as soon as the date is right again. |
| medium | The simulation repeated this error of the program and so could not see it. | It follows the corrected rule. |
| **high** | The same error, found by a second reviewer independently. | See the rows above. |
| **high** | If the clock is set forward and the program is restarted, one more daily limit is possible. The documents promised otherwise. | Not fixed, because it needs a wrong clock at exactly the wrong moment. It is a [known limit](../SECURITY-CONCEPT.md). |
| medium | What was just in the queue, or searched by the app itself, could be searched at once. | Not fixed, because it needs a wrong clock at exactly the wrong moment. It is a [known limit](../SECURITY-CONCEPT.md). |

### Round 16

| Severity | What was wrong | How it is today |
|---|---|---|
| **high** | The new way took another computer for a changed clock and forgot the limits. | The new way was withdrawn before any upload. |
| medium | The new way could take a restart of the computer for a changed clock. | Withdrawn. |
| medium | With the new way, time switched off could have been added to all waiting times. | Withdrawn. |
| medium | The new way did not cover every change of the clock, although the documents said so. | Withdrawn, and the known limits are described. |

### Round 17

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | If the rights of the folder between the two containers changed, the worker went on searching although the emergency stop could no longer reach it. | The worker checks this folder every minute and ends if the page could not get through. |
| medium | A worker started without its group searched, but could not be reached by the page and its emergency stop. | User and group have to be right, otherwise it does not start. |
| medium | If someone had entered the wrong folder, such as the whole appdata, the suggested command would have taken it away from all other containers. | A folder with foreign things in it is recognized as the wrong one. The command touches only the folder itself and the own files. |
| medium | A check of the finished image looked at an old state of health and could not fail. | It asks the worker itself. |
| medium | A check of the finished image was content with a message, without looking whether the worker really ended. | It counts whether Docker had to start it again. |
| medium | Docker names a missing version differently than expected. Every release after the first one would have stopped. | The workflow asks the registry itself and decides by its answer. |

### Round 18

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | The guide named an address for the reverse proxy that is never right in a container. All visitors would have counted as one, and wrong passwords from anyone could have held up the owner. | The guide says how to find the right address. |

### Round 19

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | While the page was waiting, the date of the next search moved by a few thousandths of a second with every look. So the whole page was built again every ten seconds. | The date stays the same as long as nothing changes, and the page redraws only what is different. |
| medium | The countdown ran towards a search that was not going to come, or named a day in the future although something was due at once. | It follows what is due and what holds it up, and the page names the reason. |
| medium | New releases that become due earlier were missing in the countdown. | The worker looks ahead in its plan and names the moment when something is due again. |
| medium | In a narrow window, the boxes for the limits shrank to nothing and titles broke in the middle of a word. | The columns move below each other in time. |
| medium | If the calendar had never shown a search that was really done, no test would have noticed. | A test compares the bars with the searches, and the mistake is one of the mutation tests. |

### Round 20

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | A new test counted from the start of its file. On a computer about three times slower, it would have failed although the program works correctly. | It has a clock of its own that starts at the right moment. |

### Round 21

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | A new test failed by chance in some runs, because half a thousandth of a second decided whether something was two or three days ago. | The test keeps away from this edge, and the page leaves no rest behind when both clocks agree again. After that, 30 of 30 runs passed, in five time zones. |

### Round 22

| Severity | What was wrong | How it is today |
|---|---|---|
| **high** | The version of Bun stood in one place only, but the list of the mutation tests still held the old checksum. Every update that Dependabot suggests would have failed as before. | The list no longer contains checksums from the `Dockerfile`, and a test makes sure of that. |
| **high** | The same error, found by a second reviewer independently. | See the row above. |

### Round 23

| Severity | What was wrong | How it is today |
|---|---|---|
| medium | The Bun in the image was compared with the signed one only after the image was built. A foreign Bun would have run during the build and could have hidden itself. | Both files are compared before the build, by the tools of the system and before either of them runs. |
| medium | The same error, found by a second reviewer independently. | See the row above. |

## What was rejected

Reviewers make mistakes, too. These findings did not stand up to the second opinion:

| Round | Finding, word for word |
|---|---|
| 2 | [After one reason runs out, the shares of the remaining ones are off for up to 11 searches](reports/round-02.md) |
| 2 | [A season with more than 2000 open episodes shows two different numbers in one row](reports/round-02.md) |
| 2 | ['Öffentlich sind nur …' leaves out the setup](reports/round-02.md) |
| 2 | [The list 'Bekannte Grenzen' omits that version 0.1 has no containers and no separate users](reports/round-02.md) |
| 2 | [Some later functions are described as present and assigned to no version](reports/round-02.md) |
| 3 | [If the worker is started directly, BUN\_CONFIG\_VERBOSE\_FETCH writes the key readably into its output](reports/round-03.md) |
| 3 | [A new name given in the meantime is overwritten by a late answer](reports/round-03.md) |
| 3 | [Whoever is signed in can blank words in the worker's log by entering them as an API key](reports/round-03.md) |
| 5 | [Closing the window can still cut the worker off: the 1.5 seconds only work for Ctrl+C](reports/round-05.md) |
| 10 | [The timeline and the raw data show when the owner slept and, to the millisecond, when they wrote.](reports/round-10.md) |
| 10 | [A few remarks about the owner and their computer have remained in prompts and reports.](reports/round-10.md) |
| 12 | [The project's own condition for a public beta cannot be met before the repository is public.](reports/round-12.md) |
| 12 | [package.json allows version 3 of the AGPL only, while three pages just say "AGPL-3.0".](reports/round-12.md) |
| 12 | [No page says that Retrievarr does not belong to Radarr, Sonarr or Huntarr.](reports/round-12.md) |
| 22 | [Pull request 5 does not bring itself up to date after the merge, and running its checks again does not help](reports/round-22.md) |
| 23 | [docs/ci.md still describes the old way in two places, and one of them is a promise about security that is no longer true](reports/round-23.md) |
| 23 | [A stray apostrophe stands at the end of the new section](reports/round-23.md) |
