# Round 22: one place for the version of Bun

[← All review rounds](../review-rounds.md)

Three reviewers, three second opinions: protection against an exchanged Bun, Linux and Windows on GitHub, and the tests with the texts.

|  |  |
|---|---|
| Start | Dec 28, 15:24 (CET) |
| Duration | 11 min |
| Findings | 10, of which 9 were justified |
| Agents | 6, 0:30 h in total |
| Reasoning | level xhigh, 0:08 h of pure thinking time |
| Tool calls | 132 |
| Prompts | [prompts/round-22](../../prompts/round-22/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Supply chain

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A preview version (canary) of Bun passes as the finished version, on Linux and Windows | medium | confirmed as **low** |
| 2 | On Linux nobody checks a signature any more, and the image now tests itself. The document calls only Windows weaker | medium | confirmed as **low** |
| 3 | The test for the key of Bun does not notice a second key in the same file | low | confirmed |
| 4 | The document does not say that a withdrawn key stays valid here, nor what happens when Bun gets a new one | low | confirmed |

<details>
<summary><b>1.</b> A preview version (canary) of Bun passes as the finished version, on Linux and Windows</summary>

**Place:** .github/actions/bun/action.yml:46

**What happens:** The last safeguard compares `bun --version`. Bun leaves the canary part out there on purpose, so a preview build of 1.5.1 reports plain "1.5.1".
Windows: somebody who can exchange files on the release page, but does not have the key, puts the zip and SHASUMS256.txt.asc of an earlier canary into release bun-v1.5.1. The signature is genuine, the file name is the same, the checksum fits and the version fits.
Linux: a pull request writes `oven/bun:1.5.1-distroless@sha256:<digest of canary-distroless>`. Docker ignores the tag, and nobody can see it in the digest. If merged, the preview version also gets into the published image.
Before the change, the recorded checksums excluded this for the Bun that runs the checks. The sentence in bun-doku.md, line 8, that Bun has to be the version that the Dockerfile names is therefore not quite true.

**Evidence:**

1. SHASUMS256.txt.asc of the release "canary" (signed 28 Dec 2026) verified with oven.gpg from the repo: exit 0, Good signature from Robobun, key F3DCC08A8572C0749B3E18888EAB4D40A7B22B59. It contains a line for bun-windows-x64.zip.
2. Bun source, src/bun\_core/Global.rs line 472 at bun-v1.5.0 and unchanged on main: package\_json\_version "Does not have the canary tag". print\_version\_and\_exit prints exactly this. Only `--revision` prints "1.0.0-canary.12+abcdefghi".
3. package.json on main already says 1.5.1, and Docker Hub has the tag canary-distroless (sha256:16635319c1331d7266bec24f9108069e7828fbc15200ce95972c7eac751fe6a9).
4. I ran the step's own script for Linux with this digest under the name 1.5.1-distroless and a docker stand-in that answers as Bun does according to its source: exit 0, path written. I did not run a real canary.

**Suggestion:** Compare the revision:
  found=$("$folder/bun" --revision)
  \[ "${found%+\*}" = "$version" \] \|\| { echo "::error::This is Bun $found, not $version"; exit 1; }
Tried out: 1.5.1-canary.7+abc and 1.5.0+abc are refused, 1.5.1+abc passes. The real Bun here prints 1.4.5+a7733435c. Adapt the string in test/image.test.ts line 51 and the built-in mistake in dev/prove-tests.ts line 610, and add one that goes back to --version.

**Second opinion (confirmed as low):** The facts are right. I verified them myself:
- The signed list of the release "canary" passes gpgv with the key from the repo (exit 0) and contains bun-windows-x64.zip.
- In Global.rs at bun-v1.5.0 and on main, package\_json\_version "does not have the canary tag". Only --revision shows the canary part.
- package.json on main already says 1.5.1, and the tag canary-distroless exists. I did not run a real canary.

So the last comparison does not do quite what the document says ("Bun has to be the version that the Dockerfile names").

Medium is exaggerated:
- What gets in is always a genuine build by the makers of Bun, never foreign code.
- Dependabot takes the digest that belongs to the tag, so there is no harmless way into this state. Either a person writes a wrong digest into the Dockerfile by hand, or somebody can change files on Bun's release page and uses that only to put a genuine preview into Windows tests with read rights.
- For the published image the gap is not new. dev/check-image.ts line 168 also compares only --version with Bun.version, so a canary digest under a finished tag passed before, too. Only the Bun that runs the checks was better protected before, by the recorded checksums.

It is still worth fixing, because it costs one line.

**Suggestion of the second opinion:** Same idea, but with fewer places to change:
  found=$("$folder/bun" --revision)
  found=${found%+\*}
The comparison and the error message below stay as they are. So the string in test/image.test.ts line 51 and the built-in mistake 'an older Bun passes as a new one' stay valid, too. Tried in my folder: 1.5.1-canary.7+abc and 1.5.0+abc are refused, 1.5.1+abc passes, the real Bun gives 1.4.5, and image.test.ts has 12 pass. The stand-ins in probe.sh print the plain version, which still fits.

The existing test does not notice a return to --version. So add 'found=$("$folder/bun" --revision)\n' to the list of steps in the test, and one built-in mistake that changes --revision back to --version. dev/check-image.ts needs no change, because the image is built from the same digest.

</details>

<details>
<summary><b>2.</b> On Linux nobody checks a signature any more, and the image now tests itself. The document calls only Windows weaker</summary>

**Place:** .github/actions/bun/action.yml:24

**What happens:** Somebody gets the right to push to oven/bun on Docker Hub, but has neither the signing key nor the release page. They publish a manipulated 1.5.1-distroless that reports 1.5.1. After the seven days of waiting, Dependabot suggests tag and digest. All Linux jobs, including the mutation tests and dev/check-image.ts, now run with this manipulated Bun, which can report success for everything. Windows runs with the genuine file from GitHub and is green as well. So "All checks passed" is green, and after the merge a release publishes this Bun.
Before, the image was not checked against the signature either. But the checks ran with a Bun from a second source (GitHub release, checksum recorded by a person), and the pull request stayed red until somebody had looked that checksum up. This independent view is gone. bun-doku.md presents Linux only as an improvement and says "a little less than before" only about Windows.

**Evidence:** Old action.yml in the difference: Linux took bun-linux-x64.zip from the GitHub release and compared it with a recorded sha256. New action.yml, Linux branch: only docker pull, create and cp, no gpgv. dev/check-image.ts line 168 compares the version in the image with Bun.version of the runner, and both now come from the same image. The missing check is possible: Bun's own dockerhub/distroless/Dockerfile (tag bun-v1.5.0) takes bun-linux-x64-baseline.zip from the signed release for amd64, and your echt.ts showed that the file in the image is byte for byte the same for 1.4.5 and 1.5.0.

**Suggestion:** Better: check the signature on Linux too, at least in the job "image". Load SHASUMS256.txt.asc and bun-linux-x64-baseline.zip of this version, use the same gpgv and sha256sum lines as on Windows, then: unzip -p bun-linux-x64-baseline.zip bun-linux-x64-baseline/bun \| cmp - "$folder/bun". Do this before Bun is started for the first time. That would also protect the published image, which it was not before.
At least: say in bun-doku.md that on Linux the checks and the image now come from one source, that only the checksum from Docker Hub counts there, and that an image exchanged on Docker Hub before Dependabot suggests it would not be noticed.

**Second opinion (confirmed as low):** The description of the code is right. The Linux branch has only pull, create and cp. Before, the Bun of the checks came from the GitHub release with a recorded checksum. Now the checks and the image depend on the same digest from Docker Hub, and the document does not say so.

But the main damage in the scenario, a release that publishes a manipulated Bun, was just as possible before:
- The image was already built from the Docker Hub digest. Nobody compared the file in it with the signed release.
- The checksum that a person looked up was that of the zip on GitHub. It says nothing about the image.
- The only comparison was --version in dev/check-image.ts line 168, which a manipulated Bun simply answers correctly. A back door that behaves normally in the tests would have been green before, too.

What is really lost is smaller: a second Bun that would notice crude manipulation from outside, and a person who has to stop at every new version. The jobs that run this Bun have only 'contents: read', and the publishing job does not run Bun on its runner. So this is no medium fault of the change. It is a missing sentence in the document, plus a good opportunity: with the key now in the repository, the published image could be protected for the first time.

**Suggestion of the second opinion:** The check is worth adding, best as one common way for both systems instead of a special case in the job "image":
1. Choose the name by system: Linux bun-linux-x64-baseline, Windows bun-windows-x64.
2. Then the same lines for both: dearmor, curl, gpgv, grep and sha256sum, unpack.
3. On Linux, additionally take the file out of the image and compare it with cmp before Bun is started for the first time.

This fits Bun's own dockerhub/distroless/Dockerfile at bun-v1.5.0, which takes x64-baseline for amd64. The name occurs exactly once in the signed lists of 1.4.5 and 1.5.0, and echt.ts showed equality for both. I have not run this script as a whole. The price: if Bun takes another build for its image one day, the check goes red and needs a person, which is the safe direction.

If that is too much, one sentence in the Linux paragraph is enough, for example: "So the checks no longer have a Bun from a second source: if somebody exchanged the image on Docker Hub before Dependabot suggests it, they would not notice."

</details>

<details>
<summary><b>3.</b> The test for the key of Bun does not notice a second key in the same file</summary>

**Place:** test/image.test.ts:65

**What happens:** A pull request "renews" oven.asc and adds a second key behind the genuine one. In the difference this is only unreadable base64, and the test "knows the makers of Bun by their key" stays green. From then on gpgv also accepts lists signed by the second key. To use it, somebody would also have to exchange the files on Bun's release page, so this is only one of two steps. But the test exists to prevent exactly this one.

**Evidence:** In my folder I replaced oven.asc once with both keys in one block and once with the second key as a block of its own behind it. `bun test test/image.test.ts` gave 12 pass, 0 fail both times. With both files, after the same gpg --dearmor as in the action, gpgv accepted a list signed only by the second key: exit 0. The test calculates the fingerprint of the first packet only, and the built-in mistake in dev/prove-tests.ts line 611 also changes only that one.

**Suggestion:** Compare the whole file in the test, for example its sha256 (without \r), in addition to the fingerprint. Add a built-in mistake that appends a second key. `--assert-signer`, which Bun itself uses with gpg, does not exist in gpgv 2.4.9 ("invalid option").

**Second opinion (confirmed):** Reproduced in my folder. I appended the exported block of a second key to oven.asc. test/image.test.ts still gave 12 pass, 0 fail. The same gpg --dearmor as in the action accepted the file, and gpgv then accepted a list signed only by the second key (exit 0, "Good signature"). The test calculates the fingerprint of the first packet only.

Low is right. It takes a merged pull request that changes oven.asc and also access to Bun's release page, and it affects only the Windows checks, from which nothing is published. Whoever can change oven.asc in a pull request can also change the test, but that would be visible in plain text, while a second key is only more base64. The test exists for exactly this file, so it should cover all of it.

**Suggestion of the second opinion:** Comparing the whole file in the test is the simplest way. The sha256 of the current oven.asc without \r is cf0ec54ad2f5b74f3b03d98b426d473bf45d6458bcacc60df6e5caaff8ffcaea. read() in the test already turns \r\n into \n. Keep the fingerprint, because a person can compare that with Bun's own Dockerfile. Add a built-in mistake that appends something behind '-----END PGP PUBLIC KEY BLOCK-----'.

An alternative at run time, which corresponds to --assert-signer: call gpgv with --status-fd and demand the line '\[GNUPG:\] VALIDSIG F3DCC08A8572C0749B3E18888EAB4D40A7B22B59'. gpgv 2.4.9 prints such a line with the full fingerprint. That is more script for the same gain, so the test is enough.

</details>

<details>
<summary><b>4.</b> The document does not say that a withdrawn key stays valid here, nor what happens when Bun gets a new one</summary>

**Place:** bun-doku.md:7

**What happens:** Bun's key is stolen, and its makers withdraw it. The step keeps accepting everything signed with it, because the key lies fixed in the repository and nobody asks whether it still counts. Somebody with the stolen key and access to the release page gets a foreign Bun into the Windows checks. The sentence "a file that they exchange and sign again would not be noticed" covers only the makers themselves.
The other way round, if the makers change to a new key, the Windows job fails for every new version until a person replaces oven.asc. That is the safe direction, but whoever sees the red check finds no explanation.

**Evidence:** Tried with keys of my own and gpgv 2.4.9: a key exported after its withdrawal gives exit 0 and "Good signature", an expired key gives exit 0 as well. The manual says the same: gpgv "does not check for expired or revoked keys" (https://www.gnupg.org/documentation/manuals/gnupg/gpgv.html). A list from an unknown key fails (runde11 in bunprobe: "No public key").

**Suggestion:** Add two sentences to the Windows paragraph, for example: "The same goes for anyone who has stolen their key, even after they have withdrawn it: nothing asks for that. If they take a new key, this check fails until oven.asc, its fingerprint in the action and in the test have been replaced by hand."

**Second opinion (confirmed):** Both statements are right. With a key of my own that I had withdrawn, gpgv 2.4.9 still says "Good signature", exit 0. The manual says that gpgv "does not check for expired or revoked keys". A list signed by a key that is not in the file ends with "No public key", exit 2, so after a change of key the Windows job stays red until a person acts. Neither bun-doku.md nor the action says this.

It is only a gap in the explanation, not a fault in the step. The stolen key is the less important half: it also needs access to Bun's release page, it affects only Windows checks that publish nothing, and the document already admits the similar case of files that are exchanged and signed again. A key fixed in the repository cannot learn of a withdrawal anyway. The useful half is the new key, because then somebody stands in front of a red check. The present key has no expiry date, so this does not happen on a known day.

**Suggestion of the second opinion:** One short sentence for each half is enough:
- In bun-doku.md, extend the existing sentence: "a file that they, or somebody who has stolen their key, exchange and sign again would not be noticed."
- About the new key, best in the comment in action.yml next to the fingerprint, because whoever sees "No public key" in the log looks there: "If they take a new key, this fails until oven.asc and the fingerprint here and in test/image.test.ts are replaced by hand." The comment already says where the new key can be found, in Bun's own Dockerfile.

</details>

## Linux and Windows

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Every pull request of Dependabot for Bun still fails: the mutation tests hold the digest from the Dockerfile | high | confirmed |
| 2 | Pull request 5 does not bring itself up to date after the merge, and running its checks again does not help | low | **rejected** |

<details>
<summary><b>1.</b> Every pull request of Dependabot for Bun still fails: the mutation tests hold the digest from the Dockerfile</summary>

**Place:** dev/prove-tests.ts:603

**What happens:** The change is merged and pull request 5 is brought up to date. Its Dockerfile now has 1.5.0-distroless@sha256:68cb4f... The entry 'the image is built on any Bun' looks for the literal text '-distroless@sha256:3a210956...' (the digest of 1.4.5) and does not find it. prove-tests.ts prints OUTDATED and ends with exit code 1. So one of the four 'Mutation tests' jobs is red, 'All checks passed' is red, and the pull request cannot be merged, whether Bun 1.5.0 works or not. This is the very problem that the change is meant to solve. The digest is a second place that Dependabot cannot change. Line 612 has the same problem with the digest of gcr.io/distroless/base-nossl-debian13: a pull request for a newer base image would fail in the same way.

**Evidence:** In my copy of r2 I changed only the first FROM line to the one from pull request 5 (https://github.com/k0lp4tzki/retrievarr/pull/5.diff). 'bun test test/image.test.ts': 12 pass. 'bun dev/prove-tests.ts --part=3/4': 'OUTDATED  the image is built on any Bun  -&gt;  Dockerfile', exit 1. 'bun dev/prove-tests.ts image': the same, exit 1. The cause is withMistake(), which returns null if the text does not occur exactly once, and the loop after it, which exits with 1. For line 612: dependabot-core, docker/lib/dependabot/docker/update\_checker.rb lines 176 to 178, takes the digest of 'latest' for an image that is named by digest only, so such pull requests are to be expected.

**Suggestion:** Name no digest in the two entries. Line 603: '-distroless@sha256:' becomes '-distroless@'. Line 612: '\nFROM gcr.io/distroless/base-nossl-debian13@sha256:' becomes '\nFROM bun@sha256:'. I tried both with the current Dockerfile and with the one from pull request 5: 2 of 2 mistakes were noticed each time. A small test that dev/prove-tests.ts contains no digest from the Dockerfile would keep this from coming back.

**Second opinion (confirmed):** Reproduced in my copy. With the first FROM line of pull request 5 (1.5.0-distroless@sha256:68cb4f...), test/image.test.ts passes (12 of 12). But 'bun dev/prove-tests.ts --part=3/4' prints 'OUTDATED  the image is built on any Bun  -&gt;  Dockerfile' and ends with exit code 1. The cause is withMistake(): it returns null if the text does not occur exactly once, and the loop after it exits with 1. So one 'Mutation tests' job is red, and with it 'All checks passed', which the ruleset demands. Every new version of Bun has a new digest, so this happens to every such pull request, whether that Bun works or not. The change therefore misses its only purpose, which is why 'high' is right. The two entries are older than this change, but it claims that the Dockerfile is now the only place, and that is not true: dev/prove-tests.ts is the only other file in r2 that holds the digests.

Line 612 also reproduced: with another digest for gcr.io/distroless/base-nossl-debian13 it prints 'OUTDATED  the image keeps the old libraries of the system' and exits with 1. The source of dependabot-core confirms that an image named only by its digest is compared with the tag 'latest', so such pull requests will come. None is due today: 'latest' at gcr.io still has the digest aab9cf53... that is in the Dockerfile.

**Suggestion of the second opinion:** Same idea as the reported fix, but with mistakes that stay realistic. The reported replacements produce '-distroless@68cb...' and 'FROM bun@sha256:...', which are no valid Dockerfile lines for what the entries describe. Better:
Line 603: '-distroless@sha256:' becomes '-distroless AS bun\n#'
Line 612: 'FROM gcr.io/distroless/base-nossl-debian13@sha256:' becomes 'FROM bun\n#'
The rest of the old line turns into a comment, so the result is exactly 'FROM oven/bun:&lt;version&gt;-distroless AS bun' and 'FROM bun', and no digest is named. Tried with the current Dockerfile, with the one from pull request 5 and with another digest for the base image: 2 of 2 mistakes noticed each time. The reported fix also works (2 of 2 with the Dockerfile of pull request 5).
Optional, against a relapse, one line in the test 'and all checks use the same Bun' of test/image.test.ts (not tried out): for (const digest of dockerfile.match(/\[0-9a-f\]{64}/g) ?? \[\]) expect(read('dev/prove-tests.ts')).not.toContain(digest);

</details>

<details>
<summary><b>2.</b> Pull request 5 does not bring itself up to date after the merge, and running its checks again does not help</summary>

**Place:** .github/dependabot.yml:14

**What happens:** The owner merges this change and expects pull request 5 to turn green, or presses 're-run' on its failed checks. The re-run uses the old commit with the old action, so it fails again. Dependabot does not react at once either, because there is no conflict. The ruleset also demands that the branch is up to date with main (strict\_required\_status\_checks\_policy: true), so the pull request stays blocked until its branch is renewed.

**Evidence:** git merge-file with the new Dockerfile, the common base d3772eb and the Dockerfile of pull request 5: 0 conflicts. GitHub docs, dependabot-options-reference, section rebase-strategy: Dependabot looks for changes when the schedule runs, when a closed pull request is reopened, when target-branch changes, or when there is a conflict after a push. The schedule here is weekly. GitHub docs, re-run-workflows-and-jobs: a re-run uses the same GITHUB\_SHA as the original event. The API shows the branch of pull request 5 as 3 commits behind main, and some of its jobs were already run again on 2026-12-28 at 13:10 UTC and failed.

**Suggestion:** No change to the code is needed. After the merge (and after finding 1 is fixed), the owner writes the comment '@dependabot rebase' in pull request 5. That is better than the button 'Update branch', because Dependabot stops rebasing a branch once others have pushed commits to it. One sentence about this in the new section of docs/ci.md would help, since that section links to this pull request.

**Second opinion (rejected):** The parts about GitHub are right, but the main claim is not shown and is probably wrong, and nothing in the change is defective.

Right: a re-run uses the same GITHUB\_SHA (GitHub docs), the live ruleset has strict\_required\_status\_checks\_policy: true, the branch is 3 commits behind main, and the new Dockerfile merges with the one of pull request 5 without a conflict (git merge-file: 0 conflicts).

Overlooked: this change edits .github/dependabot.yml itself (the comment above the docker entry). The GitHub docs (enterprise-server 3.9, configuration options for the dependabot.yml file) say: 'When you add or update the dependabot.yml file, this triggers an immediate check for version updates.' This repository shows it: pull request 4 changed dependabot.yml and was merged on 2026-12-27 at 10:47:35 UTC, and at 10:47:41 the three Dependabot runs for docker, bun and github\_actions started. Pull request 6 did not touch the file, and no Dependabot run followed. So the statement that Dependabot does not react at once because there is no conflict does not hold: a check right after the merge is to be expected. By the docs, a check for version updates is also the occasion on which Dependabot renews open pull requests.

Not proven: that this check really rebases pull request 5, or that a change of a comment alone is enough to start it. If it does not happen, the damage is one comment in one pull request, once.

**Suggestion of the second opinion:** No change to the code or to docs/ci.md; a sentence there about a single pull request would soon be out of date. Fix finding 1 before the merge, because otherwise the renewed pull request 5 fails again. After the merge, wait a few minutes. If the branch of pull request 5 was not renewed by then, the owner writes '@dependabot rebase' there. That is better than the button 'Update branch', because Dependabot stops rebasing once others have pushed commits to its branch.

</details>

## Tests and texts

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | Dependabot's pull request for Bun still fails: the mutation list holds the old digest of the Dockerfile | high | confirmed |
| 2 | The test of the action misses changes that switch off the check of the signature, the checksum or the version | medium | confirmed as **low** |
| 3 | A second key in oven.asc goes unnoticed, and gpgv then trusts it as well | medium | confirmed as **low** |
| 4 | 'Before, it was another build of the same version' is not true | low | confirmed |

<details>
<summary><b>1.</b> Dependabot's pull request for Bun still fails: the mutation list holds the old digest of the Dockerfile</summary>

**Place:** dev/prove-tests.ts:603

**What happens:** Dependabot changes the first FROM line to 1.5.0 with its real digest, as in pull request 5. The entry 'the image is built on any Bun' looks for the text '-distroless@sha256:3a210956...' in the Dockerfile and no longer finds it. dev/prove-tests.ts then reports OUTDATED and exits with 1. So one of the four mutation jobs is red, 'All checks passed' is red, and the pull request cannot be merged, whether Bun 1.5.0 works or not. That is exactly what this change is meant to end. Line 612 has the same problem with the digest of gcr.io/distroless/base-nossl-debian13, which Dependabot renews as well. Both entries are older than this change, but the old equality test hid them.

**Evidence:** With only the FROM line changed to 1.5.0@sha256:68cb4fac..., 'bun dev/prove-tests.ts' printed 'OUTDATED  the image is built on any Bun  -&gt;  Dockerfile' and ended with exit code 1. With only the base digest changed, it printed 'OUTDATED  the image keeps the old libraries of the system  -&gt;  Dockerfile'. In the real run of pull request 5 (52097215828), 'Mutation tests (1 of 4)' and '(2 of 4)' failed besides the ordinary tests. I could not read their logs. For images without a tag, update\_checker.rb of dependabot-core sets the digest to that of 'latest'.

**Suggestion:** Do not name the digests. Line 603: '-distroless@sha256:' -&gt; '-distroless AS bun\n#'. Line 612: 'FROM gcr.io/distroless/base-nossl-debian13@sha256:' -&gt; 'FROM bun\n#'. Tried out: all 10 entries about Bun and the base are noticed, both with the present Dockerfile and with both digests renewed. It would also help to run dev/prove-tests.ts once with the FROM line of 1.5.0 before the upload.

**Second opinion (confirmed):** Reproduced. In my copy I changed only the first FROM line to the one that pull request 5 really contains (1.5.0-distroless@sha256:68cb4fac...). 'bun dev/prove-tests.ts image' then printed 'OUTDATED  the image is built on any Bun  -&gt;  Dockerfile' and ended with code 1. With only the digest of base-nossl-debian13 changed, it printed 'OUTDATED  the image keeps the old libraries of the system  -&gt;  Dockerfile', also code 1. withMistake() returns null as soon as the search text is not there exactly once, and the script ends before any test runs. On Linux the first entry is in part 2 of 4, the second in part 3 of 4. The job 'passed' demands success from all 10 jobs, so the pull request stays blocked whether Bun 1.5.0 works or not. The base image is affected too: for a FROM with a digest and no tag, update\_checker.rb of dependabot-core takes the digest of 'latest'. Both entries are older than this change, but the change does not reach its declared goal as long as they stay. That justifies 'high', although nothing insecure or wrong gets published. The run of pull request 5 also failed in the image job, at 'Start it as users do, and attack it'. I could not read its log. A likely cause is that dev/check-image.ts compares the Bun in the image with the running one, and the new action removes that difference.

**Suggestion of the second opinion:** The proposed fix works. Line 603: '-distroless@sha256:' -&gt; '-distroless AS bun\n#'. Line 612: 'FROM gcr.io/distroless/base-nossl-debian13@sha256:' -&gt; 'FROM bun\n#'. I tried it with the present Dockerfile and with both digests renewed: all 10 entries that match 'Bun' and the entry for the base were noticed each time. No other entry in dev/prove-tests.ts names a digest or version from the Dockerfile. 'version=1.4.5' in line 605 is only the replacement text and does no harm. Before the upload, run 'bun dev/prove-tests.ts image' once with the FROM line of 1.5.0.

</details>

<details>
<summary><b>2.</b> The test of the action misses changes that switch off the check of the signature, the checksum or the version</summary>

**Place:** test/image.test.ts:47

**What happens:** The comment says 'In this order, and nothing of it left out. Bash stops at the first line that fails.' Neither is ensured. (1) The line found=$("$folder/bun" --version) is not in the list. With found=$version, the version is compared with itself, and an old signed Bun passes as a new one. (2) Nobody looks at the shell. With 'shell: bash {0}' or a 'set +e', Bash goes on after a failed gpgv or sha256sum. (3) Because only the order is checked, new lines may stand in between: signed.txt overwritten with the unsigned SHASUMS256.txt after gpgv, the zip loaded again after the checksum, the digest cut off after image=, or Bun exchanged after docker cp. All tests stay green each time.

**Evidence:** Each of these changes was made in my copy, and test/image.test.ts passed 12 of 12 every time. I ran three cases with an adapted probe.sh and real gpgv. Without -e and with a foreign signature: 'gpgv: Can't check signature: No public key', then exit code 0 and the path was written. Without -e and with another file: 'bun-windows-x64.zip: FAILED', then exit code 0 and the path was written. With found=$version and 9.9.9 in the Dockerfile, but Bun 1.4.5 in the zip: exit code 0 and the path was written.

**Suggestion:** Check get.shell for 'bash' and that the script starts with 'pattern='. Remove the comment lines from the script and compare connected pieces instead of single lines: from image= to 'Linux)' and docker pull, from docker create to 'cd "$folder"', from gpgv to the ';;' after mv, and from esac over found= to GITHUB\_PATH. Tried out: this notices all the changes named here, and the present action passes. An entry in dev/prove-tests.ts for 'found=$version' and one for 'shell: bash {0}' would keep it that way.

**Second opinion (confirmed as low):** The facts are right. In my copy, test/image.test.ts passed 12 of 12 with each of these changes: found=$version, 'shell: bash {0}', 'set +e' at the start, signed.txt overwritten before the grep, the zip loaded again after the checksum, and the digest cut off after image=. With real gpgv in an adapted probe.sh, 'set +e' with a foreign signature, 'set +e' with a wrong file, and found=$version with 9.9.9 in the Dockerfile all ended with the path written. The unchanged action refused the 9.9.9 case. So the comment 'nothing of it left out. Bash stops at the first line that fails' promises more than the test ensures. 'Medium' is exaggerated, though. The action as it stands is correct, and nothing goes wrong today. Each case needs a deliberate edit of action.yml in a reviewed pull request, and whoever makes that edit can change the test as well. The cases under (3) are added lines, and a test that looks for expected lines can never rule those out completely. The real gaps are the missing found= line and the unchecked shell.

**Suggestion of the second opinion:** A small addition is enough for the real gaps. (a) In the list of steps, replace '"$found" = "$version" \] \|\| {' with '\nfound=$("$folder/bun" --version)\n\[ "$found" = "$version" \] \|\| {'. (b) Before the loop, add expect(get.shell).toBe('bash'), expect(script).toStartWith("pattern='") and expect(script).not.toMatch(/\bset \+/). Tried out: found=$version, 'shell: bash {0}' and 'set +e' are then noticed, and the present action passes. (c) If wanted, join the gpgv line and the grep line into one connected step, so that nothing fits between signature and checksum (not tried). Add entries to dev/prove-tests.ts for found=$version and for the shell. Comparing the whole script in connected pieces also works, but makes every harmless edit of the action more laborious.

</details>

<details>
<summary><b>3.</b> A second key in oven.asc goes unnoticed, and gpgv then trusts it as well</summary>

**Place:** test/image.test.ts:61

**What happens:** Someone appends another public key block to .github/actions/bun/oven.asc, for example as a supposed new key of Bun. The test 'knows the makers of Bun by their key' reads only the first packet and stays green. gpg --dearmor puts both keys into oven.gpg, and gpgv accepts a list signed by either one. On Windows, a Bun signed by a stranger then gets into the checks.

**Evidence:** I appended a self-made second key to oven.asc. 'gpg --show-keys' listed two primary keys, F3DCC08A... and 0F2E296D..., and test/image.test.ts passed 12 of 12. In the adapted probe.sh with two keys in the file, an exchanged zip and a list signed only by the second key gave 'gpgv: Good signature from "fremd@test"', exit code 0, and the path was written. A checksum over the decoded bytes does not help: the test's decoding does not get as far as the second block, and it still passed.

**Suggestion:** Also compare the checksum of the whole text of the file in the test: expect(createHash('sha256').update(read('.github/actions/bun/oven.asc')).digest('hex')).toBe('cf0ec54ad2f5b74f3b03d98b426d473bf45d6458bcacc60df6e5caaff8ffcaea'). Tried out: the present file passes, and the second block is noticed. An entry in dev/prove-tests.ts that appends something to the key would fit, too.

**Second opinion (confirmed as low):** Reproduced. With a self-made second key block appended to oven.asc, gpg --dearmor took over both keys. gpgv then reported 'Good signature from "fremd@test"' for a list signed only by the stranger, and the exchanged zip was accepted with the path written. The same happens when both keys are in one single block, so counting the BEGIN lines would not be enough. With a second key block in the file, test/image.test.ts passed 12 of 12. The gap is real, because nobody can review a base64 block by eye and this test exists for exactly that. 'Medium' is too high: the attack needs a merged change to the key file and also an exchanged file in the release of oven-sh/bun. It only reaches the test job on Windows, which has read access to the contents, and nothing published is made there. On Linux the key is not used at all.

**Suggestion of the second opinion:** The proposed fix is right and the simplest one: in the test, also compare the SHA-256 of the whole file as text, cf0ec54ad2f5b74f3b03d98b426d473bf45d6458bcacc60df6e5caaff8ffcaea. read() already evens out the line endings. Tried out: the present file passes, and an appended foreign block is noticed. Keep the calculated fingerprint, because it shows whose key it is. One entry in dev/prove-tests.ts that adds something to the end of the key file is enough.

</details>

<details>
<summary><b>4.</b> 'Before, it was another build of the same version' is not true</summary>

**Place:** &lt;workspace&gt;/bun-doku.md:6

**What happens:** The new section of docs/ci.md says that the tests on Linux used another build of Bun until now than the one in the image. Readers would conclude that the earlier versions were tested with a different program than the one published. In fact, both were the same file, only from two archives with different names.

**Evidence:** I loaded both archives in memory and unpacked them. For 1.4.5, bun-linux-x64/bun (the zip used until now, 94559b3b...) and bun-linux-x64-baseline/bun (the one that Bun's Dockerfile puts into the image) both have 107394952 bytes and the SHA-256 f05d28a3862f4b84395c7fa32480b835dd47482e80b7e7a49a115227f0c06083. They are also identical for 1.5.0 (323303f7...). docs/installation.mdx of Bun 1.4.5 says that there is a single x64 binary per platform and that the -baseline files are kept as aliases of it.

**Suggestion:** Leave the sentence out, or write for example: 'Before, it came from another archive of the same release. The file in it was the same, but nothing checked that.'

**Second opinion (confirmed):** Confirmed by unpacking the archives in memory. For 1.4.5, bun-linux-x64.zip (94559b3b..., the one used until now) and bun-linux-x64-baseline.zip (dcb23a18..., the one that Bun's own Dockerfile for distroless loads) are different zip files. The program in both has 107394952 bytes and the SHA-256 f05d28a3862f4b84395c7fa32480b835dd47482e80b7e7a49a115227f0c06083. For 1.5.0 they are identical too (323303f7...). docs/installation.mdx of Bun 1.4.5 says that the -baseline files are kept as aliases of the single x64 binary. So the sentence in the documentation is wrong and makes the earlier releases look less well tested than they were. It has no effect on the program.

**Suggestion of the second opinion:** Simplest: delete the sentence 'Before, it was another build of the same version.' The sentence before it says all that matters. If the comparison is to stay: 'Before, it came from another archive of the same release. The program in it was the same, but nothing checked that.'

</details>

## What was checked, even without a finding

<details>
<summary>Supply chain</summary>

All experiments ran only in &lt;workspace&gt;/pruefer-10 (r2 untouched, my changed files put back). There is no docker here, and nothing ran on GitHub. I did not repeat echt.ts (byte comparison of image and signed release), so I rely on your result there.

WHAT gpgv DOES (2.4.9 in Git Bash, real key from the repo): I built 18 composed files, mostly from the genuine signed list of bun-v1.0.0. That list names no Windows file, so an injected line would stand alone in signed.txt. The cases were:
- unsigned message before or after the genuine list, armored and binary
- extra packet inside the signature block, before and after the signature
- text before, after, in the header, behind a NUL byte in the header, and inside the signed text
- two genuine lists in one file
- only unsigned, only a signature, empty, HTML
Exit code 0 together with foreign text in signed.txt never happened. Exit 0 came only for text or binary data around the genuine part, and then signed.txt held only the signed lines. A changed signed text gives exit 1, all other cases give 1 or 2. gpgv does write foreign text into signed.txt before it fails, but set -e stops the step there. I also read the published weaknesses of cleartext signatures (https://gpg.fail, pages notdash, nullbyte, formfeed, notsoclear, detached). Reading the text from --output, as this step does, is the right defence against those that forge the visible text.

BASH: I read every line for set -e, pipefail, command substitution, "\|\|", the for loop in the case branch and the empty grep. I found no error that is swallowed. The pattern lets only digits, dots and hex characters from the Dockerfile through, and GITHUB\_PATH gets a fixed path.

FOREIGN PULL REQUESTS: The workflows use pull\_request, not pull\_request\_target. According to GitHub, runs from forks get a read-only GITHUB\_TOKEN and no other secrets (https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows). Every job that uses this action has only contents: read. There is no cache, and a release builds and tests its own image in its own run. So such a run cannot change what a release publishes, only a merge can.

OLD VERSIONS: An older genuine list plus zip is refused by the version comparison. Preview versions are not, see the first finding.

COMPARED WITH BEFORE: On Windows the exact file is no longer fixed in the repository. On Linux the second, independent source is gone, and the text does not say so.

</details>

<details>
<summary>Linux and Windows</summary>

I found two things. A Bun pull request from Dependabot still cannot pass, and pull request 5 will not update itself after the merge. I found nothing that stops the new step itself from working on GitHub. I judged that from sources and local trials; the step has still not run there.

**Tried in &lt;workspace&gt;/pruefer-11**
- I put the FROM line of pull request 5 into the Dockerfile. test/image.test.ts passed (12 of 12), but dev/prove-tests.ts failed (finding 1). With the current Dockerfile, 24 of 24 image mistakes were noticed.
- The gpg and gpgv part works with an empty HOME, without GNUPGHOME, and with the real signed lists of 1.4.5 and 1.5.0. A key with CRLF gives the same keyring. .gitattributes in the repository sets eol=lf anyway.
- A three-way merge of the new Dockerfile with pull request 5 gives no conflict and the right result.
- Both changed files are restored and identical to r2. My runs of prove-tests that were cut off by a time limit may have left rtv-prove-\* folders in TEMP.

**Windows runner**
- The windows-2025 list of actions/runner-images names Git 2.56.1.windows.2 and C:\Program Files\Git\bin\bash.exe. This computer has the same Git version, and it contains gpg, gpgv, sha256sum, tr and grep. gnupg is in the package list of git-for-windows/build-extra.
- Both files that the step loads for 1.5.0 are there (HTTP 200).

**Linux and Docker**
- ubuntu-24.04 has Docker 28.0.4. The registry shows that both image digests are indexes with amd64 and arm64, and that the amd64 images have an entrypoint, so docker create needs no command.
- The docker cp documentation says the mode is kept and the file belongs to the calling user. So "sudo timeout 20 bun" should work as before.
- GitHub's docs (content/actions/reference/limits.md) say the Docker Hub limit is not applied to public images on GitHub-hosted runners. If Docker Hub is down, all jobs that use Bun on Linux now fail, not only the image job. The overall result was red in that case before, too.
- The image job removes its container. The compare in dev/check-image.ts line 168 fits the new step.
- The last successful run took about 1 to 4 minutes per job, far below the limits.

**zizmor, actionlint and CodeQL (read, not run)**
- In zizmor 1.33.1 the github-env finding covers the whole "run" key, so the ignore comment on that line counts, as it does today. I saw no other rule that fits the new script.
- As far as I know, actionlint does not check the script of a composite action. I did not look that up.
- The names around the SHA-1 in the test do not match CodeQL's lists for sensitive data.

**Dependabot**
- The diff of pull request 5 changes tag and digest together, so it understands the first FROM line.

**Not checked**
- Whether the program itself passes with Bun 1.5.0.
- Whether the baseline build behaves differently in the tests.

</details>

<details>
<summary>Tests and texts</summary>

Everything below ran in my own copy, which is byte for byte back at r2 for the five changed files I touched.

**Dependabot case.** I changed only the first FROM line to 1.5.0 with its real digest.
- test/image.test.ts passes 12 of 12. It is the only test file that reads the Dockerfile or the action.
- `bun run docs` passes. My copy has no docs folder, so this covered only the 5 documents in it.
- dev/prove-tests.ts stops with OUTDATED (finding 1).

**Changes to the action and the key.** I tried 23 changes to action.yml and oven.asc, not counting line ends. The tests noticed 4 and missed 19:
- `found=$version`
- `found=$(bun --version)`
- `shell: bash {0}`
- `set +e`
- `set +o pipefail`
- digest cut off after `image=`
- version overwritten after `version=`
- signed.txt overwritten after gpgv
- zip loaded again after the checksum
- Bun exchanged after docker cp
- Bun exchanged after unpacking
- a second step with setup-bun
- packages installed without --frozen-lockfile
- another key added to oven.gpg
- docker pull without the digest
- pattern that accepts a missing digest
- pattern without its end
- wrong FROM line without `exit 1`
- second key block in oven.asc

Not all of these do harm. For example, a pull without the digest is still followed by `docker create` with it.

**probe.sh.** An adapted copy gave 20 of 20. I then ran four of the harmful variants with real gpg and gpgv signatures.

**Line ends.** Windows line ends in the Dockerfile, action.yml and oven.asc pass the tests. The step itself also accepts them in the Dockerfile and in a key file.

**Facts looked up:**
- The key and its fingerprint are in Bun's own Dockerfile (raw.githubusercontent.com/oven-sh/bun/main/dockerhub/distroless/Dockerfile).
- gpgv accepts the real signed lists of 1.4.5 and 1.5.0 with oven.asc.
- I found no checksum or signature check in the README and the four source files of oven-sh/setup-bun that I searched.
- Dependabot also renews images that are named only by a digest (dependabot-core, docker/lib/dependabot/docker/update\_checker.rb).
- I read pull request 5 and its run 52097215828 through the public GitHub API.
- I compared the contents of bun-linux-x64.zip and bun-linux-x64-baseline.zip in memory for both versions.

**Other places that describe the old way.** Lines 169 and 174 of the published docs/ci.md still do. The prepared script e45.ts already replaces both, so I do not report them. The reports under docs/reports are historical.

**Not checked:** the step on GitHub itself, and real docker.

**Side effects.** For a few seconds I moved my working folder next to pruefer-12 and back again. The mutation tool may have left small rtv-prove-\* folders in the temp folder of Windows.

</details>
