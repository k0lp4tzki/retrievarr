# Criticism: Security

[← All prompts](../README.md) · [Report](../../docs/reports/design.md)

|  |  |
|---|---|
| Part of | Criticism of the design of version 0.2 |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `max` |
| Start | Dec 26, 09:59 (CET) |
| Runtime | 21 min |
| of which thinking | 17 min |
| Answers / tool calls | 29 / 68 |
| Output tokens | 135,836 |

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

Your lens: security and damage. Think as (a) someone with a stolen browser session, (b) someone who has taken
over the web process but not the worker, (c) a hostile or broken Radarr/Sonarr that answers whatever it likes,
(d) someone who edits worker.db. What is the worst each can do with this design, and does it stay within the
promises: hard limits per hour and day that also hold after restarts, crashes, clock jumps, changed settings,
deleted and new connections; an emergency stop that acts before every single search and survives a restart; a
dry run that never sends anything; exactly one kind of writing call? Look hard at the order of steps right
before sending, at what happens when the process dies between any two of them, at requests that time out
without an answer, and at two things happening at once (stop, settings, changed or deleted connection, a check
that is running).
```
