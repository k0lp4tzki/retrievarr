# Criticism: Behavior

[← All prompts](../README.md) · [Report](../../docs/reports/design.md)

|  |  |
|---|---|
| Part of | Criticism of the design of version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:59 (CET) |
| Runtime | 23 min |
| of which thinking | 18 min |
| Answers / tool calls | 24 / 59 |
| Output tokens | 151,951 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
You are reviewing a DESIGN, not code. Nothing of it is built yet, so this is the cheapest moment to find
mistakes.

Read first, completely:
- <workspace>/entwurf-02.md (the design you review)
- <workspace>/fakten.txt (facts read from the source of Radarr; facts about Sonarr are still being collected)
- <workspace>/rtv/KONZEPT.md and <workspace>/rtv/SICHERHEITSKONZEPT.md (what the user approved; German)
Then the parts of the existing version 0.1 in <workspace>/rtv/src that the design builds on, above all
src/worker (arr.ts, library.ts, plan.ts, scanner.ts, store.ts, connections.ts, handlers.ts) and
src/shared/protocol.ts.

Rules:
- Only read. Change nothing in <workspace>/rtv or anywhere else, start no servers, and contact no Radarr,
  Sonarr or any other device in the home network. Public web pages may be read if you need them.
- Do not repeat what the design already covers. Report only real problems: something that would go wrong, be
  unsafe, contradict the approved concepts, or clearly miss what the user needs. For each one, give a concrete
  sequence of events that ends badly, and the smallest change of the design that fixes it.
- Prefer the simplest rule that works. If a rule of the design is needless or could be simpler without losing
  safety, say so as well.
- Severity: "must" = would do harm or break a promise made to the user; "should" = clearly better, cheap;
  "minor" = matter of taste or rare.
- At most 12 problems, the most important first. If something is fine, do not list it. Write in English, plain
  and short.

Your lens: real behaviour of Radarr and Sonarr over weeks and months. Play the design through with real life:
running series with a new episode every week, seasons where episodes were searched on different days, a season
with 24 episodes of which 5 are finished, files with several episodes, movies that get a slightly better file
each time, a download that fails or is stuck, a queue that is always full, one of several disks full or
missing, an indexer that is down for a day, profiles or custom formats that the user changes three times in an
evening, an app that is updated or restarted in the middle, a server that sleeps at night, other tools or
people who start searches as well. Does each case end in sensible behaviour: nothing is searched far too
often, nothing is forgotten forever, the shares between the reasons stay as promised, and nothing blocks for
good without a reason the user can see?
```
