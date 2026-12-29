# Development

[← Start page](../README.md)

Retrievarr was made between Dec 25, 21:34 and Dec 29, 09:52 (time in Germany, December 2026). A human set the goal, the rules and the approvals. Claude planned, wrote and tested, and 168 other agents reviewed, researched, translated and drew.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/images/timeline-dark.svg">
  <img alt="Timeline from Dec 25, 21:34 to Dec 29, 09:52." src="../docs/images/timeline-light.svg" width="100%">
</picture>

## Totals

|  | Main session | 168 agents | Together |
|---|--:|--:|--:|
| Runtime | 23:00 h | 98:41 h | **121:40 h** |
| of which thinking time (reasoning) | 3:42 h | 10:13 h | **13:55 h** |
| Answers of the model | 1,832 | 2,998 | 4,830 |
| Tool calls | 2,856 | 6,890 | 9,746 |
| Tokens for thinking | 1.53 million | 4.35 million | 5.88 million |
| Output tokens, including thinking | 3.70 million | 7.84 million | 12 million |
| Input tokens, including the cache | 503 million | 584 million | 1,088 million |

**By the clock**, 84:18 h passed. Without the breaks in which nobody worked, 47:18 h remain. The runtimes above are longer, because several agents ran at the same time.

## Model and reasoning level

Everything was made with a single model, **Claude Opus 5.6** (`claude-opus-5-6`). The reasoning level determines how thoroughly it thinks. `max` is the highest level, followed by `xhigh` and `high`. In the main session it changed like this:

| Period | Level | Answers | Work in this time |
|---|---|--:|---|
| Dec 25, 21:34 to Dec 25, 21:48 | `xhigh` | 20 | Concept |
| Dec 25, 21:54 to Dec 26, 11:43 | `max` | 616 | Version 0.1, its five review rounds, research, design and building of version 0.2 |
| Dec 26, 11:43 to Dec 26, 21:26 | `xhigh` | 515 | Review rounds 6 to 13, corrections, tests, documentation, upload to GitHub, start of logo and translation |
| Dec 26, 21:26 to Dec 27, 00:04 | `high` | 125 | Rest of the translation into English, review round 14 and its corrections |
| Dec 27, 00:10 to Dec 27, 17:15 | `medium` | 242 | Rounds 15 to 18, the later uploads, logo, and version 0.3 with its containers |
| Dec 27, 17:16 to Dec 29, 09:52 | `xhigh` | 314 | Version 0.4 with its new overview, and its review rounds |

Agents took over the level that was set in the session. It is given for each one. At two points the records overlap. The first four agents of round 6 already ran with `xhigh` from 11:38, while the main session still reports `max` until 11:43. The verdict on the logo and the six agents for the translation already ran with `high` from 21:23, while the main session still reports `xhigh` until 21:26. The change probably did not apply yet to the answer it was working on.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/images/thinking-time-dark.svg">
  <img alt="Runtime and thinking time of the main session and the review rounds." src="../docs/images/thinking-time-light.svg" width="100%">
</picture>

## Every agent

A click on the name opens the complete prompt.

<details>
<summary><b>Round 1: first security review</b>: 1 agent, 0:23 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Security review](../prompts/round-01/01-security-review.md) | `max` | Dec 25, 22:43 | 23 min | 11 min | 27 | 59 | 107,804 |

</details>

<details>
<summary><b>Round 2: core, plan, page, documents</b>: 8 agents, 2:40 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Core](../prompts/round-02/01-review-core.md) | `max` | Dec 25, 22:56 | 16 min | 9 min | 17 | 56 | 106,558 |
| [Review: Plan](../prompts/round-02/02-review-plan.md) | `max` | Dec 25, 22:56 | 16 min | 8 min | 22 | 56 | 105,261 |
| [Review: Page](../prompts/round-02/03-review-page.md) | `max` | Dec 25, 22:56 | 20 min | 12 min | 15 | 33 | 119,419 |
| [Review: Documents](../prompts/round-02/04-review-documents.md) | `max` | Dec 25, 22:56 | 22 min | 9 min | 26 | 64 | 111,205 |
| [Doubt: Core](../prompts/round-02/05-doubt-core.md) | `max` | Dec 25, 23:12 | 15 min | 7 min | 25 | 65 | 87,515 |
| [Doubt: Plan](../prompts/round-02/06-doubt-plan.md) | `max` | Dec 25, 23:12 | 15 min | 8 min | 34 | 61 | 95,727 |
| [Doubt: Page](../prompts/round-02/07-doubt-page.md) | `max` | Dec 25, 23:16 | 29 min | 11 min | 54 | 94 | 149,419 |
| [Doubt: Documents](../prompts/round-02/08-doubt-documents.md) | `max` | Dec 25, 23:18 | 27 min | 13 min | 41 | 77 | 143,651 |

</details>

