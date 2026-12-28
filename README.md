<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
  <img alt="Retrievarr: has Radarr and Sonarr search again where they stopped long ago." src="docs/images/banner-light.svg" width="100%">
</picture>

**Version 0.4** · pre-release version · license [AGPL-3.0](LICENSE) · runs with [Bun](https://bun.sh), without further packages

Radarr and Sonarr search thoroughly for a title once and after that only watch for new releases. Older gaps stay open. Retrievarr finds them and has the apps search again: for everything that is missing, and for replacements of files that do not match your profile.

> [!IMPORTANT]
> This program was written by an AI (Claude Opus 5.6), on behalf of a human and according to their requirements. It was checked by tests and by other AI agents, **but not yet by an independent human**. Until then, it does not belong on the internet. So that you can judge for yourself, everything is open here: every test, every error found, every hour of work and every prompt for the 154 agents. Not published are the conversation with the main session, because it contains private details, and some working papers of the agents, such as the design of version 0.2. One helper that only looked something up in public help pages is not counted.

## What it does

- **It only searches for what your profile asks for.** Whatever is missing or violates the profile, for example because it has the wrong language, gets its turn.
- **It holds back.** Limits per hour and day, growing waiting times, pauses when the queue is full or space is short.
- **It can be stopped.** As soon as searching is switched on, the emergency stop is on every page. It survives a restart and works even with a full disk, but can then only be stored once there is space again.
- **It downloads, deletes and changes nothing itself.** The only action that writes is "trigger a search", and you switch that on deliberately for each app.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.svg">
  <img alt="The browser only talks to the process web, that one only to the process worker, and only the worker talks to Radarr and Sonarr." src="docs/images/architecture-light.svg" width="100%">
</picture>

## What it looks like

<img src="docs/images/overview.jpg" alt="The overview of the demo: the movie being searched right now, how much of the limits is used, a calendar of the last and the next 14 days, and how much of the library is on target. On the left, the emergency stop." width="900">

*The overview of the demo, with invented movies.* The page speaks English and German, depending on your browser, and comes in light and dark.

## At a glance

| Topic | State |
|---|---|
| **Automatic tests** | 534, of which 531 passed, 0 failed and 3 cannot run on Windows. On Linux, all 494 of the last upload passed [on GitHub](docs/ci.md#the-first-run-of-the-image) · [Overview](docs/tests.md) |
| **Mutation tests** | 542 of 542 mistakes built in on purpose were noticed · [List](docs/mutation-tests.md) |
| **Review by AI agents** | 21 rounds with 118 agents, 414 findings, of which 400 were justified · [Review rounds](docs/review-rounds.md) |
| **Security** | 19 of the 20 single Huntarr findings dealt with, 1 partly · [Security review](docs/security-review.md) |
| **Working time of the AI** | 21:28 h main session and 97:06 h agents · [Development](docs/development.md) |
| **Size** | 9,521 lines of program, 10,032 lines of tests, no runtime dependencies |

## Trying it out

Install [Bun](https://bun.sh) 1.4 or later, open a terminal in the downloaded folder and start the demo. It runs with invented movies and series, without a real Radarr or Sonarr:

```
bun run demo
```

With your own apps, use `bun run start`. Radarr 5.10.4 or later and Sonarr 4.0.10 or later are supported. The [guide](GUIDE.md) explains how to connect them, switch on searching and secure the access.

## How it was tested

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/test-growth-dark.svg">
  <img alt="The number of tests grew from 127 to 534." src="docs/images/test-growth-light.svg" width="100%">
</picture>

New tests came with every new feature and with errors that were found. In addition, the [mutation tests](docs/mutation-tests.md) check the tests themselves: they build in typical mistakes and report each one that no test notices. On GitHub, [automatic checks](docs/ci.md) run for every pull request, and nothing is merged until all of them have passed.

## How it was made

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/timeline-dark.svg">
  <img alt="Timeline from Dec 25, 21:34 to Dec 28, 14:31: main session and agents." src="docs/images/timeline-light.svg" width="100%">
</picture>

Not a single prompt, and not one afternoon: 64:57 h lie between the first concept and this state, and the AI worked during 45:35 h of them. Model, reasoning level, thinking time and tokens of every agent are under [Development](docs/development.md), their prompts word for word under [Prompts](prompts/README.md).

## What is still missing

- A review by an independent human.
- More experience with real apps. The first searches in a real Sonarr have only just begun.
- Everyday use of the containers on a real server. There was no Docker during the development, so only the checks on GitHub build and start the image.
- A login with a second factor.
- Quiet hours, a check whether a download was imported, and protection against endless replacing.

"Retrievarr" is a working title. The project is independent and not affiliated with Radarr, Sonarr, Huntarr or Newtarr.

## All documents

| Document | Content |
|---|---|
| [Guide](GUIDE.md) | Starting, connecting, searching, securing |
| [Concept](CONCEPT.md) | What Retrievarr is meant to do, and what not |
| [Security concept](SECURITY-CONCEPT.md) | Rules, Huntarr findings, known limits |
| [Security review](docs/security-review.md) | What was attacked, and what came of it |
| [Tests](docs/tests.md) | All tests with purpose and result |
| [Mutation tests](docs/mutation-tests.md) | The test of the tests |
| [Review rounds](docs/review-rounds.md) | All findings of the agents, with complete reports |
| [Development](docs/development.md) | Course, runtimes, model and reasoning |
| [Prompts](prompts/README.md) | The prompts of all 154 agents |
| [CI/CD](docs/ci.md) | What is checked for every pull request |
| [Reporting a vulnerability](SECURITY.md) | Privately please, not as an issue |

## Support

1,000 ideas and never enough time: Retrievarr is one of those that became real, because something annoyed me and I was sure there was a better way. It is free and open source.

If it saves you some time, you can [buy me a coffee](https://buymeacoffee.com/k0lp4tzki) ☕. It won't make me financially independent (yet 😄), but it helps me keep Retrievarr running and turn the next idea into something finished. Bug reports and ideas help just as much.
