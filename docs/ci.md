# Automatic checks (CI/CD)

[← Start page](../README.md)

For every pull request, GitHub Actions checks whether the program works and whether it stays secure. It can only be merged after **everything** has passed. This merge protection has been active since December 27, 2026.

> [!NOTE]
> In a copy of this repository, the merge protection only takes effect after the [setup](#setting-it-up-once).

## The way of a pull request

```mermaid
flowchart LR
  PR[Pull request] --> F & S
  subgraph F [Does it work?]
    direction TB
    T1[Types and documents]
    T2[All tests<br>Linux and Windows]
    T3[Mutation tests<br>in 4 parts]
    T4[Long-term simulation<br>new random values]
    T5[Docker image<br>started and attacked]
  end
  subgraph S [Is it secure?]
    direction TB
    S1[Credentials<br>in every commit]
    S2[Known vulnerabilities<br>in dependencies]
    S3[Static analysis<br>CodeQL]
    S4[Check<br>of the workflows]
    S5[Known vulnerabilities<br>in the image]
  end
  F & S --> G{All checks passed}
  G -->|everything passed| M[Merging possible]
  G -->|one failure| X[Merging blocked]
```

## The first run

It took place on December 26, 2026, with the first version uploaded: [run 3 of the checks](https://github.com/k0lp4tzki/retrievarr/actions/runs/52002791592). 13 of 15 jobs passed. Names and texts were still in German then.

| Check | Result |
|---|---|
| Types and documents | ✅ |
| All tests on Linux | ✅ 453 of 453, including the two that cannot run on Windows |
| All tests on Windows | ✅ 451 passed, 2 skipped |
| Starting as root on Linux | ✅ refused |
| Mutation tests | ❌ 398 of 399 mistakes noticed. A test about slow titles was [too lenient for a fast computer](tests.md#checks-by-hand). It has been sharpened since then |
| Long-term simulation | ✅ 4 of 4 each for Radarr and Sonarr |
| Credentials, dependencies, check of the workflows | ✅ nothing found |
| Static analysis | ✅ ran through and reported [three places in the program](security-review.md#what-codeql-found) |
| All checks passed | ❌ because of the mutation tests, as intended |

## The second upload

With the English version, everything passed except one job: [run of December 26, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52009429418). On Windows, a test gave the demo ten seconds to start, and that was not enough on the computer there. An update of the type definitions was merged while this run was still going, and [its own run](https://github.com/k0lp4tzki/retrievarr/actions/runs/52009642613) failed in the same place. There, another test also asked the page before the second process was ready. The program worked correctly both times. The tests [wait longer now](tests.md#checks-by-hand).

## The third upload

On Windows, everything passed now. But the long-term simulation, which tries other random values with every run, found a new case for Sonarr: [run of December 26, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52012129183). An episode was searched again after five days instead of seven, because the simulated clock had been set back and later forward. That is a [known limit](../SECURITY-CONCEPT.md) of the program. The simulation allowed it only if the clock had not been set back before. A review of that correction then found a real error next to it. [What was corrected](tests.md#long-term-simulation). With the correction, all 15 jobs passed for the first time: [run of December 27, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52025255985).

## The first run of the image

With version 0.3, the image was built and started for the first time: [run of December 27, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52091091083). Both containers started, had every protection, searched and stopped, and a page that someone has taken over could reach neither the secret nor the socket. Then the check killed the worker, **and it did not start again**. On Linux, Bun has another name for the error that a socket without a program behind it causes. The worker took the remains of the crash for a second worker and refused to start. Only a test that runs on Linux could notice that, and it did, too. So two of the four parts of the mutation tests, which need working tests, stopped as well. The worker knows both names now, and a new test checks them on every system. The check of the workflows also objected to a file that had the same name as the one it was made from.

With that correction, [the image passed its whole check](https://github.com/k0lp4tzki/retrievarr/actions/runs/52093041388), from the first start to the templates for Unraid, and all tests on Linux passed. Two other jobs failed:

- **Vulnerabilities in the image.** The image of Bun contained an outdated system library, glibc, with four serious vulnerabilities that Debian had already corrected. Only Bun itself is taken from there now. Everything else comes from Google's distroless image, which is renewed more often.
- **All tests on Windows.** A test that saves 1500 events took longer than the minute it had, because every one of them waits for the disk twice. The program now saves an event in one step, the test needs fewer of them and has more time.

After that, everything passed: [run of December 27, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52095651844). [The first release](https://github.com/k0lp4tzki/retrievarr/actions/runs/52097702730) ran without an error as well.

## The first run of version 0.4

The image, the mutation tests, the long-term simulation and all but one of the tests passed: [run of December 28, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52308307096). A new test compares the version in the guide with the one of the program. It looked for it on the wrong page, because the tests at home had run in the folder of the development, where the guide has another name, and not in the finished repository. Now they run there, too, before every upload. The static analysis also reported a line in a test, which only looks for an address in the source code. It is written in another way now. With both corrections, everything passed: [run of December 28, 2026](https://github.com/k0lp4tzki/retrievarr/actions/runs/52309807174), and so did [the release](https://github.com/k0lp4tzki/retrievarr/actions/runs/52310901770).

## One place for the version of Bun

Dependabot suggested Bun 1.5.0 for the image, and [its pull request](https://github.com/k0lp4tzki/retrievarr/pull/5) could only fail, whether the new version works or not. It changes the `Dockerfile`, but the version or its checksum also stood in the step that gets Bun for the checks and in the list of the mutation tests. Now only the `Dockerfile` names it.

The checks read the version there and load that Bun from its release page, together with a list of checksums that the makers of Bun have signed. The key for this signature is part of this repository. An older version or a preview that somebody passes off as the right one is refused.

The image gets its Bun from the official image of Bun, which the `Dockerfile` holds by its checksum. Before ours is built, that file is compared byte for byte with the signed one, and neither of them has run by then, because a foreign Bun could change everything that comes after it. The earlier check only asked the finished image for its version, and an exchanged Bun could have given any answer.

In one respect the old way was stricter, because the checksums for the checks were written down here. Somebody who has stolen the key of the makers of Bun could now exchange a version that is already in use here and sign it again. The job that builds the image would notice that, but the others would run the foreign Bun. Nothing that they produce is published. If somebody like that releases a new version and an official image that fits it, no comparison here helps.

[How this was tried out](tests.md#checks-by-hand).

The "Actions" tab shows what has run since then.

## What is checked

### Function

| Check | What it does |
|---|---|
| Types and documents | Checks the types of the whole program. Every link within the project has to have a target. Foreign addresses are not opened. |
| All tests | The complete [test suite](tests.md), on Linux and Windows. On Linux also: the program must not start as root. |
| Mutation tests | Builds in all [known mistakes](mutation-tests.md). If one goes unnoticed, the tests have become worse. |
| Long-term simulation | Four runs over 90 days each for Radarr and Sonarr, with different random values every time. The values are in the result, so that an error can be repeated. |

### The image

The image is built once, after its Bun was [compared with the signed one](#one-place-for-the-version-of-bun). Then `dev/check-image.ts` starts both containers, first with `compose.yaml`, then with the options from the templates for Unraid, and checks among other things:

- Has Docker really applied every restriction, from the user to the read-only file system?
- Does everything work: creating the account, connecting a stand-in Radarr, searching, the emergency stop, a restart, the reset of the login?
- Can code that runs within the page reach the secret, the data of the worker or the socket? And can it if someone has mounted everything by mistake?
- Do wrong rights, a second worker and a missing folder stop the start, and does the command from the log really repair it?

The tested image is kept with the run for 30 days.

### Security

| Check | What it does |
|---|---|
| Credentials | Gitleaks searches every commit, old ones too. In addition, a test of the project forbids keys, tokens and passwords in the source code. |
| Dependencies | `bun audit` compares the development packages with known vulnerabilities. There are no dependencies at runtime. |
| Vulnerabilities in the image | Grype compares the finished image with known vulnerabilities. Only serious ones for which there is a correction block merging. The scanner runs in a job of its own, so that it cannot change the image. |
| Static analysis | CodeQL searches the program and the workflows with extended security rules. |
| Workflows | Actionlint and zizmor check the checks themselves, for example for too many rights or injected commands. |

### All checks passed

The last step collects all results. Only "passed" counts. Skipped or cancelled is a failure.

## Setting it up once

A free GitHub account is enough. Steps 5 to 9 only work with it once the repository is public.

### Uploading

1. **Choose the sender.** Name and e-mail address stay in every commit for ever. If you do not want to show your address, switch on two options in the settings of your account under "Emails": "Keep my email addresses private" and "Block command line pushes that expose my email". The noreply address to use instead is shown there, too.
2. **Create an empty, private repository and upload.** Without a README, `.gitignore` or license, they are already here. Then, in the folder of the project, with the details from step 1:

   ```
   git init -b main
   git config user.name "NAME"
   git config user.email "NOREPLY-ADDRESS"
   git add .
   git commit -m "Version 0.3"
   git log --format="%an %ae %cn %ce"
   git remote add origin ADDRESS-OF-THE-REPOSITORY
   git push -u origin main
   ```

   `git log` names the sender that everyone is about to see. If it is wrong, delete the folder `.git` and start again. The main branch has to be called `main`, because the checks only start for that one.
3. **Look at the first run,** under "Actions". As long as the repository is private, the two jobs "Static analysis" are always red, and so is "All checks passed": with free accounts, GitHub accepts results of CodeQL only in public repositories. All other jobs have to be green. Private runs use up the free minutes of the month, the daily check included.
4. **Make it public.** Look through everything before, because afterwards everyone can see and copy all commits, including older versions, all pull requests and all logs under "Actions". If something private got in while it was private, delete the repository and the folder `.git` and start again at step 2 instead of only correcting it. Only when everything is right: Settings → General → Danger Zone → Change visibility.

### Securing

5. **Allow private reports,** ideally at once. Switch on Settings → Advanced Security → Private vulnerability reporting. [SECURITY.md](../SECURITY.md) refers to it. When a repository becomes public, GitHub removes everyone who watches it, including you. So choose Watch → All Activity at the top of the repository, otherwise no report reaches you. Do **not** set up "CodeQL analysis" on the same page: the project's own checks already do that, and both together block every merge.
6. **Pass completely once.** Actions → Checks → Run workflow. Now "All checks passed" has to turn green as well. Before that, GitHub has no result of CodeQL for the main branch.
7. **Protect merging.** Settings → Rulesets → New ruleset → Import a ruleset, then choose [`.github/rulesets/main.json`](../.github/rulesets/main.json) and confirm with "Create" at the bottom. From then on, the main branch only accepts changes through a pull request, only after "All checks passed", without an open discussion and without a new CodeQL finding of medium severity or higher. This applies to the owner, too. The pull request also has to be up to date with `main`. After every merge, the others therefore need "Update branch" and a new run.
8. **Try it out.** Open a pull request with a deliberate mistake, such as a link to a file that does not exist. Wait until "All checks passed" is red: the merge button has to stay blocked. Close it. Then open a harmless one: as soon as "All checks passed" is green, merging has to work.
9. **Protect releases.** Create Settings → Environments → `release`, enter yourself as "Required reviewer" and save with "Save protection rules".

Step 7 also works on the command line. `OWNER/NAME` is your repository:

```
gh api repos/OWNER/NAME/rulesets --method POST --input .github/rulesets/main.json
```

### Before the first release

1. Settings → Environments → New environment, name `release`. Tick "Required reviewers" and enter yourself. Without this, the release ends before anything is published.
2. Settings → Secrets and variables → Actions → Variables: create `FIRST_IMAGE` with the value `yes`. Delete it again after the first image was published.
3. As soon as the image is there, check without being signed in whether it can be downloaded. If not, make the package public in its settings. **This cannot be undone.** Then create the variable `IMAGE_IS_PUBLIC` with the value `yes`, so that the published image is scanned every day.
4. Only then publish the draft of the release.

You can check the origin of an image yourself:

```
gh attestation verify oci://ghcr.io/k0lp4tzki/retrievarr:0.4.0 --repo k0lp4tzki/retrievarr
```

## What else runs

| When | What |
|---|---|
| Every day | The same checks once more, because vulnerabilities become known without any change to the code. If something fails, GitHub sends an e-mail. If nothing happens in the repository for 60 days, GitHub switches this check off. It can be switched on again under "Actions". |
| Every week | Dependabot suggests new versions, no earlier than seven days after they appear. These pull requests have to pass, too. This covers the actions, the development packages and Bun, for the image and for all checks. Gitleaks, Actionlint and Grype are fixed in the workflows with version and checksum and have to be updated by hand. |
| For a tag such as `v0.3.0` | Check everything, then wait for a human to approve it. After that, the image that was tested is published unchanged, with a proof of origin. An existing version is never overwritten. Last comes a **draft** of a release with archive and checksums. [Version 0.3.0](https://github.com/k0lp4tzki/retrievarr/actions/runs/52097702730) was the first to go this way. |

## How the checks protect themselves

- **Fixed versions.** Foreign actions are pinned to a commit. Gitleaks, Actionlint and zizmor are also compared with a checksum, so a release that was exchanged later is noticed. [Bun](#one-place-for-the-version-of-bun) must be signed by its makers. Only the analysis program of CodeQL is loaded by GitHub without this comparison.
- **Hardly any rights.** Every job may only read. The exceptions are CodeQL, for its findings, and the release.
- **No secrets.** The checks need no credentials. A foreign pull request therefore cannot steal any.

## Limits

- **A pull request can change the checks themselves.** If you merge changes under `.github`, in `test`, in `dev` or to configuration files in the main folder (such as `package.json`, `bunfig.toml` or a new `.gitleaks.toml`), you have to read them with special care. The comment `gitleaks:allow` also switches off the search for its line. No automation helps against that.
- **With strangers, the checks wait.** As long as nothing by someone has been merged yet, the checks only start once you approve them on the page of the pull request. Before that, read what it changes under `.github`, in `test` and in `dev`.
- **Whoever manages the repository** can switch the protection off again.
- **Green does not mean free of errors.** The checks find what they look for. They do not replace an independent review by a human.
