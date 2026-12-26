# Draft: Search again

[← All prompts](../README.md)

|  |  |
|---|---|
| Part of | Logo: four drafts and a verdict |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `xhigh` |
| Start | Dec 26, 21:19 (CET) |
| Runtime | 5 min |
| of which thinking | 2 min |
| Answers / tool calls | 13 / 27 |
| Output tokens | 27,560 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Retrievarr is a serious, self-hosted open source tool. It belongs to the "*arr stack" (Radarr, Sonarr,
Prowlarr, Lidarr, ...): it asks Radarr and Sonarr to search again for films and episodes that are missing or
not good enough, where they stopped looking long ago. It loads nothing itself.

What the owner of the project wants from the logo: serious, nothing playful, no mascot, NO tennis ball or any
other ball, and it should remind people of the *arr stack.

What makes the *arr family recognisable: a compact round or shield-like emblem, one strong signature colour
with white and a dark tone, one bold geometric symbol, a technical feel (radar, aperture, rings). Belong to
that family without copying: the result must not be mistaken for an existing logo. Taken signature colours:
Radarr yellow, Sonarr light blue, Lidarr green, Readarr red, Prowlarr orange, Overseerr/Jellyseerr purple,
Whisparr pink. Free and preferred here: teal / petrol (around #0f9d94 to #14b8a6), with a dark slate (#151a21)
and white. One accent at most.

Technical rules for the SVG: viewBox="0 0 64 64", no width/height, only path/circle/rect/g with presentation
attributes. No text or fonts, no style element or style attributes, no script, no filter, no external
reference, no mask ids unless really needed, at most one gradient (better none). Under 1.5 KB, coordinates
with at most two decimals. It must work unchanged on white and on almost black (#0f1318), so it brings its own
ground or enough contrast on both. It must stay recognisable at 16 px: few, thick shapes, strokes of at least
4 units, gaps of at least 3 units. Centre it optically and use the space (the emblem fills at least 90 % of
the viewBox in one direction).

How to look at your work: run in Git Bash
  cd <workspace>/logo && bun bogen.ts <name>.png <name>.svg [more.svg]
and open the PNG with the Read tool. It shows the logo at 160, 64, 32, 24 and 16 px and next to the name, on
light and dark. Do not change bogen.ts. Write only files in <workspace>/logo that begin with your prefix. Do
not use a browser tool, do not download anything, do not open the network.

Work like a designer: sketch at least three clearly different constructions within your direction, look at
them, throw the weaker ones away, then refine the best at least twice, checking geometry (tangents, equal
gaps, equal stroke widths, alignment to the grid) and the 16 px size each time. Be honest about what does not
work.

Direction "search again": a magnifying glass whose lens ring is at the same time a circular arrow (repeat),
because searching again is exactly what the tool does. It must not look like a generic "refresh" or "zoom"
icon but like an emblem, for example through a dark disc, a segmented ring or a media symbol in its middle. Do
not use a bare play triangle as the main symbol, because that is Radarr's.

Your prefix is "again-". Save the final version as <workspace>/logo/again-final.svg and look at it once more
after the last change.
```
