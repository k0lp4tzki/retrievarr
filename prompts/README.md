# All prompts of the agents

[← Start page](../README.md)

This folder holds the complete prompt of each of the 168 agents that worked on Retrievarr beside the main session. Most of them reviewed the program, some did research, translated documents or drew logos. The program itself was written by the main session, in a conversation with the owner. That conversation is not included, because it contains private details. Working papers that some prompts mention are missing too: the design of version 0.2, lists of facts and lists of changes. One helper that only looked something up in the public help pages of GitHub is left out of all lists and figures.

- **The original words.** Only lines are wrapped. Replaced are paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer, always visibly, for example as `<workspace>` or `<number>`.
- **Language:** as the agents got them, mostly English. The documents were in German until December 26, 2026, so many prompts quote German text and [old file names](../docs/development.md#old-file-names).
- **Model:** all of them ran on Claude Opus 5.6. The reasoning level is given for each agent.

## Round 1: first security review

An agent that did not write the program attacks it while it runs: login, keys, storage, network.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Security review](round-01/01-security-review.md) | `max` | 23 min | 11 min | 59 |

## Round 2: core, plan, page, documents

Four reviewers with one area each. Four others try to refute every finding.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Core](round-02/01-review-core.md) | `max` | 16 min | 9 min | 56 |
| [Review: Plan](round-02/02-review-plan.md) | `max` | 16 min | 8 min | 56 |
| [Review: Page](round-02/03-review-page.md) | `max` | 20 min | 12 min | 33 |
| [Review: Documents](round-02/04-review-documents.md) | `max` | 22 min | 9 min | 64 |
| [Doubt: Core](round-02/05-doubt-core.md) | `max` | 15 min | 7 min | 65 |
| [Doubt: Plan](round-02/06-doubt-plan.md) | `max` | 15 min | 8 min | 61 |
| [Doubt: Page](round-02/07-doubt-page.md) | `max` | 29 min | 11 min | 94 |
| [Doubt: Documents](round-02/08-doubt-documents.md) | `max` | 27 min | 13 min | 77 |

## Round 3: attacks on login, keys and read access

Three attackers, three doubters.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Attack: Login](round-03/01-attack-login.md) | `max` | 22 min | 9 min | 37 |
| [Attack: Keys](round-03/02-attack-keys.md) | `max` | 19 min | 9 min | 48 |
| [Attack: Access to the apps](round-03/03-attack-access-to-the-apps.md) | `max` | 23 min | 8 min | 54 |
| [Doubt: Keys](round-03/04-doubt-keys.md) | `max` | 20 min | 8 min | 67 |
| [Doubt: Login](round-03/05-doubt-login.md) | `max` | 27 min | 9 min | 59 |
| [Doubt: Access to the apps](round-03/06-doubt-access-to-the-apps.md) | `max` | 23 min | 6 min | 72 |

## Round 4: attacks on the improved version

Like round 3, plus the documents. The reviewer for the login was ended early.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Attack: Login](round-04/01-attack-login.md) | `max` | 6 min | 4 min | 22 |
| [Attack: Keys](round-04/02-attack-keys.md) | `max` | 24 min | 10 min | 68 |
| [Attack: Access to the apps](round-04/03-attack-access-to-the-apps.md) | `max` | 16 min | 7 min | 50 |
| [Attack: Documents](round-04/04-attack-documents.md) | `max` | 27 min | 9 min | 83 |
| [Doubt: Access to the apps](round-04/05-doubt-access-to-the-apps.md) | `max` | 20 min | 7 min | 85 |
| [Doubt: Keys](round-04/06-doubt-keys.md) | `max` | 18 min | 8 min | 64 |
| [Doubt: Documents](round-04/07-doubt-documents.md) | `max` | 21 min | 11 min | 80 |

## Round 5: all corrections checked again

Are the errors from round 4 really fixed, and did the fixes bring new ones?

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Keys](round-05/01-review-keys.md) | `max` | 25 min | 9 min | 70 |
| [Review: Access to the apps](round-05/02-review-access-to-the-apps.md) | `max` | 12 min | 6 min | 44 |
| [Review: Documents](round-05/03-review-documents.md) | `max` | 15 min | 8 min | 54 |
| [Doubt: Access to the apps](round-05/04-doubt-access-to-the-apps.md) | `max` | 10 min | 4 min | 45 |
| [Doubt: Documents](round-05/05-doubt-documents.md) | `max` | 9 min | 4 min | 44 |
| [Doubt: Keys](round-05/06-doubt-keys.md) | `max` | 20 min | 5 min | 43 |