<details>
<summary><b>Round 3: attacks on login, keys and read access</b>: 6 agents, 2:13 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Attack: Login](../prompts/round-03/01-attack-login.md) | `max` | Dec 25, 23:23 | 22 min | 9 min | 18 | 37 | 100,141 |
| [Attack: Keys](../prompts/round-03/02-attack-keys.md) | `max` | Dec 25, 23:23 | 19 min | 9 min | 25 | 48 | 108,938 |
| [Attack: Access to the apps](../prompts/round-03/03-attack-access-to-the-apps.md) | `max` | Dec 25, 23:23 | 23 min | 8 min | 26 | 54 | 102,081 |
| [Doubt: Keys](../prompts/round-03/04-doubt-keys.md) | `max` | Dec 25, 23:42 | 20 min | 8 min | 33 | 67 | 97,686 |
| [Doubt: Login](../prompts/round-03/05-doubt-login.md) | `max` | Dec 25, 23:46 | 27 min | 9 min | 24 | 59 | 94,122 |
| [Doubt: Access to the apps](../prompts/round-03/06-doubt-access-to-the-apps.md) | `max` | Dec 25, 23:46 | 23 min | 6 min | 38 | 72 | 82,129 |

</details>

<details>
<summary><b>Round 4: attacks on the improved version</b>: 7 agents, 2:13 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Attack: Login](../prompts/round-04/01-attack-login.md) | `max` | Dec 26, 00:38 | 6 min | 4 min | 7 | 22 | 32,775 |
| [Attack: Keys](../prompts/round-04/02-attack-keys.md) | `max` | Dec 26, 00:38 | 24 min | 10 min | 30 | 68 | 117,800 |
| [Attack: Access to the apps](../prompts/round-04/03-attack-access-to-the-apps.md) | `max` | Dec 26, 00:38 | 16 min | 7 min | 22 | 50 | 84,448 |
| [Attack: Documents](../prompts/round-04/04-attack-documents.md) | `max` | Dec 26, 00:38 | 27 min | 9 min | 36 | 83 | 116,248 |
| [Doubt: Access to the apps](../prompts/round-04/05-doubt-access-to-the-apps.md) | `max` | Dec 26, 00:54 | 20 min | 7 min | 36 | 85 | 92,090 |
| [Doubt: Keys](../prompts/round-04/06-doubt-keys.md) | `max` | Dec 26, 01:02 | 18 min | 8 min | 33 | 64 | 90,667 |
| [Doubt: Documents](../prompts/round-04/07-doubt-documents.md) | `max` | Dec 26, 01:06 | 21 min | 11 min | 42 | 80 | 122,923 |

</details>

<details>
<summary><b>Round 5: all corrections checked again</b>: 6 agents, 1:31 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Keys](../prompts/round-05/01-review-keys.md) | `max` | Dec 26, 01:53 | 25 min | 9 min | 40 | 70 | 107,223 |
| [Review: Access to the apps](../prompts/round-05/02-review-access-to-the-apps.md) | `max` | Dec 26, 01:53 | 12 min | 6 min | 21 | 44 | 71,077 |
| [Review: Documents](../prompts/round-05/03-review-documents.md) | `max` | Dec 26, 01:53 | 15 min | 8 min | 26 | 54 | 93,305 |
| [Doubt: Access to the apps](../prompts/round-05/04-doubt-access-to-the-apps.md) | `max` | Dec 26, 02:05 | 10 min | 4 min | 19 | 45 | 46,915 |
| [Doubt: Documents](../prompts/round-05/05-doubt-documents.md) | `max` | Dec 26, 02:08 | 9 min | 4 min | 24 | 44 | 58,727 |
| [Doubt: Keys](../prompts/round-05/06-doubt-keys.md) | `max` | Dec 26, 02:18 | 20 min | 5 min | 27 | 43 | 64,595 |

</details>

<details>
<summary><b>Research: how Radarr and Sonarr carry out search commands</b>: 8 agents, 3:37 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Read: Search command in Radarr](../prompts/research/01-read-search-command-in-radarr.md) | `max` | Dec 26, 09:39 | 18 min | 8 min | 42 | 63 | 106,638 |
| [Read: Search command in Sonarr](../prompts/research/02-read-search-command-in-sonarr.md) | `max` | Dec 26, 09:40 | 22 min | 8 min | 30 | 59 | 109,355 |
| [Read: Decisions of the apps](../prompts/research/03-read-decisions-of-the-apps.md) | `max` | Dec 26, 09:40 | 28 min | 7 min | 51 | 127 | 143,419 |
| [Read: State of the apps](../prompts/research/04-read-state-of-the-apps.md) | `max` | Dec 26, 09:40 | 21 min | 7 min | 43 | 118 | 125,860 |
| [Verify: Search command in Radarr](../prompts/research/05-verify-search-command-in-radar.md) | `max` | Dec 26, 09:57 | 28 min | 14 min | 51 | 133 | 164,192 |
| [Verify: State of the apps](../prompts/research/06-verify-state-of-the-apps.md) | `max` | Dec 26, 10:01 | 36 min | 13 min | 80 | 180 | 196,367 |
| [Verify: Search command in Sonarr](../prompts/research/07-verify-search-command-in-sonar.md) | `max` | Dec 26, 10:02 | 25 min | 11 min | 39 | 125 | 145,945 |
| [Verify: Decisions of the apps](../prompts/research/08-verify-decisions-of-the-apps.md) | `max` | Dec 26, 10:07 | 39 min | 11 min | 81 | 189 | 178,195 |

</details>

