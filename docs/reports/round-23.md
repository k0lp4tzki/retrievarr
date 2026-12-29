# Round 23: corrections from round 22

[← All review rounds](../review-rounds.md)

Two reviewers, two second opinions: the step that was built anew with its comparison with the image, and the tests with the goal.

|  |  |
|---|---|
| Start | Dec 28, 15:41 (CET) |
| Duration | 13 min |
| Findings | 12, of which 10 were justified |
| Agents | 4, 0:22 h in total |
| Reasoning | level xhigh, 0:09 h of pure thinking time |
| Tool calls | 99 |
| Prompts | [prompts/round-23](../../prompts/round-23/) |

> The original words of the agents. Only paths, keys, the versions of the owner's apps, details about the real library and a few details about the computer were removed, each marked where it stood. The documents and their file names were in German until December 26, 2026, so the agents quote German text and [old file names](../development.md#old-file-names).

## Step and image

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | A foreign Bun from the official image runs as root during the build, before anyone compares it, and can get into the published image with all checks green | high | confirmed as **medium** |
| 2 | On Linux, the comparison with the image does not notice a stolen signing key, because the suspected Bun does the comparing itself | medium | confirmed as **low** |
| 3 | docker cp copies a symbolic link as a link, so checkBun() can compare the Bun of the runner with itself | medium | confirmed as **low** |
| 4 | Two statements in docs/ci.md become wrong with this change | low | confirmed |

<details>
<summary><b>1.</b> A foreign Bun from the official image runs as root during the build, before anyone compares it, and can get into the published image with all checks green</summary>

**Place:** Dockerfile:27

**What happens:** Someone exchanges Bun in oven/bun on Docker Hub, and Dependabot suggests the new digest. This is the attacker that the comment above checkBun() describes. The build copies this Bun (line 9) and then runs it as root in RUN \["bun", ...\] (line 27). There it may write anywhere in the image. It copies itself to /usr/local/sbin/bun and puts the genuine Bun back at /usr/local/bin/bun. checkBun() looks only at /usr/local/bin/bun in the finished image and reports that everything is equal. ENTRYPOINT \["bun", ...\] finds /usr/local/sbin first, so the foreign Bun runs in every container and in the release. It could just as well change /app/src or a system library. Nothing else in the checks compares the content of the image.

**Evidence:** The base image at the digest in the Dockerfile has User "0" and PATH=/usr/local/sbin:/usr/local/bin:... (read from its config at gcr.io). USER comes only after RUN. By default RUN has network access (BuildKit reference, RUN --network=default). In checks.yml, docker build is line 144 and dev/check-image.ts line 146. I ran the real checkBun() with "docker" played on a folder (z/spiel.ts). A foreign Bun that is simply there is refused. One that tidies up during RUN gets the tick "Bun in the image is, byte for byte, the one that all other tests use", and the entrypoint then starts /usr/local/sbin/bun, the foreign one. Not tried with a real Docker.

**Suggestion:** Compare the Bun of the official image before the build, so before it runs for the first time. Take the image from the first FROM line, docker create, docker cp --follow-link, then compare with the signed file. The code under the next finding does this. The comparison in the finished image can stay as a second look, but alone it proves nothing. Correct the comment above checkBun() and the text in bun-doku.md.

**Second opinion (confirmed as medium):** I could not refute it. The base image at the digest in the Dockerfile has User "0" and PATH=/usr/local/sbin:/usr/local/bin:... (read again from its config at gcr.io). USER comes only after RUN \["bun", ...\], so whatever oven/bun delivers runs as root and may write anywhere in the image. checkBun() looks at one path only, and only after the build. I reran the played case with the real checkBun(): a foreign Bun that is simply there is refused. One that puts itself into /usr/local/sbin and restores the genuine file gets the tick, and the entrypoint then starts the foreign one. No other check compares the content of the image. Not tried with a real Docker, there is none here.

"High" is exaggerated. The attacker needs write access to oven/bun on Docker Hub, has to stay unnoticed for the seven days that Dependabot waits, and the pull request has to be merged. The change does not open this hole either: before it, the check only asked the Bun in the image for its version, which was even easier to deceive. But this is exactly the attacker that the comment above checkBun() and bun-doku.md name, and against him the new check gives a false assurance. If he succeeds, the published image is his.

**Suggestion of the second opinion:** Compare before the build, with the lines under the second finding. They cover both findings. After that, checkBun(), ONLY\_BUN and the built-in mistake for it can go: if the file in the pinned official image equals the signed one, COPY and RUN use the genuine Bun, and test/image.test.ts already forbids any other FROM or --from. That is less code than now. Whoever keeps checkBun() as a second look should not claim in its comment that it stops an exchanged image. Correct the paragraph "The image" in bun-doku.md: the comparison takes place before the build, not in the finished image.