## Research: how Radarr and Sonarr carry out search commands

Four agents read the public source code of Radarr and Sonarr, four others check every statement.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Read: Search command in Radarr](research/01-read-search-command-in-radarr.md) | `max` | 18 min | 8 min | 63 |
| [Read: Search command in Sonarr](research/02-read-search-command-in-sonarr.md) | `max` | 22 min | 8 min | 59 |
| [Read: Decisions of the apps](research/03-read-decisions-of-the-apps.md) | `max` | 28 min | 7 min | 127 |
| [Read: State of the apps](research/04-read-state-of-the-apps.md) | `max` | 21 min | 7 min | 118 |
| [Verify: Search command in Radarr](research/05-verify-search-command-in-radar.md) | `max` | 28 min | 14 min | 133 |
| [Verify: State of the apps](research/06-verify-state-of-the-apps.md) | `max` | 36 min | 13 min | 180 |
| [Verify: Search command in Sonarr](research/07-verify-search-command-in-sonar.md) | `max` | 25 min | 11 min | 125 |
| [Verify: Decisions of the apps](research/08-verify-decisions-of-the-apps.md) | `max` | 39 min | 11 min | 189 |

## Criticism of the design of version 0.2

Before a line of code is written, three critics look for errors in the design: security, behavior, usefulness.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Criticism: Security](design/01-criticism-security.md) | `max` | 21 min | 17 min | 68 |
| [Criticism: Behavior](design/02-criticism-behavior.md) | `max` | 23 min | 18 min | 59 |
| [Criticism: Usefulness](design/03-criticism-usefulness.md) | `max` | 20 min | 17 min | 56 |

## Round 6: version 0.2

Four reviewers, four second opinions, and one agent that only asks: what did nobody check?

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Searching](round-06/01-review-searching.md) | `xhigh` | 14 min | 6 min | 37 |
| [Review: Rules](round-06/02-review-rules.md) | `xhigh` | 12 min | 8 min | 56 |
| [Review: Protection](round-06/03-review-protection.md) | `xhigh` | 18 min | 5 min | 52 |
| [Review: Page](round-06/04-review-page.md) | `xhigh` | 8 min | 4 min | 32 |
| [Counter-check: Page](round-06/05-counter-check-page.md) | `xhigh` | 8 min | 2 min | 20 |
| [Counter-check: Rules](round-06/06-counter-check-rules.md) | `xhigh` | 5 min | 3 min | 19 |
| [Counter-check: Searching](round-06/07-counter-check-searching.md) | `xhigh` | 8 min | 2 min | 27 |
| [Counter-check: Protection](round-06/08-counter-check-protection.md) | `xhigh` | 18 min | 3 min | 42 |
| [What is still missing?](round-06/09-what-is-still-missing.md) | `xhigh` | 15 min | 7 min | 43 |

## Round 7: corrections from round 6

Three reviewers, three second opinions.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Searches](round-07/01-review-searches.md) | `xhigh` | 9 min | 5 min | 31 |
| [Review: Operation](round-07/02-review-operation.md) | `xhigh` | 11 min | 4 min | 38 |
| [Review: Page and texts](round-07/03-review-page-and-texts.md) | `xhigh` | 8 min | 5 min | 30 |
| [Second opinion: Page and texts](round-07/04-second-opinion-page-and-texts.md) | `xhigh` | 5 min | 2 min | 21 |
| [Second opinion: Searches](round-07/05-second-opinion-searches.md) | `xhigh` | 7 min | 1 min | 26 |
| [Second opinion: Operation](round-07/06-second-opinion-operation.md) | `xhigh` | 8 min | 1 min | 23 |

## Round 8: corrections from round 7