<details>
<summary><b>Criticism of the design of version 0.2</b>: 3 agents, 1:04 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Criticism: Security](../prompts/design/01-criticism-security.md) | `max` | Dec 26, 09:59 | 21 min | 17 min | 29 | 68 | 135,836 |
| [Criticism: Behavior](../prompts/design/02-criticism-behavior.md) | `max` | Dec 26, 09:59 | 23 min | 18 min | 24 | 59 | 151,951 |
| [Criticism: Usefulness](../prompts/design/03-criticism-usefulness.md) | `max` | Dec 26, 09:59 | 20 min | 17 min | 21 | 56 | 140,077 |

</details>

<details>
<summary><b>Round 6: version 0.2</b>: 9 agents, 1:46 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Searching](../prompts/round-06/01-review-searching.md) | `xhigh` | Dec 26, 11:38 | 14 min | 6 min | 18 | 37 | 62,805 |
| [Review: Rules](../prompts/round-06/02-review-rules.md) | `xhigh` | Dec 26, 11:38 | 12 min | 8 min | 23 | 56 | 76,313 |
| [Review: Protection](../prompts/round-06/03-review-protection.md) | `xhigh` | Dec 26, 11:38 | 18 min | 5 min | 32 | 52 | 62,700 |
| [Review: Page](../prompts/round-06/04-review-page.md) | `xhigh` | Dec 26, 11:38 | 8 min | 4 min | 11 | 32 | 47,881 |
| [Counter-check: Page](../prompts/round-06/05-counter-check-page.md) | `xhigh` | Dec 26, 11:46 | 8 min | 2 min | 9 | 20 | 35,728 |
| [Counter-check: Rules](../prompts/round-06/06-counter-check-rules.md) | `xhigh` | Dec 26, 11:50 | 5 min | 3 min | 9 | 19 | 32,533 |
| [Counter-check: Searching](../prompts/round-06/07-counter-check-searching.md) | `xhigh` | Dec 26, 11:52 | 8 min | 2 min | 14 | 27 | 29,542 |
| [Counter-check: Protection](../prompts/round-06/08-counter-check-protection.md) | `xhigh` | Dec 26, 11:56 | 18 min | 3 min | 15 | 42 | 43,518 |
| [What is still missing?](../prompts/round-06/09-what-is-still-missing.md) | `xhigh` | Dec 26, 12:15 | 15 min | 7 min | 21 | 43 | 69,229 |

</details>

<details>
<summary><b>Round 7: corrections from round 6</b>: 6 agents, 0:48 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Searches](../prompts/round-07/01-review-searches.md) | `xhigh` | Dec 26, 13:07 | 9 min | 5 min | 13 | 31 | 46,330 |
| [Review: Operation](../prompts/round-07/02-review-operation.md) | `xhigh` | Dec 26, 13:07 | 11 min | 4 min | 19 | 38 | 46,917 |
| [Review: Page and texts](../prompts/round-07/03-review-page-and-texts.md) | `xhigh` | Dec 26, 13:07 | 8 min | 5 min | 12 | 30 | 54,904 |
| [Second opinion: Page and texts](../prompts/round-07/04-second-opinion-page-and-texts.md) | `xhigh` | Dec 26, 13:15 | 5 min | 2 min | 10 | 21 | 26,008 |
| [Second opinion: Searches](../prompts/round-07/05-second-opinion-searches.md) | `xhigh` | Dec 26, 13:16 | 7 min | 1 min | 15 | 26 | 21,010 |
| [Second opinion: Operation](../prompts/round-07/06-second-opinion-operation.md) | `xhigh` | Dec 26, 13:18 | 8 min | 1 min | 15 | 23 | 23,862 |

</details>

<details>
<summary><b>Round 8: corrections from round 7</b>: 6 agents, 0:47 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Searches](../prompts/round-08/01-review-searches.md) | `xhigh` | Dec 26, 13:48 | 14 min | 6 min | 17 | 31 | 42,300 |
| [Review: Operation](../prompts/round-08/02-review-operation.md) | `xhigh` | Dec 26, 13:48 | 8 min | 4 min | 14 | 27 | 38,274 |
| [Review: Page and texts](../prompts/round-08/03-review-page-and-texts.md) | `xhigh` | Dec 26, 13:48 | 7 min | 4 min | 13 | 35 | 43,811 |
| [Second opinion: Page and texts](../prompts/round-08/04-second-opinion-page-and-texts.md) | `xhigh` | Dec 26, 13:55 | 6 min | 1 min | 11 | 25 | 19,029 |
| [Second opinion: Operation](../prompts/round-08/05-second-opinion-operation.md) | `xhigh` | Dec 26, 13:56 | 4 min | 1 min | 7 | 9 | 7,157 |
| [Second opinion: Searches](../prompts/round-08/06-second-opinion-searches.md) | `xhigh` | Dec 26, 14:02 | 7 min | 1 min | 11 | 19 | 13,729 |

</details>

<details>
<summary><b>Round 9: corrections from round 8</b>: 4 agents, 0:22 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Vanished files](../prompts/round-09/01-review-vanished-files.md) | `xhigh` | Dec 26, 14:17 | 8 min | 4 min | 9 | 16 | 35,718 |
| [Review: Log, page and texts](../prompts/round-09/02-review-log-page-and-texts.md) | `xhigh` | Dec 26, 14:17 | 6 min | 3 min | 11 | 26 | 30,204 |
| [Second opinion: Log, page and texts](../prompts/round-09/03-second-opinion-log-page-and-te.md) | `xhigh` | Dec 26, 14:23 | 5 min | 1 min | 8 | 13 | 19,896 |
| [Second opinion: Vanished files](../prompts/round-09/04-second-opinion-vanished-files.md) | `xhigh` | Dec 26, 14:24 | 4 min | 1 min | 10 | 14 | 12,742 |

