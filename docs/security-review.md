# Security review

[← Start page](../README.md)

The security holes in Huntarr were the reason for this project. That is why the [security concept](../SECURITY-CONCEPT.md) came before the first line of code. This page shows how it was checked and what came of it.

## Result

| Question | Answer |
|---|---|
| Are there serious open holes? | None are known. The review rounds found 7 errors of high and 80 of medium severity. All are fixed or, where that is not possible, described as a [limit](../SECURITY-CONCEPT.md#11-state-of-version-04). |
| Can someone get in without signing in? | Neither the tests nor the agents found a way. |
| Can an API key be read out? | Today, no way through page, interface, log or error message is known. A correction after round 3 made it guessable for a while: with a stolen login, and in practice only if you already knew some characters of the key. Round 4 found this, and it is [fixed](review-rounds.md#round-4). Whoever has the database **and** the secret can read it. Without HTTPS, it can also be read on the network: when it is typed in on the page, and with every request to an app on another device, see [Storing the keys](../SECURITY-CONCEPT.md#6-storing-the-keys). |
| Is an API key stored in plain text? | No. It is stored only in encrypted form (AES-256-GCM), and a test looks for it in every file and output of the running program. |
| Known vulnerabilities in dependencies? | None, according to `bun audit` (26 packages, all of them only for development). |
| Has a human reviewed this? | **No.** That is still to come before version 1.0. |

## Five levels of review

1. **Rules in the source code.** Tests search the program itself: no runtime dependencies, no foreign server, only three search commands, no code for decrypting in the web process.
2. **Attacks as tests.** Many of the [539 tests](tests.md) play an attacker. On GitHub, they run with every change.
3. **The test of the tests.** The [mutation tests](mutation-tests.md) build in 568 mistakes, among them many security holes, and expect every one to be noticed.
4. **Review by other agents.** In [24 rounds](review-rounds.md), agents that had not written the program looked for errors and attacked it while it was running. From round 2 on, others tried to refute almost every finding.
5. **CI/CD.** The [checks on GitHub](ci.md) search for credentials, analyze the program with CodeQL and check the workflows themselves.

## What CodeQL found

The first run on GitHub reported three places, all rated "high":

| Place | Report | What we did |
|---|---|---|
| `src/worker/vault.ts`, twice | The file with the secret was first checked and then opened by its name. In between, someone could have exchanged it. | Fixed. The file is opened once. Its kind, its rights and its content all come from that one opening. One of the two reports concerned the moment in which the file is created, and there an existing file was already refused. The hole was small: only someone who can write in the folder of the secret could have used it, and they could also put a secret of their own there. With the second upload, CodeQL closed both reports as fixed. |
| `src/web/public/shared.js` | A part of the login is stored readably in the browser. | On purpose, and unchanged. It is one of two halves. The other one is a cookie that no script can read, and neither is worth anything alone. The [reason](../SECURITY-CONCEPT.md) is that browsers send cookies to every port of a server, so another program there could collect the cookie, but never this half. |

## The Huntarr findings

The [public report on Huntarr 9.4.2](https://github.com/rfsbraz/huntarr-security-review) lists 20 single findings. Each became a rule here, and whatever can be tested today has a test.

✅ dealt with and tested · ⚠️ partly

| No. | Finding in Huntarr |  | In Retrievarr |
|---|---|---|---|
| 1 | Settings can be changed without signing in | ✅ | `routes` calls every address without a session |
| 2, 3 | Plex account can be linked and unlinked without signing in | ✅ | Does not exist, `routes` |
| 4 | Second factor of other accounts can be set up | ✅ | Does not exist yet, `routes` |
| 5 | Client claims "setup mode" | ✅ | `login` |
| 6 | Crafted ZIP file writes any file | ✅ | Nothing accepts files, `websites` |
| 7 | Setup can be restarted without signing in | ✅ | `login`, `races`, `sessions` |
| 8 | Forged `X-Forwarded-For` bypasses the login | ✅ | `guessing`, `routes` |
| 9 | Installer gives everyone full access | ⚠️ | `start`, partly checked only with simulated permissions |
| 10 | Credentials in the source code | ✅ | `source`, plus Gitleaks in CI |
| 11 | Answer contains the keys of all apps | ✅ | `secrets`, `start` |
| 12 | Path attack deletes folders | ✅ | `routes` |
| 13 | Exceptions by parts of a text | ✅ | `routes` |
| 14 | Weak password hash | ✅ | Argon2id, `login` |
| 15 | Weak recovery key | ✅ | Does not exist, `routes` |
| 16 | Network calls without a time limit | ✅ | `arr` |
| 17 | Unsafe XML | ✅ | Only JSON of a fixed form, `arr`, `robust` |
| 18 | Vulnerable dependency | ✅ | None at runtime. The scans of packages and image on GitHub block merging |
| 19 | Unsecured build chain | ✅ | CI builds, tests and scans the image. After a human has approved it, the same image is published with a proof of origin |
| 20 | Container runs as root | ✅ | Two users without root rights, `container`, `image`. Starting as root is refused |

## The most serious errors we made ourselves

Both concerned the protection of the library, not the login or the keys. All others are under [review rounds](review-rounds.md#what-was-found).

| Round | Error | Today |
|---|---|---|
| 6 | With a full disk, the emergency stop failed. | It takes effect in memory at once and is stored as soon as that is possible again. |
| 7 | Vanished files were searched for up to six hours before anyone noticed. | If a file is missing at the last look before a search, the whole library is checked first. |
| 15 | The same error, found by a second reviewer independently. | See the rows above. |
| 15 | If the clock is set forward and the program is restarted, one more daily limit is possible. The documents promised otherwise. | Not fixed, because it needs a wrong clock at exactly the wrong moment. It is a [known limit](../SECURITY-CONCEPT.md). |
| 16 | The new way took another computer for a changed clock and forgot the limits. | The new way was withdrawn before any upload. |
| 22 | The version of Bun stood in one place only, but the list of the mutation tests still held the old checksum. Every update that Dependabot suggests would have failed as before. | The list no longer contains checksums from the `Dockerfile`, and a test makes sure of that. |
| 22 | The same error, found by a second reviewer independently. | See the row above. |

## What the agents tried

Three points partly succeeded at first. Two of them are fixed, the third is limited. They are marked, everything else never succeeded:

- Redirecting a stored key to a foreign server, through the page and directly in the database.
- Finding the key in answers, error messages, log and files, also in a different spelling. *In round 4 this partly succeeded through an error message, see above.*
- Repeating the setup, also with many requests at the same moment.
- Getting past the login with forged headers, similar paths, wrong methods and broken requests.
- Having a foreign website act for a signed-in user.
- Running code on the page through crafted movie titles.
- Disguising blocked addresses: decimal, hexadecimal, octal or wrapped in IPv6. *In round 1, one IPv6 form was still open.*
- Filling the memory with endless answers, uploads or connections. *In rounds 1, 3 and 4 this succeeded with huge answers. Today the use per app is limited: to about half a gigabyte permanently, and to a good gigabyte for a short time.*
- Overtaking the emergency stop at the moment of sending.

The details are at the end of every [report](review-rounds.md#the-rounds).

## What was not checked

- **Everyday use on Linux and in containers.** All tests passed on Linux in the [first run on GitHub](ci.md#the-first-run), but nobody has used the program or the containers there for longer yet.
- **A real attack from outside**, for example by a human with experience in penetration tests.
- **The results of real searches.** The first ones in a real Sonarr started downloads. Whether all of them were imported correctly has not been evaluated yet.
- **The login since round 3.** In round 4, a safety filter of the AI provider ended the agent that was to attack it. This is [openly documented](reports/round-04.md#ended-early). Rounds 5 to 24 left it out as well, apart from parts of the sessions. There, the corrections from round 3 are covered only by the project's own tests.

Which weaknesses are known and remain is in the [security concept](../SECURITY-CONCEPT.md#11-state-of-version-04) under "Known limits".
