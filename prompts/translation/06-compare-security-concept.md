# Compare: Security concept

[← All prompts](../README.md)

|  |  |
|---|---|
| Part of | Translation of the documents into English |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `high` |
| Start | Dec 26, 21:26 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 7 / 11 |
| Output tokens | 13,388 |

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

Another agent has translated <workspace>/deutsch/r2/SICHERHEITSKONZEPT.md into
<workspace>/r2/SECURITY-CONCEPT.md. Every rule in it is a promise. Be especially exact with words such as
must, may, never, only, at most.

You did not write it. Compare both sentence by sentence. Look for: facts, numbers or restrictions that changed
or are missing, promises that became stronger or weaker, labels that do not match the English page of the
program exactly, terms that differ from the list, wrong headings or links, and English that sounds translated.
Correct what is wrong directly in <workspace>/r2/SECURITY-CONCEPT.md, nothing else, and report every change.
The doubts of the translator: ["Line 3: \"Retrievarr\" is called a working title. Possibly outdated if the
repository is already public under this name.","Lines 136, 141, 142: CI is described as prepared, \"never run
yet\", and taking effect \"as soon as the repository is on GitHub\". Outdated if the repository is already on
GitHub and the workflows have run. I could not check this without the network.","Lines 135 and 158: \"not on
Linux\" and \"Running on Linux has not been tried so far\". The checks workflow runs all tests and the root
refusal on Ubuntu, so line 135 is probably outdated once CI has run. Line 158 may still be true for everyday
use.","Lines 35, 53, 55, 106: containers are described as if they existed (own containers with own users, code
from the container log, reset in the container, \"Containers only\", example configuration). Line 16 says that
Retrievarr runs without a container so far, and there is no Dockerfile or example configuration in r2. These
are goals, not the present state.","Line 65: \"images signed, SBOM included\" reads like the present state,
but line 142 says that both only come with the Docker image.","Line 56: \"Secret scan blocks the merge\" holds
only after the merge protection has been set up, as line 136 says.","Line 21: the list of public routes leaves
out setup. POST /api/setup can be reached without signing in until the account exists (src/web/server.ts,
access 'setup').","Line 48: \"All routes ... must return 401\" is too broad. The public routes are excepted,
as line 130 says.","Line 71: \"a token with every query and every change\" is true for the data routes. Login
and setup need no token, and the page files (/, /app.js, /words.js) need only the cookie.","Lines 73 and 159:
\"the right [setup code] is never held up\" and \"never affected\" hold for the attempt limits. But the right
code can still get the answer 'busy' if eight password checks are already waiting (Auth.#costly,
MAX_WAITING).","Line 73: \"12 to 200 characters\" is attached to the error message in the original without a
verb. I wrote \"Passwords have 12 to 200 characters\". The minimum is enforced for new passwords (setup and
change), not when signing in.","Line 73: \"per network address\" is simplified. For unknown IPv6 addresses, a
whole /64 network counts as one sender (src/web/net.ts, throttleKey).","Line 75: \"Switching off and the
emergency stop always work at once\" is not true for switching off when the disk is full. search.off has to
write to the database and fails then, which line 163 also says (\"refuses other changes\"). Only the emergency
stop works all the same.","Line 77: \"the same answer for every error\" is true for failed contact with the
app. Errors found before that, such as a bad address, a misplaced key, an app already connected or too many
failures, have answers of their own.","Line 78: \"started searches\" are not in the page's \"Event list\".
They are on the page in the history, and in the log. The sentence is true for \"on the page and in the log\",
but the bold lead-in \"Event list\" does not quite fit them.","Line 160: \"But if it is already running, they
can change all settings\". In the code, settings can be changed with a stolen session even if searching is
off. It just has no effect on searches then.","Line 39: the interface \"can only switch searching on and
off\". It can also shorten waiting times and change limits and shares of the reasons, which influences what is
searched next. It still cannot name a search."]
```