</details>

<details>
<summary><b>Round 10: last corrections and this repository</b>: 8 agents, 0:59 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Core](../prompts/round-10/01-review-core.md) | `xhigh` | Dec 26, 15:12 | 11 min | 4 min | 20 | 38 | 48,609 |
| [Review: CI/CD](../prompts/round-10/02-review-ci-cd.md) | `xhigh` | Dec 26, 15:12 | 15 min | 6 min | 34 | 64 | 72,789 |
| [Review: Privacy and readability](../prompts/round-10/03-review-privacy-and-readability.md) | `xhigh` | Dec 26, 15:12 | 8 min | 3 min | 26 | 58 | 48,150 |
| [Review: Figures](../prompts/round-10/04-review-figures.md) | `xhigh` | Dec 26, 15:12 | 9 min | 3 min | 33 | 82 | 54,254 |
| [Second opinion: Privacy and readability](../prompts/round-10/05-second-opinion-privacy-and-rea.md) | `xhigh` | Dec 26, 15:21 | 3 min | 2 min | 8 | 21 | 21,183 |
| [Second opinion: Figures](../prompts/round-10/06-second-opinion-figures.md) | `xhigh` | Dec 26, 15:21 | 4 min | 1 min | 12 | 28 | 25,854 |
| [Second opinion: Core](../prompts/round-10/07-second-opinion-core.md) | `xhigh` | Dec 26, 15:24 | 5 min | 1 min | 15 | 24 | 21,635 |
| [Second opinion: CI/CD](../prompts/round-10/08-second-opinion-ci-cd.md) | `xhigh` | Dec 26, 15:27 | 4 min | 1 min | 11 | 26 | 20,514 |

</details>

<details>
<summary><b>Round 11: corrections from round 10</b>: 6 agents, 0:44 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Core](../prompts/round-11/01-review-core.md) | `xhigh` | Dec 26, 15:59 | 17 min | 4 min | 30 | 52 | 51,753 |
| [Review: Figures](../prompts/round-11/02-review-figures.md) | `xhigh` | Dec 26, 15:59 | 7 min | 3 min | 15 | 40 | 47,457 |
| [Review: Privacy and readability](../prompts/round-11/03-review-privacy-and-readability.md) | `xhigh` | Dec 26, 15:59 | 8 min | 3 min | 32 | 64 | 47,909 |
| [Second opinion: Figures](../prompts/round-11/04-second-opinion-figures.md) | `xhigh` | Dec 26, 16:06 | 4 min | 2 min | 12 | 27 | 25,251 |
| [Second opinion: Privacy and readability](../prompts/round-11/05-second-opinion-privacy-and-rea.md) | `xhigh` | Dec 26, 16:07 | 3 min | 1 min | 7 | 18 | 18,019 |
| [Second opinion: Core](../prompts/round-11/06-second-opinion-core.md) | `xhigh` | Dec 26, 16:16 | 6 min | 1 min | 14 | 24 | 14,218 |

</details>

<details>
<summary><b>Round 12: a last look before the upload</b>: 6 agents, 1:12 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Setup on GitHub](../prompts/round-12/01-review-setup-on-github.md) | `xhigh` | Dec 26, 16:54 | 11 min | 3 min | 23 | 51 | 52,093 |
| [Review: Running under Linux](../prompts/round-12/02-review-running-under-linux.md) | `xhigh` | Dec 26, 16:54 | 35 min | 5 min | 50 | 96 | 71,470 |
| [Review: Privacy and readability](../prompts/round-12/03-review-privacy-and-readability.md) | `xhigh` | Dec 26, 16:54 | 10 min | 2 min | 31 | 72 | 48,964 |
| [Second opinion: Privacy and readability](../prompts/round-12/04-second-opinion-privacy-and-rea.md) | `xhigh` | Dec 26, 17:04 | 4 min | 1 min | 9 | 25 | 20,080 |
| [Second opinion: Setup on GitHub](../prompts/round-12/05-second-opinion-setup-on-github.md) | `xhigh` | Dec 26, 17:05 | 4 min | 2 min | 9 | 24 | 27,242 |
| [Second opinion: Running under Linux](../prompts/round-12/06-second-opinion-running-under-l.md) | `xhigh` | Dec 26, 17:29 | 9 min | 1 min | 12 | 20 | 12,071 |

</details>

<details>
<summary><b>Round 13: corrections from round 12</b>: 4 agents, 1:28 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Guide and texts](../prompts/round-13/01-review-guide-and-texts.md) | `xhigh` | Dec 26, 18:19 | 8 min | 4 min | 21 | 57 | 51,118 |
| [Review: Tests](../prompts/round-13/02-review-tests.md) | `xhigh` | Dec 26, 18:19 | 1:08 h | 5 min | 60 | 92 | 78,935 |
| [Second opinion: Guide and texts](../prompts/round-13/03-second-opinion-guide-and-texts.md) | `xhigh` | Dec 26, 18:28 | 4 min | 2 min | 8 | 27 | 22,932 |
| [Second opinion: Tests](../prompts/round-13/04-second-opinion-tests.md) | `xhigh` | Dec 26, 19:27 | 8 min | 1 min | 14 | 31 | 22,082 |