</details>

<details>
<summary><b>2.</b> On Linux, the comparison with the image does not notice a stolen signing key, because the suspected Bun does the comparing itself</summary>

**Place:** dev/check-image.ts:163

**What happens:** Someone with the key of the makers of Bun exchanges bun-linux-x64-baseline.zip on the release page and signs the list again. The task and bun-doku.md say that the comparison with the image would notice this on Linux. But in the job "image" this exchanged Bun is the program that executes dev/check-image.ts, so it can print every tick and end with 0. It also runs before the build (bun --revision, bun install), as the user of the runner with sudo and Docker. So it can change the Dockerfile, src or the finished image as well. All checks are green, and the release publishes the result.

**Evidence:** Order in the job "image" of checks.yml: line 142 gets Bun and runs it (action.yml lines 39 and 45), line 144 builds, line 146 is "bun dev/check-image.ts". Line 163 compares with process.execPath, inside that same process. Tried: the real checkBun() with a different file in the image, under a Bun whose digest() was changed by a preload script (z/vorher.ts), reports "byte for byte" equal. GitHub documents passwordless sudo on its Linux runners. bun-doku.md says: "only the comparison with the image notices that, and only for Linux".

**Suggestion:** Let programs of the runner compare both files before either of them has run. In action.yml after the mv and before found=, where the current folder is $folder: if \[ "$RUNNER\_OS" = Linux \]; then image=${from#FROM }; docker create --name official-bun "${image% AS bun}"; docker cp --follow-link official-bun:/usr/local/bin/bun from-image; docker rm official-bun; cmp bun from-image; fi. This closes the finding above as well: an attacker would then need both the image on Docker Hub and the signing key. If the additional download in every Linux job is too much, an input of the action can limit it to the job "image". The script in test/image.test.ts and the built-in mistakes have to follow. I have not run this code, there is no Docker here.

**Second opinion (confirmed as low):** The mechanism is right. In the job "image", action.yml runs the loaded Bun twice (bun --revision, bun install) before the build, and the same Bun then executes dev/check-image.ts and compares with process.execPath. I reran the case with a changed digest(): a foreign file in the image gets the tick. So the statement in the task and in bun-doku.md, that the comparison with the image would notice this on Linux, holds only for an exchanged Bun that does not defend itself. The comment above checkBun() gives this very reason for not asking the Bun in the image. It is also a step back: until now a checksum written down in the action stopped an exchanged release before it ran for the first time.

I set it to low because the attacker needs two things at once, the signing key and write access to the releases of oven-sh/bun. Whoever has both can also publish a new version in which everything fits together. The official image is built from the same release and checked with the same key (dockerhub/distroless/Dockerfile of oven-sh/bun), so no comparison helps against that. What remains is an exchange of a version whose image is already pinned in the Dockerfile. That case can be caught, and the fix costs nothing extra because it is the same as for the first finding.

**Suggestion of the second opinion:** The proposed place is right: in action.yml after the mv and before found=, with cmp of the runner. The digest in the Dockerfile then works as a fixed checksum for the Linux Bun again. I played the lines in Git Bash with a stand-in for docker: the name of the image is cut out correctly, an equal file passes, a different file and a failed docker create both stop the step before Bun runs. Not tried with a real Docker.

Limit it with an input of the action to the job "image". Only this job makes something that is published, and otherwise about ten Linux jobs per run would load the image from Docker Hub, each one a further reason to fail. A separate step after the action would be enough for the first finding, but not for this one, because Bun has already run by then. The comparison word for word in test/image.test.ts has to follow, and a built-in mistake that removes the cmp should be added. In bun-doku.md, rewrite the paragraph "One thing is weaker": on Linux, an exchange of a version that is already pinned is noticed in the job "image" before Bun runs. It is not noticed on Windows, in the other jobs, or if the makers' image contains the same foreign Bun.

</details>

<details>
<summary><b>3.</b> docker cp copies a symbolic link as a link, so checkBun() can compare the Bun of the runner with itself</summary>

**Place:** dev/check-image.ts:160

**What happens:** The foreign Bun replaces /usr/local/bin/bun during RUN with a link to /home/runner/work/\_temp/bun/bun and puts itself at that path inside the image. In the container the link leads to the foreign Bun. On the runner, docker cp creates the same link in the temporary folder, and there it leads to the signed Bun that runs the check. Both hashes are equal and the check is green. The same trick would defeat an earlier comparison with the official image if that one also copies without following links, because COPY --from follows the link inside that image.

**Evidence:** docker/cli v28.0.4, cp.go: the target of a link is resolved only if followLink (-L) is set. moby v28.0.4, pkg/archive/archive.go lines 817 to 829: an absolute target passes the check, because it is joined to the folder first, and os.Symlink then creates the link with the original target. Bun.file(path) opens the target of a link. BuildKit's convert.go sets FollowSymlinks: true for COPY. The path is predictable, because action.yml always uses $RUNNER\_TEMP/bun. I could not run this case: creating links is not permitted on this Windows computer (EPERM), and there is no Docker.

**Suggestion:** Copy with docker cp --follow-link. Docker then resolves the link inside the container. In addition, refuse anything that is not a regular file before hashing: lstatSync(file).isFile().

**Second opinion (confirmed as low):** Confirmed in the sources. docker/cli v28.0.4 resolves the link in the container only with -L. In moby v28.0.4, pkg/archive/archive.go, an absolute target passes the check because it is joined to the folder first, and os.Symlink then creates the link with the original target. Bun.file() opens the target. The path on the runner is predictable, because action.yml always uses $RUNNER\_TEMP/bun. Not run: no links and no Docker on this computer.

As a finding of its own it adds little, hence low. COPY --from follows links (FollowSymlinks: true in BuildKit's convert.go), so /usr/local/bin/bun is a regular file after COPY. A link can get there only through the RUN with the foreign Bun, which means it is the same attacker at the same place as in the first finding, and he does not need the link, because /usr/local/sbin is enough. It matters for the fix of the first finding: if the official image is compared before the build without following links, a link inside that image would deceive the comparison, while COPY --from takes the foreign file behind it.

**Suggestion of the second opinion:** Use docker cp --follow-link in the comparison before the build. The daemon resolves the link completely inside the container (FollowSymlinkInScope in daemon/containerfs\_linux.go), so a regular file arrives. An additional check with lstat or \[ ! -L from-image \] is cheap but not necessary. If checkBun() is removed as suggested under the first finding, nothing has to be changed there. If it stays, add --follow-link there too.

</details>

<details>
<summary><b>4.</b> Two statements in docs/ci.md become wrong with this change</summary>

**Place:** docs/ci.md:169

**What happens:** After the upload, line 169 still says that "the other Bun" is fixed in the workflows with version and checksum and has to be updated by hand. That is exactly what this change removes. Line 174 still says that Bun is compared with a checksum, "so a release that was exchanged later is noticed". The new section in the same file says that an exchanged release with a new signature is not always noticed. Whoever follows line 169 for the next version looks for values that no longer exist.

**Evidence:** Read lines 169 and 174 of docs/ci.md in the current copy of the repository. aenderung-bun2.diff contains no change to any document, and bun-doku.md only adds a new section.

**Suggestion:** Line 169: Dependabot covers Bun for the image and for all checks; only Gitleaks, Actionlint and Grype are updated by hand. Line 174: take Bun out of the list with the checksums and say that its checksum has to be signed by its makers, with a link to the new section.

**Second opinion (confirmed):** Read in the current repository. Line 169 says: "The other Bun, Gitleaks, Actionlint and Grype are fixed in the workflows with version and checksum and have to be updated by hand." For Bun, the change removes exactly that. Line 174 says that Bun is compared with a checksum, "so a release that was exchanged later is noticed". The checksum now comes from the same release page and is only signed, so this no longer holds in general, and the new section in the same file says so itself. aenderung-bun2.diff changes no document, and bun-doku.md only adds a section. It misleads readers and breaks nothing, so low is right.

**Suggestion of the second opinion:** Line 169: "This covers the actions, the development packages and Bun, for the image and for all checks. Gitleaks, Actionlint and Grype are fixed in the workflows with version and checksum and have to be updated by hand." Line 174: take Bun out of the list and add a sentence: the checksum of Bun has to be signed by its makers, with a link to the new section. Write this only after the decision on the first two findings, because it changes what may be promised there.

Two small things nearby: bun-doku.md ends with a stray apostrophe after the last full stop, which should not get into docs/ci.md. And docs/tests.md line 573 and docs/mutation-tests.md lines 479 and 487 still carry the old name of the test ("is built on a fixed Bun, the one that all tests use"), so these lists have to be updated as well.

</details>

## Tests and goal

| No. | Finding | Severity | Second opinion |
|---|---|---|---|
| 1 | An exchanged Bun runs as root during the build, before it is compared, and can hide from the comparison | medium | confirmed |
| 2 | docs/ci.md still describes the old way in two places, and one of them is a promise about security that is no longer true | medium | **rejected** |
| 3 | The built-in mistake "any Bun fits the Dockerfile" does the opposite of its name, and the real one goes unnoticed | low | confirmed |
| 4 | The test compares the step only from the key on. A line before it, or a step after it, switches the check off unnoticed | low | confirmed |
| 5 | No test notices a check that gets its Bun from somewhere else | low | confirmed |
| 6 | The test finds one expression in check-image.ts, not that the right file is compared | low | confirmed |
| 7 | A foreign image can get into the build in ways that the test of the Dockerfile does not see | low | confirmed |
| 8 | A stray apostrophe stands at the end of the new section | low | **rejected** |

<details>
<summary><b>1.</b> An exchanged Bun runs as root during the build, before it is compared, and can hide from the comparison</summary>

**Place:** dev/check-image.ts:156

**What happens:** Somebody exchanges the official image of Bun, which is exactly the case that the comment above checkBun() and bun-doku.md name. Dependabot suggests its digest. The step "Build" then executes the line RUN \["bun", "--no-install", "-e", ...\] of the Dockerfile with this Bun, as root, inside the image that is published later. It can copy itself to /usr/local/sbin/bun and put the signed file at /usr/local/bin/bun. checkBun() comes only after that and looks only at /usr/local/bin/bun, so the claim "byte for byte" is true. ENTRYPOINT \["bun", ...\] finds /usr/local/sbin/bun first, and the exchanged Bun runs for every user. It could also change /app/src or a system library in the same moment. This is no step back, because the old question for the version was easier to deceive. But the comment and the document promise more than the check does.

**Evidence:** Dockerfile lines 9, 27, 36: COPY of Bun, then RUN with bun before USER. checks.yml: "Build" (line 144) before "bun dev/check-image.ts" (line 146). The config of the base image with the digest from the Dockerfile, read from gcr.io: PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin, User 0. runc looks the command up in this PATH (exec.LookPath in libcontainer/standard\_init\_linux.go). Played through with stand-ins in pruefer-11/sim: after the RUN line, the comparison says "equal", and the call from ENTRYPOINT starts the exchanged one. Not tried with real Docker, there is none here.

**Suggestion:** Compare before anything from the image runs. In checks.yml, before "Build": docker build --pull --target bun --tag retrievarr-bun . (this stage has no RUN), then docker create, docker cp --follow-link of /usr/local/bin/bun, and compare with the Bun of the checks. Without --follow-link, docker cp copies a symbolic link as a link, and that could point to the signed Bun on the computer that checks. Only then build the whole image. The comparison in check-image.ts can stay as a second one. Add the order of the two steps to image.test.ts, and adapt the comment and the second point in bun-doku.md.

**Second opinion (confirmed):** Could not be refuted. Each link was confirmed by reading or by an official source; it was not run with real Docker, because there is none here. (1) checks.yml:144 builds the whole image, and only checks.yml:146 runs checkBun(). Dockerfile:27 executes the Bun from the image as root before that (User is "0" in the config of the base image, read from gcr.io). (2) The PATH in that config is /usr/local/sbin:/usr/local/bin:..., and RUN, HEALTHCHECK, ENTRYPOINT and every 'docker exec retrievarr bun' call only 'bun'. runc looks this up with exec.LookPath (libcontainer/standard\_init\_linux.go). (3) checkBun() looks only at /usr/local/bin/bun. No other check lists the files of the image. (4) docker cp without --follow-link copies a symbolic link as a link, so the RUN line could also leave a link there that points to the signed Bun on the checking computer. Limits: it needs a takeover of oven/bun on Docker Hub without the signing key, and a payload made for this project. An ordinary exchanged Bun is still noticed. It is no step back either. Medium is still right, because this attacker is the only reason for the comparison (comment above checkBun(), second point of the new section), a pull request of Dependabot shows a human nothing but another digest, and the result would be published to every user.

**Suggestion of the second opinion:** Do the comparison once, as its own step in checks.yml before "Build", and remove checkBun() and ONLY\_BUN from dev/check-image.ts, instead of keeping two comparisons:
  docker build --pull --target bun --tag retrievarr-bun .
  id=$(docker create retrievarr-bun)
  docker cp --follow-link "$id:/usr/local/bin/bun" "$RUNNER\_TEMP/bun-of-the-image"
  docker rm "$id"
  cmp "$RUNNER\_TEMP/bun-of-the-image" "$(command -v bun)"
The stage 'bun' is only a FROM, so nothing from it runs. The official image has an ENTRYPOINT, so docker create needs no command. The later build uses the same digest. image.test.ts then compares this step word for word and checks that it stands directly before "Build". That also settles the finding about check-image.ts. Adapt the second point of the new section and the line 'Is Bun in the image, byte for byte ...' in repo-daten/bau/ci.ts (line 47). Not tried with Docker, so watch the first run on GitHub.

</details>

<details>
<summary><b>2.</b> docs/ci.md still describes the old way in two places, and one of them is a promise about security that is no longer true</summary>

**Place:** docs/ci.md:174

**What happens:** The new section is added, but the rest of the page stays. Line 169 then says: "Bun in the image. The other Bun, Gitleaks, Actionlint and Grype are fixed in the workflows with version and checksum and have to be updated by hand." There is no other Bun any more, and nothing about it is updated by hand. Line 174 says that Bun is "also compared with a checksum, so a release that was exchanged later is noticed". For Bun, that contradicts the new section on the same page: with a valid signature of its makers, an exchanged file is not noticed on Windows, and on Linux only by the comparison with the image.

**Evidence:** Read in github\_repo/docs/ci.md, lines 169 and 174. A search through the scratch folder found no newer version of this page. Generated pages contain old values too: docs/tests.md:573 and docs/mutation-tests.md:479 and 487 name the test "is built on a fixed Bun, the one that all tests use", which has another name now. README.md:36 and docs/security-review.md:22 say 542 mistakes, and 12 more entries were added (431 instead of 419 lines beginning with m( in dev/prove-tests.ts).

**Suggestion:** Line 169: "This covers the actions, the development packages and Bun, for the image and for the checks. Gitleaks, Actionlint and Grype are fixed ... by hand." Line 174: take Bun out of the list and give it a sentence of its own: "For Bun, the signature of its makers is checked, and on Linux the file is compared with the one in the image." Generate tests.md, mutation-tests.md and the numbers again. The section "Checks by hand" in tests.md needs a line about this step, because the last link of bun-doku.md promises it.

**Second opinion (rejected):** Refuted. docs/ci.md is not edited by hand. repo-daten/bau/baue.sh generates it from repo-daten/bau/ci.ts, and that source was already corrected at 15:41:06, together with bun-doku.md. Line 74 there: 'This covers the actions, the development packages and Bun, for the image and for all checks. Gitleaks, Actionlint and Grype are fixed in the workflows with version and checksum and have to be updated by hand.' Line 78: 'Gitleaks, Actionlint and zizmor are also compared with a checksum ... \[Bun\](#one-place-for-the-version-of-bun) must be signed by its makers.' The line for 'Checks by hand' exists too (repo-daten/bau/hand.ts:57, 'Getting Bun for the checks'). The reviewer read the output of the last build in github\_repo and missed the source. The old name of the test and the number 542 are in generated pages as well and change with the next build.

**Suggestion of the second opinion:** No change to the texts. Before the upload, record the run of the tests and of the mutation tests again and run baue.sh, so that the numbers and the names of the tests are current. By count, 12 entries were added (557 instead of 545 lines beginning with m( in dev/prove-tests.ts).

</details>

<details>
<summary><b>3.</b> The built-in mistake "any Bun fits the Dockerfile" does the opposite of its name, and the real one goes unnoticed</summary>

**Place:** dev/prove-tests.ts:607

**What happens:** The entry turns the pattern into '^FROM oven/bun:(...)-distroless.\* AS nothing bun$'. No line of the Dockerfile fits that, so the step would always stop. The test notices only that nothing fits any more. The mistake that the name describes, a pattern that accepts a Bun without a checksum, is not noticed by any test. The list of the mutation tests would publish a proof that does not exist.

**Evidence:** With '-distroless.\* AS' in place of '-distroless.\* AS nothing', image.test.ts and source.test.ts pass. The Dockerfile itself stays protected by the test "is built on a fixed Bun", so nothing foreign gets in because of this.

**Suggestion:** Use the honest change ('-distroless@sha256:\[0-9a-f\]{64} AS' to '-distroless.\* AS') and have the test notice it, for example with: expect(new RegExp(pattern).test('FROM oven/bun:1.2.3-distroless AS bun')).toBe(false). In image.test.ts the example version is no problem, because only the step itself is searched for versions. Or rename the entry to "the step cannot read the Dockerfile any more".

**Second opinion (confirmed):** Reproduced. With the entry as it is, the pattern fits no line at all, and the test notices only that. With the honest change ('-distroless.\* AS'), image.test.ts and source.test.ts pass. Played through with real gpgv, the step then accepts a Dockerfile without a checksum, while the unchanged step refuses it. The damage is small: the test 'is built on a fixed Bun' refuses such a Dockerfile anyway. What remains is an entry in the published list that proves something other than its name says.

**Suggestion of the second opinion:** No extra regular expression is needed. If the whole script is compared word for word (see the next finding), the honest change is noticed by itself; tried out in my copy. Then only change the entry in dev/prove-tests.ts:607 from '-distroless.\* AS nothing' to '-distroless.\* AS'.

</details>

<details>
<summary><b>4.</b> The test compares the step only from the key on. A line before it, or a step after it, switches the check off unnoticed</summary>

**Place:** test/image.test.ts:52

**What happens:** A later change adds one line after mkdir "$folder", for example set -u +e, or a function named gpgv or sha256sum. The part that is compared word for word stays the same, but a file signed by a stranger is accepted. A further step in action.yml that loads another file to $RUNNER\_TEMP/bun/bun is not noticed either, because the test looks only at the first step. The comment there says that whatever is put in between can let a foreign Bun in, but the lines from "case" to "mkdir" are not covered.

**Evidence:** All three variants pass image.test.ts and source.test.ts. Run with real gpgv and the stand-ins from bunprobe: the unchanged step refuses the file of the stranger (exit 2, no path written). With "set -u +e" and with the function gpgv() { cp SHASUMS256.txt.asc signed.txt; } the same file is accepted (exit 0, path written). The search for \bset \+ does not find "set -u +e" or "shopt -uo errexit".

**Suggestion:** Compare the whole script without its comments (toBe in place of toEndWith). Then the search for set and trap is not needed. Also check that the action has exactly two steps and that the second one runs exactly "bun install --frozen-lockfile". Add one mistake before the key and one step at the end to dev/prove-tests.ts.

**Second opinion (confirmed):** Reproduced. 'set -u +e' or a function gpgv() after mkdir, and a further step that loads another file to $RUNNER\_TEMP/bun/bun, all pass image.test.ts and source.test.ts. Run with real gpgv, the unchanged step refuses the file with a foreign signature, and both variants accept it and write the path. One correction: a step before 'Get Bun' is noticed, because the test takes the first step. Low is right: nobody writes such lines by accident, and docs/ci.md says openly that changes under .github have to be read by a person. It is still worth fixing, because the fix makes the test simpler.

**Suggestion of the second opinion:** Use expect(script).toBe(`...whole script without comments...`) in place of toEndWith. Take the steps as \[get, ...rest\] and add expect(rest).toEqual(\[{ name: 'Get the development packages', shell: 'bash', run: 'bun install --frozen-lockfile' }\]). The search for 'set +' and 'trap' and the toContain('exit 1; }\nversion=...') can then go. Tried out in my copy: all 12 tests of image.test.ts pass, and all variants of this finding and the honest change from the previous one are noticed. Add one mistake before the key and one additional step to dev/prove-tests.ts.

</details>

<details>
<summary><b>5.</b> No test notices a check that gets its Bun from somewhere else</summary>

**Place:** test/image.test.ts:37

**What happens:** The test is called "and all checks use the same Bun", but it never reads the workflows. If a job in checks.yml gets "uses: oven-sh/setup-bun@..." in place of "./.github/actions/bun", nothing fails. In the job "image", the file from the image would then be compared with a Bun whose signature nobody has checked.

**Evidence:** Exchanged once in the job "image" and once in the job "tests": image.test.ts and source.test.ts pass both times. image.test.ts is the only test that reads .github.

**Suggestion:** In image.test.ts, go through all jobs of checks.yml: each job with a step that runs bun has to use ./.github/actions/bun before it, and no "uses" may contain setup-bun. Add this as a built-in mistake.

**Second opinion (confirmed):** Reproduced: with oven-sh/setup-bun in the job 'image' or in the job 'tests', both test files pass, although the test is called 'and all checks use the same Bun'. I expected the comparison with the image to fail then because of the other build, but that is not so: bun-linux-x64 and bun-linux-x64-baseline contain a program with the same CRC-32 and the same size, for 1.4.5 and for 1.5.0. No check of a signature or checksum was found in the source of setup-bun. The described consequence is smaller than it sounds, though: in the job 'image', a foreign Bun passes only if the same file was exchanged on Docker Hub and on the release page. If only one of them was exchanged, or the version is another one, the comparison fails. In the other jobs, tests would run with an unsigned Bun or another version, but nothing is published from there.

**Suggestion of the second opinion:** One line instead of a walk through all jobs: compare the set of all 'uses' in checks.yml (without what follows the @) with a fixed list, as the last test already does for the release: actions/checkout, ./.github/actions/bun, ./.github/actions/grype, actions/upload-artifact, actions/download-artifact, github/codeql-action/init, github/codeql-action/analyze, zizmorcore/zizmor-action. That notices setup-bun and every other new foreign action, and updates by Dependabot still pass. A job that runs bun without any of these fails by itself, unless the computer brings its own Bun along. Add setup-bun in the job 'image' as a built-in mistake.

</details>

<details>
<summary><b>6.</b> The test finds one expression in check-image.ts, not that the right file is compared</summary>

**Place:** test/image.test.ts:68

**What happens:** If the line before it becomes const file = process.execPath, or the function returns early, the expression (await hashOf(file)) === (await hashOf(process.execPath)) is still there. The signed Bun is then compared with itself, or nothing is compared, and everything stays green.

**Evidence:** Both changes pass image.test.ts and source.test.ts, and "bun run typecheck" as well. Only the removed call "await checkBun();" is noticed, and that by the type check (TS6133), not by a test.

**Suggestion:** Compare the body of checkBun() word for word, as for the step, and that "await checkBun();" comes before "await checkFirstStart();". Best done together with the first finding, because the function changes there anyway.

**Second opinion (confirmed):** Reproduced: 'const file = process.execPath;' and an early return both pass image.test.ts, source.test.ts and the type check. If the call 'await checkBun();' is missing, only the type check notices (TS6133). At the lower end of low: nobody writes the first change by accident, and no test looks at the other claims in check-image.ts either (removing 'there is no shell in it' passes everything as well). It counts only because the test and the entry 'nobody compares the Bun in the image' promise this protection.

**Suggestion of the second opinion:** Do not compare the body of checkBun() on its own. With the fix for the first finding, the comparison becomes a short step in checks.yml. image.test.ts can then compare its 'run' word for word and check that it stands directly before 'Build', and the entry in dev/prove-tests.ts moves to checks.yml. If the function stays in check-image.ts, compare its text as a whole and check that 'await checkBun();' comes before 'await checkFirstStart();'.

</details>

<details>
<summary><b>7.</b> A foreign image can get into the build in ways that the test of the Dockerfile does not see</summary>

**Place:** test/image.test.ts:28

**What happens:** The test looks for lines that begin with "FROM" in capitals and for "--from=". Docker also accepts "from" in small letters, "RUN --mount=type=bind,from=evil/bun,..." and a first line "# syntax=...", which loads a foreign program for the build. COPY of a file to /usr/local/sbin/bun, or another PATH in ENV, puts another Bun before the compared one. The new comparison looks only at /usr/local/bin/bun and sees none of this.

**Evidence:** Each of these five changes to the Dockerfile passes image.test.ts and source.test.ts.

**Suggestion:** Compare the list of all instructions of the Dockerfile as a whole, with the two digests and the version replaced by placeholders, as is already done for compose.yaml. Then every additional line is noticed, and Dependabot can still change its two lines.

**Second opinion (confirmed):** Reproduced: all five changes ('from' in small letters, RUN --mount with from=, '# syntax=', a COPY to /usr/local/sbin/bun, another PATH) pass image.test.ts and source.test.ts. The official reference of the Dockerfile confirms that instructions are not case-sensitive, that 'from' of a mount may be the name of an image, and that '# syntax=' can load another implementation. Low is right: Dependabot changes only the FROM lines, so a person has to add such a line in a pull request that is read, and nobody does that by accident. The gap for foreign images also existed before this change.

**Suggestion of the second opinion:** Compare the whole Dockerfile, with version and digests replaced by placeholders, but do not simply drop all comments: '# syntax=' is one, and the proposed 'list of all instructions' would lose it. This worked in my folder: text.replaceAll(/^#(?! \*(syntax\|escape\|check) \*=).\*\n/gim, '').replaceAll(/\d+\.\d+\.\d+-distroless/g, 'V-distroless').replaceAll(/\[0-9a-f\]{64}/g, 'D'), compared with the fixed text. All five variants and a missing digest are noticed, and the FROM line of pull request 5 gives the same text. Several single checks of the Dockerfile in image.test.ts could then be dropped.

</details>

<details>
<summary><b>8.</b> A stray apostrophe stands at the end of the new section</summary>

**Place:** bun-doku.md:12

**What happens:** The last line reads "\[How this was tried out\](tests.md#checks-by-hand).'". If the text is taken over as it is, the apostrophe appears on the published page.

**Evidence:** od -c shows .' as the last two characters of the file.

**Suggestion:** Delete the last character.

**Second opinion (rejected):** Refuted for the page. The apostrophe exists only in bun-doku.md, and that file is just an extract for the reviewers. e49.ts:15 cut it out of repo-daten/bau/ci.ts with '+ 17', one character too many, and so took along the quotation mark that ends the string there. In the source (ci.ts:35) the text ends with '\[How this was tried out\](tests.md#checks-by-hand).', and the mark after it is the end of the string literal. docs/ci.md is generated from ci.ts, and nothing in the build reads bun-doku.md, so the apostrophe never reaches the published page.

**Suggestion of the second opinion:** Nothing to do. Only if bun-doku.md is ever copied by hand, leave out its last character.

</details>

## What was checked, even without a finding

<details>
<summary>Step and image</summary>

Nothing ran on GitHub and there is no Docker here. Docker behaviour comes from its source, not from a trial.

**Read:** action.yml, checks.yml, release.yml, Dockerfile, dev/check-image.ts, test/image.test.ts, the diff and bun-doku.md. The files in .github, dev, test, src, docker and the Dockerfile are identical in my copy and in r2. test/image.test.ts passes (12 of 12).

**Runners** (actions/runner-images, READMEs and toolset):
- ubuntu-24.04 has gnupg2, unzip, curl, coreutils and Docker 28.0.4.
- windows-2025 has Git 2.56.1.windows.2, the same version as this computer. Its Bash has gpg and gpgv 2.4.9, tr, grep and sha256sum.
- gpgv 2.4.4 knows --output (g10/gpgv.c).
- The key step works in Git Bash with an empty HOME and with a CRLF key file.

**Signatures:** the real lists of 1.4.5 and 1.5.0 verify. Of 18 manipulated signature files that already lay in my folder, gpgv accepted only 3, and in those only the genuine text came out.

**Zip files** (directories read by range request, nothing saved): bun-linux-x64-baseline/bun has mode 755 and bun-windows-x64/bun.exe is where the step expects it, for both versions. That fits the sudo call.

**bun --revision** (src/bun\_core/Global.rs in both tags): "1.4.5+sha" for a release, "x-canary.N+sha" for a preview. The comparison is right.

**zizmor and Gitleaks:** the form of the ignore comment is the one in the zizmor documentation. 199 of the 221 Gitleaks 8.30.1 rules with an expression, tried in JavaScript, find nothing above their threshold in the changed files. I did not run actionlint, zizmor or CodeQL.

**docker create and cp** (docker/cli and moby v28.0.4): an entrypoint without a command is enough, --pull never exists, cp works on a container that never ran, and the file belongs to the caller. cleanUp and the names fit. The files are 107 and 159 MB, no problem for memory.

**Release path:** the id of the config is compared before and after the push. I found no way to exchange the image between the check and the publication without it being noticed.

**Played through:** the real checkBun() from dev/check-image.ts, with "docker" replaced by a folder. The scripts are in &lt;workspace&gt;/pruefer-10/z.

</details>

<details>
<summary>Tests and goal</summary>

Goal reached, as far as this can be seen without GitHub and Docker. In my own folder I changed only the first FROM (1.5.0 with the given digest), then only the second, then both. Each time image.test.ts, source.test.ts, container.test.ts (53 of 53) and dev/check-docs.ts passed. The 28 built-in mistakes for the image were noticed with the original Dockerfile and with both lines changed (28 of 28 each). In r2 only test/image.test.ts and the new step read the Dockerfile, and no other version or digest gets in the way. Pull request 5 merges with the new Dockerfile text without a conflict (git merge-file). All of this ran with Bun 1.4.5. Whether the whole test suite passes under Bun 1.5.0 is not tried out.

Protections: I tried 23 changes in action.yml, oven.asc, check-image.ts, checks.yml and the Dockerfile that weaken something. 21 of them pass image.test.ts and source.test.ts. The ones that matter are in the findings. The other tests do not read .github. Removing the call "await checkBun();" passes the tests but is caught by the type check (TS6133). I played the step through with gpg, gpgv and the stand-ins from bunprobe, copied into my folder. The unchanged step refuses the file signed by a stranger. A second key in oven.asc really counts, both as a second block and inside one block, so that comment is true.

Texts checked against sources: the key and the baseline build are in Bun's own dockerhub/distroless/Dockerfile (github.com/oven-sh/bun, main). "--revision" shows "-canary.N" and "--version" does not (src/bun\_core/Global.rs at the tags bun-v1.4.5 and bun-v1.5.0). action.ts of setup-bun contains no check of a signature or checksum; I did not read its other source files completely. The base image has PATH=/usr/local/sbin:/usr/local/bin:... and User 0 (its config read from gcr.io). The other sentences in the comments and in bun-doku.md are right, except for what the findings name.

A harmless rebuild: a new digest for the same Bun version passes the tests. The normal and the baseline build for Linux differ by 36 bytes as zip files, which is just the longer name four times, so a locally installed Bun should pass the comparison too (concluded from the sizes, not compared).

Left behind outside my folder: one 2 KB copy of the Dockerfile at /tmp/df11.orig in Git Bash. I created it by mistake and did not delete it because of the rule.

</details>
