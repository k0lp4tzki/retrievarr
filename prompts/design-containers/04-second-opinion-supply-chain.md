# Second opinion: Supply chain

[← All prompts](../README.md) · [Report](../../docs/reports/design-containers.md)

|  |  |
|---|---|
| Part of | Criticism of the design of the containers |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:26 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 5 / 17 |
| Output tokens | 11,249 |

## Prompt

```text
Retrievarr is a self-hosted program that starts searches in Radarr and Sonarr. A Docker image is being
designed, mainly for Unraid 7. It is a design, no code exists yet. Read:
- <workspace>/entwurf-docker.md, the design, in German
- <workspace>/docker-fakten.txt and <workspace>/unraid-fakten.json, facts checked at their sources, with open
  points
- <workspace>/r2, the source of the program (src/, SECURITY-CONCEPT.md, CONCEPT.md, .github/)
Change none of these files and run nothing against the network, except reading public documentation with
WebFetch or WebSearch (through ToolSearch) if a point needs it. Put no private details in requests. You may
write small experiments in a new folder of your own under <workspace>/entwurf-pruefung/ and run them with Bun.
Docker is not available here.
Write in English. Report only what matters for the design: something that is wrong, would not work, is weaker
than claimed, or is missing. Prove it with a line of the code, a checked fact or a source. Matters of taste do
not count, and no finding is a good result as well. Do not review the sign-in of the page. Severity: high =
the separation or a promise of security breaks, or it cannot work as described; medium = users will stumble
over it or lose data; low = the rest.

Give a second opinion on these findings of another reviewer. Try to refute each one at the code, the facts or
a source. Use the same titles, and improve the fix where a simpler or safer one exists.

[
 {
  "title": "The design does not ensure that the tested image is the published one",
  "severity": "medium",
  "place": "Section 9, points 1 to 3",
  "what": "The design says 'the same checks', then approval, then one job 'loads the image to ghcr.io'. It
  never says that this is the same image. The obvious implementation rebuilds in the publishing job, so the
  published bytes were neither tested nor scanned. The obvious repair, passing the image on as a workflow
  artifact, has a gap too: another job of the same run can replace an artifact. A compromised scanner or test
  action with only read rights could then swap the image, and the publishing job would attest it as genuine.",
  "proof": "docker-fakten supply 12: build-push-action's attestations 'need a direct push; load: true and the
  docker exporter do not carry them', which pushes towards a rebuild. Supply 24: the index digest can differ
  between builds. The upload-artifact README shows a second job replacing an earlier artifact with overwrite:
  true; it names no permission needed for this.",
  "fix": "State it as a rule: build once, publish exactly that. The build job writes an OCI archive and passes
  its digest on as a job output. Tests and scan check that digest before use. The publishing job contains no
  build step, compares the digest with the build job's output (not with a file in the artifact), copies the
  image unchanged, compares the digest in the registry and only then attests it. Show the digest in the run
  summary, so that the approval refers to something specific."
 },
 {
  "title": "The new image checks do not block merging unless they are wired into 'All checks passed'",
  "severity": "medium",
  "place": "Section 9, point 1",
  "what": "The design plans new jobs for every pull request but does not mention the merge rule. In a separate
  workflow file, or as a job missing from the list, they can fail and the pull request can still be merged.
  The release and the daily run would skip them as well, because both call checks.yml.",
  "proof": "rulesets/main.json requires only the context 'All checks passed'. In checks.yml that job has
  'needs: [types, tests, mutations, simulation, secrets, dependencies, codeql, workflows]' and checks 'length
  == 8'. A job in checks.yml that is not in needs is ignored without a message; one added to needs without
  changing the 8 makes every run fail.",
  "fix": "Write into section 9: the image jobs go into checks.yml, into needs of 'passed', and the number is
  raised. The publishing job stays outside, in release.yml, because daily.yml and release.yml call checks.yml
  with read rights for contents and actions plus security-events: write, and a called workflow cannot raise
  them."
 },
 {
  "title": "The approval fails open if the environment 'release' is not set up",
  "severity": "medium",
  "place": "Section 9, point 2",
  "what": "The design relies on 'the workflow waits for your approval (environment release)'. The waiting is a
  repository setting, not part of the workflow. If the environment is missing, GitHub creates it without
  protection, and the image is published at once. The first public image could go out unapproved, and a public
  package cannot be made private again. The setting is also not listed as a step anywhere in the design.",
  "proof": "GitHub documentation on managing environments: 'the newly created environment will not have any
  protection rules or secrets configured.' release.yml only says 'Can be limited to certain people in the
  settings of the repository'. .github holds a ruleset file for main but nothing for the environment.",
  "fix": "Make it a numbered setup step before the first tag: required reviewer = owner, only v* tags, admin
  bypass off, self-review allowed (supply 40). Test it with a harmless job first. A protected environment
  variable that the publishing job requires to be present makes a missing environment fail instead of pass,
  because a newly created environment has none."
 },
 {
  "title": "'latest' reaches users before the maintainer can try the published image on Unraid",
  "severity": "medium",
  "place": "Section 9, points 2 and 5; sections 7 and 11",
  "what": "One approval publishes 0.3.0, 0.3 and latest together. The open points in section 11 (Extra
  Parameters, named volumes, first use of an empty volume) can only be answered on a real Unraid server, not
  on a GitHub runner. The first moment the maintainer can pull the image normally is also the moment every
  user of 'latest' gets it. Withdrawing it is not dependable. The present release has a second stop, a draft
  that someone must publish; the image would bypass it.",
  "proof": "Section 9 lists the tags without an order. release.yml: 'Prepares a release, but publishes
  nothing: someone has to press the button.' Supply 8: a public version with more than 5,000 downloads cannot
  be deleted by the owner. Supply 42 and 43: publishing a draft by hand triggers a workflow, and imagetools
  create can put a tag on an existing digest without rebuilding.",
  "fix": "After the approval, publish only the exact version (0.3.0) and create the draft release with the
  digest file. Try it on the server. Publishing the draft then starts a small job that points 0.3 and latest
  to the same digest. Pre-releases never move latest: the present trigger 'v*.*.*' also matches v0.3.0-rc.1."
 },
 {
  "title": "No path for updating the base image, and Bun's version will drift apart",
  "severity": "medium",
  "place": "Section 3, first point; section 9",
  "what": "The base image is pinned by checksum, but the design does not say how it is renewed. A pinned
  digest receives no fixes by itself. The project has almost no other foreign code, so Bun and its built-in
  SQLite are the main thing to update. Bun's version would also stand in two independent places: the CI action
  (with its own checksums) and the Dockerfile. If Dependabot raises only the Dockerfile, all unit, mutation
  and simulation tests run on a different Bun from the one in the image.",
  "proof": "dependabot.yml has only the entries github-actions and bun, no docker. The version 1.4.5 and its
  checksums are plain values in .github/actions/bun/action.yml, with the comment 'change all three values' by
  hand. Image 37: Dependabot has no security updates for docker. Image 19: SQLite fixes arrive only with a new
  Bun version. Image 39: a rebuild under the same version tag may not be reported.",
  "fix": "Add a docker entry to dependabot.yml. Add a check that fails if the Bun version in the Dockerfile
  differs from the one in action.yml. State the rule for security releases of Bun: do not wait for the
  seven-day cooldown, raise both by hand and publish a patch version. State that a fix in the base image
  always needs a new version of Retrievarr, because users get it only that way."
 },
 {
  "title": "The planned break-in test proves only one of the two separations",
  "severity": "medium",
  "place": "Section 9, point 1, against section 2 ('Die Trennung ist doppelt')",
  "what": "Section 2 claims two barriers: the folders are not mounted, and the page would have no rights to
  them. From inside the normally started page container only the first can be tested, because there is nothing
  there whose rights could refuse. If the modes or user numbers were wrong, this test would still be green. It
  would also be green if the attempt itself were broken, for example by a wrong path or because the distroless
  image has no shell to run it.",
  "proof": "The table in section 2 says '/secret: nicht eingebunden' for the page. Section 8, point 5 makes
  the page refuse to start if it can see the worker's data or secret, so the normal start cannot be used to
  test the second barrier. Section 3: no shell in the image.",
  "fix": "Test each barrier separately, with 'bun -e' as the entrypoint. (1) In the real page container: the
  paths do not exist. (2) A probe as 47381:47380 with the worker's data and secret mounted on purpose: every
  read and write must end in EACCES, and deleting or replacing the socket must fail. (3) The same probe as
  47382 must succeed, as proof that the test works. (4) The page itself refuses to start with these mounts.
  Also read /proc/self/status in both running containers (CapEff 0, NoNewPrivs 1) and try writing to the root
  file system."
 },
 {
  "title": "CI tests its own start options, not the ones users get",
  "severity": "medium",
  "place": "Section 9, point 1; sections 4 and 10",
  "what": "The hardening will exist at least three times: in the CI commands, in the Compose file and in
  ExtraParams of the two Unraid templates. The image cannot enforce read-only, dropped capabilities or the
  limits itself. If one option is missing or mistyped in a template, all planned tests stay green and the
  users run without it. Section 11 tests the templates once by hand, which does not protect later changes.",
  "proof": "Section 4 lists the options as docker flags; section 10 offers two templates and one Compose file.
  Unraid facts: ExtraParams is inserted into docker create as text. Nothing in section 9 reads the templates
  or the Compose file.",
  "fix": "Start the CI containers from the shipped files: use compose.yaml for one run, and for the other take
  ExtraParams, PostArgs, ports and mounts out of the two XML files and build docker create from them. Compare
  the result with docker inspect against one list of required values. Say openly that Unraid itself (shfs, web
  interface, appdata rights) remains a manual test. Note for the replica apps: dev/fake-arr.ts listens on
  127.0.0.1 only, so a worker in the bridge network cannot reach it as it is."
 },
 {
  "title": "A scanner in the required check can block every merge, including the repair",
  "severity": "medium",
  "place": "Section 9, points 1 and 6",
  "what": "The design does not say when the scan fails. With the default of scan-action a newly published
  medium flaw in glibc, for which no fix exists, turns every pull request and every release red although
  nobody changed anything. With only one required check and an empty bypass list there is no way around it
  except changing the workflow or the ruleset. That trains the maintainer to switch the check off.",
  "proof": "Supply 30: scan-action fails 'from severity medium' by default; recommended is severity-cutoff:
  high with only-fixed: true. rulesets/main.json: 'bypass_actors': [] and only 'All checks passed' is
  required.",
  "fix": "Fix the threshold in the design: fail only for high or worse with an available fix. Everything else
  is only reported. Allow an exception file in the repository with a reason and an expiry date for each
  entry."
 },
 {
  "title": "The daily scan stops by itself in a quiet project",
  "severity": "low",
  "place": "Section 9, point 6",
  "what": "The daily scan matters most when nobody is working on the code, and that is when GitHub switches it
  off. In addition, a scan of a two-platform image does not by itself cover both platforms, and the job fails
  every day until a first image exists.",
  "proof": "GitHub documentation on events: 'In a public repository, scheduled workflows are automatically
  disabled when no repository activity has occurred in 60 days.' Supply 30, correction: scan-action has no
  platform input; each platform's digest must be scanned.",
  "fix": "Mention the limit in the design. Weekly Dependabot pull requests may keep the repository active, but
  this is not certain. Scan 'latest' by the digest of each platform. Add the job only after the first image
  has been published. Describe what follows a finding: a new patch version."
 },
 {
  "title": "Fixing actions to a commit does not fix what they download",
  "severity": "low",
  "place": "Section 9, points 2 to 4",
  "what": "The design argues with the attack on Trivy but does not carry the lesson over to its own actions.
  Pinning scan-action by commit still lets it load an install script and a Grype binary during the run, with
  no checksum written down in this repository. The publishing job is the most sensitive place: packages:
  write, id-token: write and attestations: write together let any action in it publish and certify a foreign
  image.",
  "proof": "Supply 26: a commit pin 'protects only the first level'. scan-action's action.js runs
  https://raw.githubusercontent.com/anchore/grype/<version>/install.sh and compares no checksum in its own
  code. The present workflows already do it better: gitleaks and actionlint are downloaded with a fixed
  SHA256.",
  "fix": "Fetch Grype as a program with a fixed checksum, as with gitleaks. In the publishing job allow only
  actions/* and a login and copy by command line; no metadata, scan or build action. Keep contents: write
  (draft release) in a different job from packages: write. Do not use a build cache for releases: a tag run
  may restore caches of main, and GitHub warns of cache poisoning. A workflow lockfile (supply 33) covers
  nested actions."
 },
 {
  "title": "Version tags are not protected against being overwritten",
  "severity": "low",
  "place": "Section 9, point 5",
  "what": "The design records that tags can be overwritten and puts the checksum into a file, but nothing
  prevents an accidental overwrite. Rerunning the release workflow, or moving the git tag, would replace
  0.3.0. The checksum file is only dependable if the release itself cannot be changed.",
  "proof": "Supply 36: ghcr.io has no immutable tags; advice there: 'let the workflow stop if the version tag
  already exists'. Supply 37 and 38: immutable releases and tag rulesets exist but must be switched on.
  rulesets/main.json has 'target': 'branch' only.",
  "fix": "Before pushing, stop if the version tag already exists with another digest. Switch on immutable
  releases, attach the digest as a file (notes stay editable) and add a tag ruleset for v* that forbids
  updating and deleting. Whether tag rulesets are available on this plan is still open in the facts."
 },
 {
  "title": "'Anyone can check it with one command' is not quite true",
  "severity": "low",
  "place": "Section 9, point 3",
  "what": "Checking image and SBOM takes two different commands, plus the gh program and, according to the
  manual, a login to the registry. The simple command also accepts an attestation from any workflow of the
  repository, not only from the release workflow. Unraid checks none of this when it updates, so the
  attestation protects only those who check by hand.",
  "proof": "Supply 19: 'The user must be logged in to the registry' and 'an SBOM check needs
  --predicate-type'. Supply 20: recommend --signer-workflow, 'so an attestation from another workflow in the
  repository is not accepted'.",
  "fix": "Document the command with --signer-workflow for release.yml and the login step, and write that
  Unraid does not check it. Use actions/attest directly; the present attest-build-provenance is only a wrapper
  (supply 15). In a personal repository set create-storage-record: false (supply 17)."
 },
 {
  "title": "Claims for arm64 and old processors are not covered by a planned test",
  "severity": "low",
  "place": "Section 3, last point; section 9, point 1",
  "what": "The design promises arm64 and processors without AVX2 but does not say on which machines the image
  is tested. The present CI uses only amd64 runners, and its Bun action knows only the x64 checksums. An arm64
  image would then be published without ever having been started. The statement about AVX2 rests on Bun's
  documentation alone.",
  "proof": "checks.yml uses only ubuntu-24.04 and windows-2025. action.yml has the values LINUX
  (bun-linux-x64) and WINDOWS (bun-windows-x64) only. Image facts, open points: no confirmed report for 1.4.5
  on a specific old processor. Supply 9: free ubuntu-24.04-arm runners exist.",
  "fix": "Either leave arm64 out at first (next finding) or run the same container test on ubuntu-24.04-arm.
  For old processors, write 'according to Bun, not tested by us'."
 },
 {
  "title": "What is too much for one maintainer",
  "severity": "low",
  "place": "Section 3 (arm64) and section 9, points 3 and 6",
  "what": "Some parts cost upkeep and bring little for this project. arm64: doubles build, test and scan and
  is the only reason for merging two images into one index, which is also the hardest step for 'tested equals
  published'. The main target does not need it. A separately attested SBOM: the program has no runtime
  dependencies, so the list holds little more than Bun and a few Debian packages. Extra cosign signatures or
  promised reproducible builds would also be too much; the design rightly does not plan them.",
  "proof": "Unraid facts, 8: 'For Unraid amd64 is enough; arm64 serves only other home servers.'
  SECURITY-CONCEPT.md, rule 18: 'No runtime dependencies'. Supply 16: attesting an SBOM needs a separate file
  and step. Rule 19 in SECURITY-CONCEPT.md does promise an SBOM, so dropping its attestation needs a change
  there.",
  "fix": "First version: amd64 only, one build job, one container test, one Grype scan, one approval, one
  publishing job with a provenance attestation. Attach the SBOM as a plain file to the release if rule 19 is
  to stay. Add arm64 when someone asks for it. Keep, because they carry the security promise: the separation
  test, the pinned base image with Dependabot, publishing by digest and the approval."
 }
]
```