</details>

<details>
<summary><b>Round 14: the English version</b>: 6 agents, 0:40 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: English texts](../prompts/round-14/01-review-english-texts.md) | `high` | Dec 26, 21:38 | 7 min | 1 min | 12 | 46 | 25,394 |
| [Review: Program and checks](../prompts/round-14/02-review-program-and-checks.md) | `high` | Dec 26, 21:38 | 9 min | 1 min | 14 | 31 | 22,457 |
| [Review: Figures](../prompts/round-14/03-review-figures.md) | `high` | Dec 26, 21:38 | 7 min | 2 min | 13 | 43 | 33,431 |
| [Second opinion: Figures](../prompts/round-14/04-second-opinion-figures.md) | `high` | Dec 26, 21:45 | 4 min | 1 min | 7 | 19 | 12,809 |
| [Second opinion: English texts](../prompts/round-14/05-second-opinion-english-texts.md) | `high` | Dec 26, 21:45 | 1 min | 1 min | 4 | 10 | 8,625 |
| [Second opinion: Program and checks](../prompts/round-14/06-second-opinion-program-and-che.md) | `high` | Dec 26, 21:47 | 12 min | 1 min | 14 | 24 | 14,602 |

</details>

<details>
<summary><b>Round 15: a simulation that was made less strict</b>: 4 agents, 1:17 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: The loosened check](../prompts/round-15/01-review-the-loosened-check.md) | `high` | Dec 26, 22:50 | 42 min | 2 min | 31 | 71 | 35,036 |
| [Review: A changed clock](../prompts/round-15/02-review-a-changed-clock.md) | `high` | Dec 26, 22:50 | 19 min | 2 min | 15 | 23 | 27,476 |
| [Second opinion: A changed clock](../prompts/round-15/03-second-opinion-a-changed-clock.md) | `high` | Dec 26, 23:09 | 6 min | 1 min | 7 | 14 | 12,606 |
| [Second opinion: The loosened check](../prompts/round-15/04-second-opinion-the-loosened-ch.md) | `high` | Dec 26, 23:33 | 10 min | 1 min | 8 | 20 | 12,207 |

</details>

<details>
<summary><b>Round 16: a larger correction that was withdrawn</b>: 3 agents, 0:12 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Core](../prompts/round-16/01-review-core.md) | `medium` | Dec 27, 00:11 | 5 min | 2 min | 8 | 15 | 22,503 |
| [Review: Tests](../prompts/round-16/02-review-tests.md) | `medium` | Dec 27, 00:11 | 6 min | 1 min | 5 | 11 | 8,358 |
| [Second opinion: Core](../prompts/round-16/03-second-opinion-core.md) | `medium` | Dec 27, 00:16 | 1 min | 1 min | 2 | 5 | 987 |

</details>

<details>
<summary><b>Research: images, containers and publishing</b>: 6 agents, 0:16 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [research:image](../prompts/research-docker/01-research-image.md) | `medium` | Dec 27, 09:13 | 3 min | 1 min | 8 | 71 | 18,653 |
| [research:runtime](../prompts/research-docker/02-research-runtime.md) | `medium` | Dec 27, 09:14 | 3 min | 1 min | 7 | 76 | 18,731 |
| [research:supply](../prompts/research-docker/03-research-supply.md) | `medium` | Dec 27, 09:14 | 3 min | 1 min | 7 | 68 | 17,863 |
| [Verify: Supply chain](../prompts/research-docker/04-verify-supply-chain.md) | `medium` | Dec 27, 09:16 | 2 min | 1 min | 6 | 58 | 15,045 |
| [Verify: Containers at runtime](../prompts/research-docker/05-verify-containers-at-runtime.md) | `medium` | Dec 27, 09:17 | 2 min | 1 min | 4 | 50 | 12,577 |
| [Verify: The image](../prompts/research-docker/06-verify-the-image.md) | `medium` | Dec 27, 09:17 | 2 min | 1 min | 5 | 52 | 13,052 |

</details>

<details>
<summary><b>Research: containers on Unraid</b>: 2 agents, 0:07 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [research:unraid](../prompts/research-unraid/01-research-unraid.md) | `medium` | Dec 27, 09:14 | 4 min | 1 min | 9 | 90 | 21,264 |
| [Verify: Unraid](../prompts/research-unraid/02-verify-unraid.md) | `medium` | Dec 27, 09:18 | 3 min | 1 min | 5 | 66 | 17,170 |

</details>

<details>
<summary><b>Criticism of the design of the containers</b>: 6 agents, 0:15 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Separation](../prompts/design-containers/01-review-separation.md) | `medium` | Dec 27, 09:23 | 3 min | 2 min | 6 | 17 | 19,476 |
| [Review: Operation](../prompts/design-containers/02-review-operation.md) | `medium` | Dec 27, 09:23 | 3 min | 1 min | 7 | 26 | 19,264 |
| [Review: Supply chain](../prompts/design-containers/03-review-supply-chain.md) | `medium` | Dec 27, 09:23 | 3 min | 1 min | 7 | 25 | 13,485 |
| [Second opinion: Supply chain](../prompts/design-containers/04-second-opinion-supply-chain.md) | `medium` | Dec 27, 09:26 | 2 min | 1 min | 5 | 17 | 11,249 |
| [Second opinion: Operation](../prompts/design-containers/05-second-opinion-operation.md) | `medium` | Dec 27, 09:26 | 2 min | 1 min | 5 | 14 | 14,230 |
| [Second opinion: Separation](../prompts/design-containers/06-second-opinion-separation.md) | `medium` | Dec 27, 09:26 | 1 min | 1 min | 4 | 10 | 8,601 |

