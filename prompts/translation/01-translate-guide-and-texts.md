# Translate: Guide and texts

[← All prompts](../README.md)

|  |  |
|---|---|
| Part of | Translation of the documents into English |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:23 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 9 / 19 |
| Output tokens | 11,576 |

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

Translate <workspace>/deutsch/r2/README.md completely and write the result to <workspace>/r2/README.md. This
is the guide for users. The first heading stays "# Retrievarr". The two versions of Radarr and Sonarr in it
are compared with the program by a test, so they have to stay. Links to KONZEPT.md and SICHERHEITSKONZEPT.md
get their new names.

At the end, go through original and translation once more side by side, paragraph by paragraph.
```