Three reviewers, three second opinions.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Searches](round-08/01-review-searches.md) | `xhigh` | 14 min | 6 min | 31 |
| [Review: Operation](round-08/02-review-operation.md) | `xhigh` | 8 min | 4 min | 27 |
| [Review: Page and texts](round-08/03-review-page-and-texts.md) | `xhigh` | 7 min | 4 min | 35 |
| [Second opinion: Page and texts](round-08/04-second-opinion-page-and-texts.md) | `xhigh` | 6 min | 1 min | 25 |
| [Second opinion: Operation](round-08/05-second-opinion-operation.md) | `xhigh` | 4 min | 1 min | 9 |
| [Second opinion: Searches](round-08/06-second-opinion-searches.md) | `xhigh` | 7 min | 1 min | 19 |

## Round 9: corrections from round 8

Two reviewers, two second opinions.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Vanished files](round-09/01-review-vanished-files.md) | `xhigh` | 8 min | 4 min | 16 |
| [Review: Log, page and texts](round-09/02-review-log-page-and-texts.md) | `xhigh` | 6 min | 3 min | 26 |
| [Second opinion: Log, page and texts](round-09/03-second-opinion-log-page-and-te.md) | `xhigh` | 5 min | 1 min | 13 |
| [Second opinion: Vanished files](round-09/04-second-opinion-vanished-files.md) | `xhigh` | 4 min | 1 min | 14 |

## Round 10: last corrections and this repository

Four reviewers, four second opinions: last corrections to the core, CI/CD, figures in the documentation, privacy and readability.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Core](round-10/01-review-core.md) | `xhigh` | 11 min | 4 min | 38 |
| [Review: CI/CD](round-10/02-review-ci-cd.md) | `xhigh` | 15 min | 6 min | 64 |
| [Review: Privacy and readability](round-10/03-review-privacy-and-readability.md) | `xhigh` | 8 min | 3 min | 58 |
| [Review: Figures](round-10/04-review-figures.md) | `xhigh` | 9 min | 3 min | 82 |
| [Second opinion: Privacy and readability](round-10/05-second-opinion-privacy-and-rea.md) | `xhigh` | 3 min | 2 min | 21 |
| [Second opinion: Figures](round-10/06-second-opinion-figures.md) | `xhigh` | 4 min | 1 min | 28 |
| [Second opinion: Core](round-10/07-second-opinion-core.md) | `xhigh` | 5 min | 1 min | 24 |
| [Second opinion: CI/CD](round-10/08-second-opinion-ci-cd.md) | `xhigh` | 4 min | 1 min | 26 |

## Round 11: corrections from round 10

Three reviewers, three second opinions: program and CI/CD, figures and claims, privacy.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Core](round-11/01-review-core.md) | `xhigh` | 17 min | 4 min | 52 |
| [Review: Figures](round-11/02-review-figures.md) | `xhigh` | 7 min | 3 min | 40 |
| [Review: Privacy and readability](round-11/03-review-privacy-and-readability.md) | `xhigh` | 8 min | 3 min | 64 |
| [Second opinion: Figures](round-11/04-second-opinion-figures.md) | `xhigh` | 4 min | 2 min | 27 |
| [Second opinion: Privacy and readability](round-11/05-second-opinion-privacy-and-rea.md) | `xhigh` | 3 min | 1 min | 18 |
| [Second opinion: Core](round-11/06-second-opinion-core.md) | `xhigh` | 6 min | 1 min | 24 |

## Round 12: a last look before the upload

Three reviewers, three second opinions: setup on GitHub, first run under Linux, privacy and the rights of others.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Setup on GitHub](round-12/01-review-setup-on-github.md) | `xhigh` | 11 min | 3 min | 51 |
| [Review: Running under Linux](round-12/02-review-running-under-linux.md) | `xhigh` | 35 min | 5 min | 96 |
| [Review: Privacy and readability](round-12/03-review-privacy-and-readability.md) | `xhigh` | 10 min | 2 min | 72 |
| [Second opinion: Privacy and readability](round-12/04-second-opinion-privacy-and-rea.md) | `xhigh` | 4 min | 1 min | 25 |
| [Second opinion: Setup on GitHub](round-12/05-second-opinion-setup-on-github.md) | `xhigh` | 4 min | 2 min | 24 |
| [Second opinion: Running under Linux](round-12/06-second-opinion-running-under-l.md) | `xhigh` | 9 min | 1 min | 20 |

## Round 13: corrections from round 12