</details>

<details>
<summary><b>Round 17: version 0.3 with its containers</b>: 6 agents, 0:25 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Program and checks](../prompts/round-17/01-review-program-and-checks.md) | `medium` | Dec 27, 09:52 | 6 min | 2 min | 10 | 24 | 20,855 |
| [Review: On real Docker](../prompts/round-17/02-review-on-real-docker.md) | `medium` | Dec 27, 09:52 | 9 min | 3 min | 11 | 36 | 28,079 |
| [Review: Workflows](../prompts/round-17/03-review-workflows.md) | `medium` | Dec 27, 09:52 | 5 min | 2 min | 10 | 47 | 24,041 |
| [Second opinion: Workflows](../prompts/round-17/04-second-opinion-workflows.md) | `medium` | Dec 27, 09:57 | 2 min | 1 min | 4 | 11 | 8,771 |
| [Second opinion: Program and checks](../prompts/round-17/05-second-opinion-program-and-che.md) | `medium` | Dec 27, 09:57 | 2 min | 1 min | 4 | 6 | 8,597 |
| [Second opinion: On real Docker](../prompts/round-17/06-second-opinion-on-real-docker.md) | `medium` | Dec 27, 10:00 | 2 min | 1 min | 5 | 13 | 7,758 |

</details>

<details>
<summary><b>Round 18: corrections from round 17</b>: 4 agents, 0:11 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Corrections](../prompts/round-18/01-review-corrections.md) | `medium` | Dec 27, 10:04 | 4 min | 2 min | 8 | 28 | 20,129 |
| [Review: Release and documents](../prompts/round-18/02-review-release-and-documents.md) | `medium` | Dec 27, 10:04 | 4 min | 2 min | 9 | 35 | 22,636 |
| [Second opinion: Corrections](../prompts/round-18/03-second-opinion-corrections.md) | `medium` | Dec 27, 10:09 | 1 min | 1 min | 3 | 3 | 3,034 |
| [Second opinion: Release and documents](../prompts/round-18/04-second-opinion-release-and-doc.md) | `medium` | Dec 27, 10:09 | 1 min | 1 min | 4 | 8 | 5,249 |

</details>

<details>
<summary><b>Round 19: version 0.4 with its new overview</b>: 8 agents, 67:50 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Page](../prompts/round-19/01-review-page.md) | `xhigh` | Dec 27, 17:38 | 16:48 h | 4 min | 27 | 51 | 47,895 |
| [Review: Figures from the worker](../prompts/round-19/02-review-figures-from-the-worker.md) | `xhigh` | Dec 27, 17:38 | 16:45 h | 2 min | 17 | 32 | 26,350 |
| [Review: Look and wording](../prompts/round-19/03-review-look-and-wording.md) | `xhigh` | Dec 27, 17:38 | 16:42 h | 2 min | 14 | 42 | 31,251 |
| [Review: Tests](../prompts/round-19/04-review-tests.md) | `xhigh` | Dec 27, 17:38 | 17:09 h | 4 min | 30 | 54 | 48,469 |
| [Second opinion: Look and wording](../prompts/round-19/05-second-opinion-look-and-wordin.md) | `xhigh` | Dec 28, 10:20 | 4 min | 1 min | 10 | 25 | 19,171 |
| [Second opinion: Figures from the worker](../prompts/round-19/06-second-opinion-figures-from-th.md) | `xhigh` | Dec 28, 10:23 | 4 min | 1 min | 9 | 17 | 13,523 |
| [Second opinion: Page](../prompts/round-19/07-second-opinion-page.md) | `xhigh` | Dec 28, 10:25 | 7 min | 2 min | 10 | 22 | 25,570 |
| [Second opinion: Tests](../prompts/round-19/08-second-opinion-tests.md) | `xhigh` | Dec 28, 10:47 | 11 min | 1 min | 14 | 27 | 20,638 |

</details>

<details>
<summary><b>Round 20: corrections from round 19</b>: 6 agents, 1:16 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Page](../prompts/round-20/01-review-page.md) | `xhigh` | Dec 28, 11:07 | 9 min | 4 min | 18 | 41 | 41,778 |
| [Review: Worker](../prompts/round-20/02-review-worker.md) | `xhigh` | Dec 28, 11:07 | 19 min | 4 min | 19 | 36 | 48,356 |
| [Review: Tests](../prompts/round-20/03-review-tests.md) | `xhigh` | Dec 28, 11:07 | 28 min | 3 min | 35 | 56 | 42,690 |
| [Second opinion: Page](../prompts/round-20/04-second-opinion-page.md) | `xhigh` | Dec 28, 11:15 | 4 min | 2 min | 8 | 15 | 18,693 |
| [Second opinion: Worker](../prompts/round-20/05-second-opinion-worker.md) | `xhigh` | Dec 28, 11:26 | 5 min | 1 min | 8 | 16 | 14,346 |
| [Second opinion: Tests](../prompts/round-20/06-second-opinion-tests.md) | `xhigh` | Dec 28, 11:35 | 11 min | 1 min | 18 | 33 | 25,318 |

