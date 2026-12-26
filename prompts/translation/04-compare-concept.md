# Compare: Concept

[← All prompts](../README.md)

|  |  |
|---|---|
| Part of | Translation of the documents into English |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:24 (CET) |
| Runtime | 1 min |
| of which thinking | 1 min |
| Answers / tool calls | 6 / 12 |
| Output tokens | 7,829 |

> The original words. Until December 26, 2026, the documents were in German, see [old file names](../../docs/development.md#old-file-names).

## Prompt

```text
Retrievarr is an open source program that has Radarr and Sonarr search again for films and episodes. Its
documents are in German and are to become English.

Read <workspace>/glossar.md first. Its rules, terms, new file names and headings are binding.
The program is in <workspace>/r2 (labels of its page: src/web/public/words.js, shared.js, login.js). If you
are not sure what a sentence means, look at the program: the English sentence has to be true for it.
Change no file except the target named below. Run nothing that starts servers, do not use the network, do not
commit anything.

Another agent has translated <workspace>/deutsch/r2/KONZEPT.md into <workspace>/r2/CONCEPT.md. The link to
README.md stays as it is (a script rewrites it later). If the text names a number of files or items from the
real library of the owner, for example "<number> Dateien ohne deutschen Ton", say it without the number.
Afterwards also translate <workspace>/deutsch/r2/SECURITY.md into <workspace>/r2/SECURITY.md in the same way
(overwrite it), with its link going to SECURITY-CONCEPT.md#11-state-of-version-02. The heading there is "#
Reporting a vulnerability".

You did not write it. Compare both sentence by sentence. Look for: facts, numbers or restrictions that changed
or are missing, promises that became stronger or weaker, labels that do not match the English page of the
program exactly, terms that differ from the list, wrong headings or links, and English that sounds translated.
Correct what is wrong directly in <workspace>/r2/CONCEPT.md, nothing else, and report every change. The doubts
of the translator: ["CONCEPT.md line 57: the German says \"Was fehlt je Klasse\", but \"Fehlt\"/\"Missing\" is
itself one of the four classes, and the overview counts everything open per class. I wrote \"What is open in
each class\".","CONCEPT.md line 43: incomplete compared with the program. In src/worker/plan.ts
(seasonsToKeepApart), a season is also searched episode by episode when it contains any existing file and the
shares for \"Violates the profile\", \"Quality too low\" and \"Score too low\" are all 0. The original does
not mention this; translated as it stands.","CONCEPT.md line 50: incomplete compared with the program.
Searching also pauses when the app does not know how much space is free on the disk (src/worker/searcher.ts,
problemWith). The original does not mention this; translated as it stands.","CONCEPT.md line 57: after the
emergency stop was pressed, every page shows \"Resume\" instead of the \"Emergency stop\" button. The sentence
is true for the state before that, but does not say so.","CONCEPT.md line 77: \"Active\" is not a label of the
page. The page shows \"Searching is on\". I kept \"Active\" as the name of the mode, without
quotes.","CONCEPT.md line 84: \"Maximum Single Episode Age\" is Sonarr's English label from my memory. It does
not occur in the program and was not checked in Sonarr. The statement that Sonarr reads only about the first
1000 results per request could not be checked in this program either.","CONCEPT.md line 33: \"Announced\" is
Radarr's English label for the setting. It is confirmed only by a comment in src/worker/library.ts, not in
Radarr itself.","SECURITY.md line 3: whether the GitHub tab is really called \"Security and quality\" now
(formerly \"Security\") was not checked, because the network was not to be used. Taken over from the
original."]
```