Two reviewers, two second opinions: guide and texts, corrected tests.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Guide and texts](round-13/01-review-guide-and-texts.md) | `xhigh` | 8 min | 4 min | 57 |
| [Review: Tests](round-13/02-review-tests.md) | `xhigh` | 1:08 h | 5 min | 92 |
| [Second opinion: Guide and texts](round-13/03-second-opinion-guide-and-texts.md) | `xhigh` | 4 min | 2 min | 27 |
| [Second opinion: Tests](round-13/04-second-opinion-tests.md) | `xhigh` | 8 min | 1 min | 31 |

## Round 14: the English version

Three reviewers, three second opinions: texts, program and checks, figures and privacy.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: English texts](round-14/01-review-english-texts.md) | `high` | 7 min | 1 min | 46 |
| [Review: Program and checks](round-14/02-review-program-and-checks.md) | `high` | 9 min | 1 min | 31 |
| [Review: Figures](round-14/03-review-figures.md) | `high` | 7 min | 2 min | 43 |
| [Second opinion: Figures](round-14/04-second-opinion-figures.md) | `high` | 4 min | 1 min | 19 |
| [Second opinion: English texts](round-14/05-second-opinion-english-texts.md) | `high` | 1 min | 1 min | 10 |
| [Second opinion: Program and checks](round-14/06-second-opinion-program-and-che.md) | `high` | 12 min | 1 min | 24 |

## Round 15: a simulation that was made less strict

Two reviewers, two second opinions: does the simulation now hide errors, and does the program handle a changed clock correctly?

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: The loosened check](round-15/01-review-the-loosened-check.md) | `high` | 42 min | 2 min | 71 |
| [Review: A changed clock](round-15/02-review-a-changed-clock.md) | `high` | 19 min | 2 min | 23 |
| [Second opinion: A changed clock](round-15/03-second-opinion-a-changed-clock.md) | `high` | 6 min | 1 min | 14 |
| [Second opinion: The loosened check](round-15/04-second-opinion-the-loosened-ch.md) | `high` | 10 min | 1 min | 20 |

## Round 16: a larger correction that was withdrawn

Two reviewers looked at a new way to follow a changed clock. The owner ended the round early, because the case is unlikely and no matter of security. One reviewer had already finished. Its report showed that the new way broke the limits after moving the data to another computer, so it was withdrawn and never uploaded.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Core](round-16/01-review-core.md) | `medium` | 5 min | 2 min | 15 |
| [Review: Tests](round-16/02-review-tests.md) | `medium` | 6 min | 1 min | 11 |
| [Second opinion: Core](round-16/03-second-opinion-core.md) | `medium` | 1 min | 1 min | 5 |

## Research: images, containers and publishing

Three agents read documentation and source code about the Bun images, about Docker at runtime and about publishing safely. Three others check every statement.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [research:image](research-docker/01-research-image.md) | `medium` | 3 min | 1 min | 71 |
| [research:runtime](research-docker/02-research-runtime.md) | `medium` | 3 min | 1 min | 76 |
| [research:supply](research-docker/03-research-supply.md) | `medium` | 3 min | 1 min | 68 |
| [Verify: Supply chain](research-docker/04-verify-supply-chain.md) | `medium` | 2 min | 1 min | 58 |
| [Verify: Containers at runtime](research-docker/05-verify-containers-at-runtime.md) | `medium` | 2 min | 1 min | 50 |
| [Verify: The image](research-docker/06-verify-the-image.md) | `medium` | 2 min | 1 min | 52 |

## Research: containers on Unraid

One agent reads how Unraid turns a template into a container, another checks every statement.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [research:unraid](research-unraid/01-research-unraid.md) | `medium` | 4 min | 1 min | 90 |
| [Verify: Unraid](research-unraid/02-verify-unraid.md) | `medium` | 3 min | 1 min | 66 |

## Criticism of the design of the containers