</details>

<details>
<summary><b>Round 21: corrections from round 20</b>: 4 agents, 2:23 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Page](../prompts/round-21/01-review-page.md) | `xhigh` | Dec 28, 12:08 | 21 min | 4 min | 20 | 34 | 35,749 |
| [Review: Worker](../prompts/round-21/02-review-worker.md) | `xhigh` | Dec 28, 12:08 | 16 min | 3 min | 14 | 31 | 41,427 |
| [Second opinion: Worker](../prompts/round-21/03-second-opinion-worker.md) | `xhigh` | Dec 28, 12:25 | 3 min | 1 min | 6 | 9 | 8,514 |
| [Second opinion: Page](../prompts/round-21/04-second-opinion-page.md) | `xhigh` | Dec 28, 12:29 | 1:43 h | 1 min | 15 | 25 | 18,362 |

</details>

<details>
<summary><b>Round 22: one place for the version of Bun</b>: 6 agents, 0:30 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Supply chain](../prompts/round-22/01-review-supply-chain.md) | `xhigh` | Dec 28, 15:24 | 6 min | 3 min | 12 | 24 | 30,667 |
| [Review: Linux and Windows](../prompts/round-22/02-review-linux-and-windows.md) | `xhigh` | Dec 28, 15:24 | 8 min | 2 min | 15 | 34 | 28,512 |
| [Review: Tests and texts](../prompts/round-22/03-review-tests-and-texts.md) | `xhigh` | Dec 28, 15:24 | 8 min | 2 min | 18 | 29 | 29,896 |
| [Second opinion: Supply chain](../prompts/round-22/04-second-opinion-supply-chain.md) | `xhigh` | Dec 28, 15:30 | 2 min | 1 min | 5 | 11 | 13,252 |
| [Second opinion: Linux and Windows](../prompts/round-22/05-second-opinion-linux-and-windo.md) | `xhigh` | Dec 28, 15:32 | 4 min | 1 min | 10 | 18 | 13,996 |
| [Second opinion: Tests and texts](../prompts/round-22/06-second-opinion-tests-and-texts.md) | `xhigh` | Dec 28, 15:32 | 3 min | 1 min | 9 | 16 | 13,398 |

</details>

<details>
<summary><b>Round 23: corrections from round 22</b>: 4 agents, 0:22 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Step and image](../prompts/round-23/01-review-step-and-image.md) | `xhigh` | Dec 28, 15:41 | 7 min | 4 min | 11 | 26 | 40,662 |
| [Review: Tests and goal](../prompts/round-23/02-review-tests-and-goal.md) | `xhigh` | Dec 28, 15:41 | 7 min | 3 min | 18 | 29 | 36,769 |
| [Second opinion: Step and image](../prompts/round-23/03-second-opinion-step-and-image.md) | `xhigh` | Dec 28, 15:48 | 3 min | 1 min | 7 | 15 | 16,348 |
| [Second opinion: Tests and goal](../prompts/round-23/04-second-opinion-tests-and-goal.md) | `xhigh` | Dec 28, 15:48 | 6 min | 2 min | 13 | 29 | 28,339 |

</details>

<details>
<summary><b>Round 24: the distance between searches in the settings</b>: 4 agents, 0:43 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Review: Settings page](../prompts/round-24/01-review-settings-page.md) | `xhigh` | Dec 29, 09:10 | 8 min | 2 min | 22 | 41 | 34,636 |
| [Review: Claims and clock](../prompts/round-24/02-review-claims-and-clock.md) | `xhigh` | Dec 29, 09:10 | 26 min | 3 min | 16 | 33 | 32,439 |
| [Second opinion: Settings page](../prompts/round-24/03-second-opinion-settings-page.md) | `xhigh` | Dec 29, 09:19 | 6 min | 1 min | 13 | 23 | 19,729 |
| [Second opinion: Claims and clock](../prompts/round-24/04-second-opinion-claims-and-cloc.md) | `xhigh` | Dec 29, 09:36 | 3 min | 1 min | 8 | 12 | 8,516 |

</details>

<details>
<summary><b>Logo: four drafts and a verdict</b>: 5 agents, 0:18 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Draft: Monogram](../prompts/logo/01-draft-monogram.md) | `xhigh` | Dec 26, 21:19 | 4 min | 2 min | 12 | 25 | 26,433 |
| [Draft: Stack](../prompts/logo/02-draft-stack.md) | `xhigh` | Dec 26, 21:19 | 4 min | 2 min | 16 | 22 | 20,379 |
| [Draft: Search again](../prompts/logo/03-draft-search-again.md) | `xhigh` | Dec 26, 21:19 | 5 min | 2 min | 13 | 27 | 27,560 |
| [Draft: Radar ring](../prompts/logo/04-draft-radar-ring.md) | `xhigh` | Dec 26, 21:19 | 4 min | 2 min | 12 | 21 | 22,176 |
| [Verdict](../prompts/logo/05-verdict.md) | `high` | Dec 26, 21:23 | 2 min | 1 min | 7 | 9 | 8,379 |

</details>

<details>
<summary><b>Translation of the documents into English</b>: 6 agents, 0:10 h</summary>

| Agent | Level | Start | Runtime | Thinking time | Answers | Tools | Output tokens |
|---|---|---|--:|--:|--:|--:|--:|
| [Translate: Guide and texts](../prompts/translation/01-translate-guide-and-texts.md) | `high` | Dec 26, 21:23 | 2 min | 1 min | 9 | 19 | 11,576 |
| [Translate: Concept](../prompts/translation/02-translate-concept.md) | `high` | Dec 26, 21:23 | 1 min | 1 min | 7 | 17 | 9,712 |
| [Translate: Security concept](../prompts/translation/03-translate-security-concept.md) | `high` | Dec 26, 21:23 | 3 min | 1 min | 9 | 23 | 24,002 |
| [Compare: Concept](../prompts/translation/04-compare-concept.md) | `high` | Dec 26, 21:24 | 1 min | 1 min | 6 | 12 | 7,829 |
| [Compare: Guide and texts](../prompts/translation/05-compare-guide-and-texts.md) | `high` | Dec 26, 21:25 | 1 min | 1 min | 6 | 11 | 7,599 |
| [Compare: Security concept](../prompts/translation/06-compare-security-concept.md) | `high` | Dec 26, 21:26 | 2 min | 1 min | 7 | 11 | 13,388 |

</details>

## The course

1. **Concept.** Goal, rules and limits, still without code. The [security concept](../SECURITY-CONCEPT.md) was written before the program.
2. **Version 0.1, read only** (1:15 h thinking time of the main session). Two processes, login, encrypted keys, evaluation of the library. Five review rounds.
3. **Research and design for 0.2.** How do Radarr and Sonarr really carry out search commands? 146 statements from their source code, each checked by a second agent: 85 were right, 53 incomplete, 8 wrong. The corrections are in the [report](reports/research.md). After that, 36 objections to the design before a single line was written.
4. **Version 0.2, searches** (1:52 h thinking time of the main session, including the work since the upload). Search commands, limits, waiting times, emergency stop. 11 more review rounds and the long-term simulation.
5. **On GitHub.** First upload and [first run of the checks](ci.md#the-first-run), then the logo, the translation of the whole repository into English and [two more uploads](ci.md#the-second-upload).
6. **Version 0.3, containers** (0:07 h thinking time of the main session). First 167 statements about Docker, Bun images and Unraid, then a design with 33 objections to it, then the program, the image and 2 review rounds. The image itself could not be built during the development, because there was no Docker on the computer.
7. **Version 0.4, a new overview** (0:26 h thinking time of the main session). The human found that the page had too much text. First a mockup to click through, then the page itself: a countdown, limits as boxes, a calendar in place of long sentences, and a choice between light and dark. 6 review rounds.

## What the human decided

- A new project from scratch, not a fork of Huntarr or Newtarr.
- Security before features, and API keys only encrypted.
- Retrievarr only triggers searches. It does not become another downloader.
- First a version that only reads, then one that searches.
- Docker in version 0.3 and not only with 1.0, with the secret apart from the data and a page that is open to the home network.
- Less text and more to see in the overview, approved with a mockup before it was built.
- Everything is disclosed, including prompts, runtimes and errors.
- The choice of the logo, and English as the language of the repository.

The conversation between the human and the main session is not published, because it contains private details.

## How it was measured

All values come from the records of the session, which hold time, model, level, thinking time and tokens for every answer. Nothing is estimated.

- **Runtime of an agent:** from the arrival of its prompt to its last answer, including the time in which it waited for tests.
- **Runtime of the main session:** from the arrival of a message to the last answer to it. Time spent waiting for the human does not count.
- **Thinking time:** the duration that the model itself reports for its reasoning.
- **Input tokens:** with every answer, the whole course so far counts again, and most of it comes from the cache. That is why the number is so large.
- **Not included:** one helper that only looked something up in the public help pages of GitHub.
- **Start:** counted from the idea for this project. The work on this documentation counts up to the moment it was created.

The raw data is in the folder [`records`](../records/README.md) as JSON.

## Old file names

Until December 26, 2026, this repository was in German. The agents of the earlier rounds therefore mention files by their old names:

| Then | Today |
|---|---|
| `ANLEITUNG.md` | `GUIDE.md` |
| `KONZEPT.md` | `CONCEPT.md` |
| `SICHERHEITSKONZEPT.md` | `SECURITY-CONCEPT.md` |
| `docs/sicherheitspruefung.md` | `docs/security-review.md` |
| `docs/pruefrunden.md` | `docs/review-rounds.md` |
| `docs/pruefberichte/` | `docs/reports/` |
| `docs/fehlerprobe.md` | `docs/mutation-tests.md` |
| `docs/entwicklung.md` | `docs/development.md` |
| `docs/bilder/` | `docs/images/` |
| `daten/` | `records/` |
| `README.md` in rounds 2 to 8 and in the criticism of the design | `GUIDE.md` |
| `runde-NN`, `recherche`, `entwurf` (reports and prompts) | `round-NN`, `research`, `design` |
| `befunde.json`, `fehlerprobe.json`, `laufzeiten.json`, `testlaeufe.json` | `findings.json`, `mutation-tests.json`, `runtimes.json`, `test-runs.json` |
| `pruefung.yml`, `taeglich.yml`, `veroeffentlichen.yml` | `checks.yml`, `daily.yml`, `release.yml` |

The single prompt files and the images were renamed as well.