Before a line of code is written, three critics look for errors in the design: separation, operation, supply chain. Three others check their findings.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Separation](design-containers/01-review-separation.md) | `medium` | 3 min | 2 min | 17 |
| [Review: Operation](design-containers/02-review-operation.md) | `medium` | 3 min | 1 min | 26 |
| [Review: Supply chain](design-containers/03-review-supply-chain.md) | `medium` | 3 min | 1 min | 25 |
| [Second opinion: Supply chain](design-containers/04-second-opinion-supply-chain.md) | `medium` | 2 min | 1 min | 17 |
| [Second opinion: Operation](design-containers/05-second-opinion-operation.md) | `medium` | 2 min | 1 min | 14 |
| [Second opinion: Separation](design-containers/06-second-opinion-separation.md) | `medium` | 1 min | 1 min | 10 |

## Round 17: version 0.3 with its containers

Three reviewers, three second opinions: the program in a container, whether it would run on real Docker, and the workflows on GitHub.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Program and checks](round-17/01-review-program-and-checks.md) | `medium` | 6 min | 2 min | 24 |
| [Review: On real Docker](round-17/02-review-on-real-docker.md) | `medium` | 9 min | 3 min | 36 |
| [Review: Workflows](round-17/03-review-workflows.md) | `medium` | 5 min | 2 min | 47 |
| [Second opinion: Workflows](round-17/04-second-opinion-workflows.md) | `medium` | 2 min | 1 min | 11 |
| [Second opinion: Program and checks](round-17/05-second-opinion-program-and-che.md) | `medium` | 2 min | 1 min | 6 |
| [Second opinion: On real Docker](round-17/06-second-opinion-on-real-docker.md) | `medium` | 2 min | 1 min | 13 |

## Round 18: corrections from round 17

Two reviewers, two second opinions: the corrections, and the release with the documents.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Corrections](round-18/01-review-corrections.md) | `medium` | 4 min | 2 min | 28 |
| [Review: Release and documents](round-18/02-review-release-and-documents.md) | `medium` | 4 min | 2 min | 35 |
| [Second opinion: Corrections](round-18/03-second-opinion-corrections.md) | `medium` | 1 min | 1 min | 3 |
| [Second opinion: Release and documents](round-18/04-second-opinion-release-and-doc.md) | `medium` | 1 min | 1 min | 8 |

## Round 19: version 0.4 with its new overview

Four reviewers, four second opinions: what the page says and when, the numbers behind it, look and wording, and the tests.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Page](round-19/01-review-page.md) | `xhigh` | 16:48 h | 4 min | 51 |
| [Review: Figures from the worker](round-19/02-review-figures-from-the-worker.md) | `xhigh` | 16:45 h | 2 min | 32 |
| [Review: Look and wording](round-19/03-review-look-and-wording.md) | `xhigh` | 16:42 h | 2 min | 42 |
| [Review: Tests](round-19/04-review-tests.md) | `xhigh` | 17:09 h | 4 min | 54 |
| [Second opinion: Look and wording](round-19/05-second-opinion-look-and-wordin.md) | `xhigh` | 4 min | 1 min | 25 |
| [Second opinion: Figures from the worker](round-19/06-second-opinion-figures-from-th.md) | `xhigh` | 4 min | 1 min | 17 |
| [Second opinion: Page](round-19/07-second-opinion-page.md) | `xhigh` | 7 min | 2 min | 22 |
| [Second opinion: Tests](round-19/08-second-opinion-tests.md) | `xhigh` | 11 min | 1 min | 27 |

## Round 20: corrections from round 19

Three reviewers, three second opinions: page, worker and tests.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Page](round-20/01-review-page.md) | `xhigh` | 9 min | 4 min | 41 |
| [Review: Worker](round-20/02-review-worker.md) | `xhigh` | 19 min | 4 min | 36 |
| [Review: Tests](round-20/03-review-tests.md) | `xhigh` | 28 min | 3 min | 56 |
| [Second opinion: Page](round-20/04-second-opinion-page.md) | `xhigh` | 4 min | 2 min | 15 |
| [Second opinion: Worker](round-20/05-second-opinion-worker.md) | `xhigh` | 5 min | 1 min | 16 |
| [Second opinion: Tests](round-20/06-second-opinion-tests.md) | `xhigh` | 11 min | 1 min | 33 |

## Round 21: corrections from round 20

Two reviewers, two second opinions: page and worker, each with its tests.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Page](round-21/01-review-page.md) | `xhigh` | 21 min | 4 min | 34 |
| [Review: Worker](round-21/02-review-worker.md) | `xhigh` | 16 min | 3 min | 31 |
| [Second opinion: Worker](round-21/03-second-opinion-worker.md) | `xhigh` | 3 min | 1 min | 9 |
| [Second opinion: Page](round-21/04-second-opinion-page.md) | `xhigh` | 1:43 h | 1 min | 25 |

## Round 22: one place for the version of Bun

Three reviewers, three second opinions: protection against an exchanged Bun, Linux and Windows on GitHub, and the tests with the texts.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Supply chain](round-22/01-review-supply-chain.md) | `xhigh` | 6 min | 3 min | 24 |
| [Review: Linux and Windows](round-22/02-review-linux-and-windows.md) | `xhigh` | 8 min | 2 min | 34 |
| [Review: Tests and texts](round-22/03-review-tests-and-texts.md) | `xhigh` | 8 min | 2 min | 29 |
| [Second opinion: Supply chain](round-22/04-second-opinion-supply-chain.md) | `xhigh` | 2 min | 1 min | 11 |
| [Second opinion: Linux and Windows](round-22/05-second-opinion-linux-and-windo.md) | `xhigh` | 4 min | 1 min | 18 |
| [Second opinion: Tests and texts](round-22/06-second-opinion-tests-and-texts.md) | `xhigh` | 3 min | 1 min | 16 |

## Round 23: corrections from round 22

Two reviewers, two second opinions: the step that was built anew with its comparison with the image, and the tests with the goal.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Step and image](round-23/01-review-step-and-image.md) | `xhigh` | 7 min | 4 min | 26 |
| [Review: Tests and goal](round-23/02-review-tests-and-goal.md) | `xhigh` | 7 min | 3 min | 29 |
| [Second opinion: Step and image](round-23/03-second-opinion-step-and-image.md) | `xhigh` | 3 min | 1 min | 15 |
| [Second opinion: Tests and goal](round-23/04-second-opinion-tests-and-goal.md) | `xhigh` | 6 min | 2 min | 29 |

## Round 24: the distance between searches in the settings

Two reviewers, two second opinions: the settings page with its tests, and whether everything that is claimed about the distance is true.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Review: Settings page](round-24/01-review-settings-page.md) | `xhigh` | 8 min | 2 min | 41 |
| [Review: Claims and clock](round-24/02-review-claims-and-clock.md) | `xhigh` | 26 min | 3 min | 33 |
| [Second opinion: Settings page](round-24/03-second-opinion-settings-page.md) | `xhigh` | 6 min | 1 min | 23 |
| [Second opinion: Claims and clock](round-24/04-second-opinion-claims-and-cloc.md) | `xhigh` | 3 min | 1 min | 12 |

## Logo: four drafts and a verdict

Four agents each draw a logo in a different direction, a fifth judges them side by side. The owner decides.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Draft: Monogram](logo/01-draft-monogram.md) | `xhigh` | 4 min | 2 min | 25 |
| [Draft: Stack](logo/02-draft-stack.md) | `xhigh` | 4 min | 2 min | 22 |
| [Draft: Search again](logo/03-draft-search-again.md) | `xhigh` | 5 min | 2 min | 27 |
| [Draft: Radar ring](logo/04-draft-radar-ring.md) | `xhigh` | 4 min | 2 min | 21 |
| [Verdict](logo/05-verdict.md) | `high` | 2 min | 1 min | 9 |

## Translation of the documents into English

Three agents translate the long documents, three others compare every sentence with the German original.

| Agent | Level | Runtime | Thinking time | Tool calls |
|---|---|--:|--:|--:|
| [Translate: Guide and texts](translation/01-translate-guide-and-texts.md) | `high` | 2 min | 1 min | 19 |
| [Translate: Concept](translation/02-translate-concept.md) | `high` | 1 min | 1 min | 17 |
| [Translate: Security concept](translation/03-translate-security-concept.md) | `high` | 3 min | 1 min | 23 |
| [Compare: Concept](translation/04-compare-concept.md) | `high` | 1 min | 1 min | 12 |
| [Compare: Guide and texts](translation/05-compare-guide-and-texts.md) | `high` | 1 min | 1 min | 11 |
| [Compare: Security concept](translation/06-compare-security-concept.md) | `high` | 2 min | 1 min | 11 |
