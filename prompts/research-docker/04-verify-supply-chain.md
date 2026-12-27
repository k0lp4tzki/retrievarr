# Verify: Supply chain

[← All prompts](../README.md) · [Report](../../docs/reports/research-docker.md)

|  |  |
|---|---|
| Part of | Research: images, containers and publishing |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:16 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 6 / 58 |
| Output tokens | 15,045 |

## Prompt

```text
Project: a small self-hosted open source program (TypeScript, runs directly with Bun 1.4.5, no runtime
dependencies, SQLite through bun:sqlite, AGPL-3.0) for home servers. It has two processes: "web" (page on port
7387) and "worker" (holds the encrypted API keys, talks to Radarr and Sonarr). They talk through a unix socket
file. A Docker image is being designed: two containers from the same image, each with its own user, so that
web can read neither the database nor the secret of the worker. It is a design only: write no files, download
no files, run nothing that changes the computer. Read public documentation with WebFetch and WebSearch (load
WebSearch through ToolSearch if needed). Today is December 27, 2026. Give only facts that you have read at a
source, with its address, and quote at most 15 words from any page. Name what you could not find out under
"open". Mention no private details in requests.

Check these statements of another agent about the topic "supply" at their sources, or at better ones. Try to
refute them. Number them from 1 in the given order and give one verdict for each.

[
 {
  "number": 1,
  "statement": "A package first published from a personal account to ghcr.io is private. Once made public it
  can never be made private again.",
  "source":
  "https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility",
  "quote_or_line": "\"Once you make a package public, you cannot make it private again.\"",
  "consequence": "The owner must switch the package to public by hand once after the first push. Inspect the
  first image while it is still private, because the switch is final."
 },
 {
  "number": 2,
  "statement": "A package is linked to its repository through the label org.opencontainers.image.source, or
  through the web page or command line. A linked package inherits the repository's access permissions but not
  its visibility. A push with GITHUB_TOKEN fails if the same package name was pushed earlier without a link to
  the repository.",
  "source":
  "https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
  and
  https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility",
  "quote_or_line": "Sections on labelling images, GITHUB_TOKEN and inherited access (paraphrased)",
  "consequence": "Set the source label in the image and make the very first push from the workflow, not from a
  personal computer."
 },
 {
  "number": 3,
  "statement": "GitHub's own example for ghcr.io gives the publishing job contents: read, packages: write,
  attestations: write and id-token: write.",
  "source": "https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images",
  "quote_or_line": "Example workflow, permissions block (paraphrased)",
  "consequence": "No personal access token is needed. Give these rights only to the publishing job; build,
  test and scan jobs get contents: read."
 },
 {
  "number": 4,
  "statement": "In personal repositories, GITHUB_TOKEN by default has only read access to contents and
  packages.",
  "source":
  "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository",
  "quote_or_line": "Section on workflow permissions (paraphrased)",
  "consequence": "Write rights must be named explicitly in the workflow; leave the repository default
  restricted."
 },
 {
  "number": 5,
  "statement": "Public packages are free. Storage and bandwidth of the container registry are currently free
  too, with at least one month's notice before a change.",
  "source": "https://docs.github.com/en/billing/concepts/product-billing/github-packages",
  "quote_or_line": "Free use for public packages (paraphrased)",
  "consequence": "No cost to plan for."
 },
 {
  "number": 6,
  "statement": "ghcr.io limits each layer to 10 GB and each upload to 10 minutes. Public images can be pulled
  anonymously.",
  "source":
  "https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry",
  "quote_or_line": "Troubleshooting and visibility sections (paraphrased)",
  "consequence": "The limits should not matter for a small image, and users need no GitHub login to pull it."
 },
 {
  "number": 7,
  "statement": "For a multi-platform image, the description shown on GitHub comes from the annotations field
  of the manifest, not only from an image label. docker/metadata-action writes annotations at manifest level
  by default and can also write them to the index.",
  "source":
  "https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
  and https://github.com/docker/metadata-action",
  "quote_or_line": "DOCKER_METADATA_ANNOTATIONS_LEVELS, default manifest",
  "consequence": "Include the index level (manifest,index), otherwise the package page may lack a
  description."
 },
 {
  "number": 8,
  "statement": "A public package version with more than 5,000 downloads cannot be deleted by the owner; that
  needs GitHub Support. Deleted packages can be restored within 30 days if the name is still free.",
  "source": "https://docs.github.com/en/packages/learn-github-packages/deleting-and-restoring-a-package",
  "quote_or_line": "Limits and restore conditions (paraphrased)",
  "consequence": "A faulty release should be followed by a new version. Do not rely on withdrawing it."
 },
 {
  "number": 9,
  "statement": "GitHub offers standard arm64 Linux runners for public repositories: ubuntu-22.04-arm,
  ubuntu-24.04-arm and ubuntu-26.04-arm, each with 4 CPUs, 16 GB RAM and 14 GB disk. Standard runners are free
  and unlimited for public repositories.",
  "source": "https://docs.github.com/en/actions/reference/runners/github-hosted-runners",
  "quote_or_line": "Runner table for public repositories (paraphrased)",
  "consequence": "Build and test arm64 natively, including a real start of both containers. QEMU is not
  required."
 },
 {
  "number": 10,
  "statement": "Docker warns that QEMU emulation can be much slower than native builds, especially for
  compute-heavy work, but it needs no Dockerfile change.",
  "source": "https://docs.docker.com/build/building/multi-platform/",
  "quote_or_line": "QEMU section (paraphrased)",
  "consequence": "QEMU is a workable fallback for an image that mostly copies files, but native runners give
  the better test."
 },
 {
  "number": 11,
  "statement": "Docker provides a reusable workflow, docker/github-builder build.yml@v1. It runs each platform
  on its own runner, assembles the final manifest and signs attestation manifests through GitHub OIDC. SBOM is
  off by default. It also has a verify workflow and outputs cosign verify commands.",
  "source": "https://github.com/docker/github-builder and
  https://docs.docker.com/build/ci/github-actions/multi-platform/",
  "quote_or_line": "Inputs distribute (true), sign (auto), sbom (false)",
  "consequence": "It saves writing a matrix and merge job. The price is more reliance on foreign code, and the
  signer is then Docker's workflow, not your own."
 },
 {
  "number": 12,
  "statement": "docker/build-push-action (v4 and later) adds provenance automatically: mode=max for public
  repositories. SBOM must be enabled with sbom: true. Attestations need a direct push; load: true and the
  docker exporter do not carry them.",
  "source": "https://docs.docker.com/build/ci/github-actions/attestations/",
  "quote_or_line": "Default provenance and SBOM sections (paraphrased)",
  "consequence": "Set provenance: mode=max and sbom: true explicitly. A locally loaded test image will not
  contain them."
 },
 {
  "number": 13,
  "statement": "Provenance with mode=max exposes the values of build arguments and embeds the full
  Dockerfile.",
  "source": "https://docs.docker.com/build/metadata/attestations/slsa-provenance/",
  "quote_or_line": "mode=max section (paraphrased)",
  "consequence": "Never pass a secret as a build argument. This image should need no build secret at all."
 },
 {
  "number": 14,
  "statement": "BuildKit stores attestations in the image index as extra manifests with platform
  unknown/unknown.",
  "source": "https://docs.docker.com/build/metadata/attestations/attestation-storage/",
  "quote_or_line": "architecture and os: unknown",
  "consequence": "An extra unknown/unknown entry in the registry view is expected, not a fault."
 },
 {
  "number": 15,
  "statement": "actions/attest-build-provenance has been only a wrapper around actions/attest since version 4,
  and new projects should use actions/attest. actions/attest-sbom is being deprecated in favour of
  actions/attest.",
  "source": "https://github.com/actions/attest-build-provenance and https://github.com/actions/attest-sbom",
  "quote_or_line": "Notices at the top of both READMEs (paraphrased)",
  "consequence": "Plan with actions/attest for both: provenance by default, SBOM through sbom-path."
 },
 {
  "number": 16,
  "statement": "The newest actions/attest release shown is v4.2.2 (4 August), marked immutable. For images it
  needs subject-name without a tag, subject-digest and optionally push-to-registry: true (default false). SBOM
  files must be SPDX or CycloneDX JSON, at most 16 MB.",
  "source": "https://github.com/actions/attest and https://github.com/actions/attest/releases",
  "quote_or_line": "Inputs section; release list",
  "consequence": "Feed it the digest of the final multi-platform index. Attesting an SBOM needs a separate
  SBOM file, not only sbom: true at build time."
 },
 {
  "number": 17,
  "statement": "Artifact attestations are available in public repositories on all current GitHub plans.
  Storage records (create-storage-record, artifact-metadata: write) work only for organization-owned
  repositories.",
  "source": "https://raw.githubusercontent.com/actions/attest/main/README.md",
  "quote_or_line": "Notes on plans and storage records (paraphrased)",
  "consequence": "Attestations work for a personal public repository. Set create-storage-record: false and
  omit artifact-metadata: write."
 },
 {
  "number": 18,
  "statement": "For public repositories, attestations use Sigstore's public instance and are written to a
  public, immutable transparency log. On their own they give SLSA v1.0 Build Level 2; Level 3 needs more
  isolation, for example a reusable build workflow. They do not prove that an image is secure.",
  "source": "https://docs.github.com/en/actions/concepts/security/artifact-attestations",
  "quote_or_line": "Sections on Sigstore and SLSA levels (paraphrased)",
  "consequence": "Repository name, workflow and commit become permanently public. Describe the attestation as
  proof of origin, not of safety."
 },
 {
  "number": 19,
  "statement": "Images are checked with gh attestation verify oci://ghcr.io/OWNER/IMAGE:TAG -R OWNER/REPO. The
  user must be logged in to the registry. The default predicate is SLSA provenance v1, so an SBOM check needs
  --predicate-type, e.g. https://spdx.dev/Document/v2.3.",
  "source": "https://cli.github.com/manual/gh_attestation_verify and
  https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations",
  "quote_or_line": "Options --repo, --predicate-type",
  "consequence": "Document both commands and the login step, although the image itself can be pulled
  anonymously."
 },
 {
  "number": 20,
  "statement": "gh attestation verify can be narrowed with --signer-workflow, --source-ref and
  --deny-self-hosted-runners. --bundle-from-oci reads the attestation from the registry. If a reusable
  workflow signed, --signer-workflow or --signer-repo is required.",
  "source": "https://cli.github.com/manual/gh_attestation_verify",
  "quote_or_line": "Options section",
  "consequence": "Recommend --signer-workflow with the release workflow, so an attestation from another
  workflow in the repository is not accepted. --bundle-from-oci requires push-to-registry: true."
 },
 {
  "number": 21,
  "statement": "cosign can sign images keyless with short-lived keys through OIDC, GitHub included. Checking
  uses --certificate-identity and --certificate-oidc-issuer.",
  "source": "https://docs.sigstore.dev/cosign/signing/signing_with_containers/ and
  https://docs.sigstore.dev/cosign/verifying/verify/",
  "quote_or_line": "Options --certificate-identity, --certificate-oidc-issuer",
  "consequence": "Inference, not stated by a source: since GitHub attestations already use Sigstore and bind
  the digest to the workflow, an extra cosign signature is optional. It mainly helps users whose tools check
  only cosign signatures."
 },
 {
  "number": 22,
  "statement": "SOURCE_DATE_EPOCH can be set as env on the build step, for example from the commit time (git
  log -1 --pretty=%ct). It sets the timestamps in the image config, history and index annotation.",
  "source": "https://docs.docker.com/build/ci/github-actions/reproducible-builds/ and
  https://raw.githubusercontent.com/moby/buildkit/master/docs/build-repro.md",
  "quote_or_line": "SOURCE_DATE_EPOCH sections",
  "consequence": "Use the commit time of the release tag; it is simple and also gives a sensible creation
  date."
 },
 {
  "number": 23,
  "statement": "File timestamps inside the image layers are changed only with the additional output option
  rewrite-timestamp=true, which needs BuildKit 0.13 or later. Base images can be fixed by digest.",
  "source": "https://raw.githubusercontent.com/moby/buildkit/master/docs/build-repro.md",
  "quote_or_line": "rewrite-timestamp=true",
  "consequence": "SOURCE_DATE_EPOCH alone is not enough. Also pin the base image by digest and avoid unpinned
  package installs."
 },
 {
  "number": 24,
  "statement": "Docker notes that the digest of the final index can still differ between builds, because
  provenance contains data of the particular run.",
  "source": "https://github.com/docker/github-builder",
  "quote_or_line": "Note on provenance and digests (paraphrased)",
  "consequence": "Promise reproducibility only for the image manifest per platform, not for the index digest,
  and compare at that level."
 },
 {
  "number": 25,
  "statement": "In March 2026 Trivy was compromised (GHSA-69fq-xp46-6x23, CVE-2026-33634). On 19 March, 76 of
  77 tags of trivy-action and all 7 tags of setup-trivy were moved to credential-stealing commits, and a
  malicious Trivy v0.69.4 was published. On 22 March, malicious Docker Hub images 0.69.5 and 0.69.6 followed.
  It continued an attack that began in late February, after credentials were not fully rotated.",
  "source": "https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23",
  "quote_or_line": "Advisory: affected components and timeline (paraphrased)",
  "consequence": "This speaks against Trivy as first choice. If used, only pinned, and never in a job with
  write rights or secrets."
 },
 {
  "number": 26,
  "statement": "According to the advisory, pinning trivy-action to a commit from before 9 April 2025 could
  still have pulled in a malicious setup-trivy.",
  "source": "https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23",
  "quote_or_line": "Note on SHA pinning (paraphrased)",
  "consequence": "A commit pin protects only the first level. Nested actions must be locked as well."
 },
 {
  "number": 27,
  "statement": "Trivy-action releases shown since then are marked immutable; the newest is v0.36.0 (22
  April).",
  "source": "https://github.com/aquasecurity/trivy-action/releases",
  "quote_or_line": "v0.36.0, Latest, Immutable",
  "consequence": "The project has hardened its releases, so Trivy is not ruled out, but the history of two
  linked incidents remains."
 },
 {
  "number": 28,
  "statement": "anchore/scan-action (Grype) has no published security advisories. Its newest release is v7.4.3
  (23 November), and all releases shown are marked immutable.",
  "source": "https://github.com/anchore/scan-action/security/advisories and
  https://github.com/anchore/scan-action/releases",
  "quote_or_line": "v7.4.3, Latest, Immutable",
  "consequence": "Grype through scan-action is the most suitable candidate of the three on the evidence read."
 },
 {
  "number": 29,
  "statement": "Grype itself has one published advisory: disclosure of credentials in its JSON output, rated
  high, 24 November 2025 (GHSA-6gxw-85q2-q646).",
  "source": "https://github.com/anchore/grype/security/advisories",
  "quote_or_line": "GHSA-6gxw-85q2-q646",
  "consequence": "This is a flaw, not a takeover of the project. Use a current version and give the scan job
  no registry credentials."
 },
 {
  "number": 30,
  "statement": "scan-action accepts an image, a path or an SBOM. By default it fails the build from severity
  medium; severity-cutoff and only-fixed can change this. The default output is SARIF.",
  "source": "https://github.com/anchore/scan-action",
  "quote_or_line": "fail-build: true, severity-cutoff: medium, only-fixed: false",
  "consequence": "A sensible gate is severity-cutoff: high with only-fixed: true, so unfixable base image
  findings do not block every release. Scan each platform separately."
 },
 {
  "number": 31,
  "statement": "Docker Scout's action requires a Docker Hub login, and the Scout CLI it runs is governed by
  the Docker Subscription Service Agreement.",
  "source": "https://github.com/docker/scout-action",
  "quote_or_line": "Authentication and license sections (paraphrased)",
  "consequence": "It needs an additional account and secret and is not open source tooling, so it fits this
  project poorly."
 },
 {
  "number": 32,
  "statement": "Moved tags are a recurring attack: tj-actions/changed-files and reviewdog/action-setup in
  March 2025, and actions-cool/issues-helper in May 2026. In the latter, only workflows pinned to a known-good
  full commit were unaffected.",
  "source":
  "https://www.cisa.gov/news-events/alerts/2025/03/18/supply-chain-compromise-third-party-github-action-cve-2025-30066
  and https://thehackernews.com/2026/05/github-actions-supply-chain-attack.html",
  "quote_or_line": "CVE-2025-30066, CVE-2025-30154; report of 19 May 2026",
  "consequence": "No action in the release workflow may be referenced by tag alone, and as few third-party
  actions as possible should be used."
 },
 {
  "number": 33,
  "statement": "Workflow lockfiles have been generally available since 28 October 2026, on the Free plan too.
  gh actions-lock creates .github/workflows/actions.lock, which fixes the commits of actions including nested
  ones. GitHub's security guide ranks it above commit pinning. Dependabot updates it in the same pull
  request.",
  "source":
  "https://blog.github.com/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/ and
  https://docs.github.com/en/actions/reference/security/secure-use",
  "quote_or_line": "Changelog of October 28, 2026",
  "consequence": "Plan a lockfile for the release workflow and switch on the \"Require lockfile\" policy. It
  does not judge whether an action is safe, so review before locking."
 },
 {
  "number": 34,
  "statement": "The lockfile does not cover calls to reusable workflows; those must be pinned by full commit
  SHA. The repository setting that requires SHA pinning still permits reusable workflows by tag.",
  "source": "https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles and
  https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository",
  "quote_or_line": "Reusable workflow exceptions (paraphrased)",
  "consequence": "If docker/github-builder is used, write the full commit SHA instead of @v1; no setting
  enforces this."
 },
 {
  "number": 35,
  "statement": "docker/build-push-action is at v7.4.0 (15 September); releases from v7.0.0 on are marked
  immutable.",
  "source": "https://github.com/docker/build-push-action/releases",
  "quote_or_line": "v7.4.0, Latest, Immutable",
  "consequence": "Use the v7 line, locked to its commit."
 },
 {
  "number": 36,
  "statement": "No immutable tags for ghcr.io were found. The feature request is unanswered, and a user
  confirmed on 4 September 2026 that the function is still missing.",
  "source": "https://github.com/orgs/community/discussions/181783",
  "quote_or_line": "Discussion status \"Unanswered\"; comment of Sep 4, 2026",
  "consequence": "Even 0.3.0 can technically be overwritten. Print the digest in the release notes, recommend
  image:0.3.0@sha256:..., and let the workflow stop if the version tag already exists."
 },
 {
  "number": 37,
  "statement": "GitHub's immutable releases lock the git tag to its commit and protect the release files, and
  create a release attestation automatically. Title and notes stay editable. GitHub recommends making a draft,
  attaching all files and then publishing.",
  "source": "https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases",
  "quote_or_line": "Sections on protection and best practice (paraphrased)",
  "consequence": "Switch it on for the repository. The page does not mention container images, so the digest
  must be written in the release to connect the two."
 },
 {
  "number": 38,
  "statement": "Tag rulesets offer \"Restrict updates\" and \"Restrict deletions\" for tags that match a
  pattern.",
  "source":
  "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets",
  "quote_or_line": "Restrict updates; Restrict deletions",
  "consequence": "Protects v* git tags even before the release is published, as a supplement to immutable
  releases."
 },
 {
  "number": 39,
  "statement": "docker/metadata-action generates 0.3.0, 0.3 and latest from a git tag such as v0.3.0.
  Pre-releases get only their full version. It advises against a bare major tag 0 while the version is
  0.y.z.",
  "source": "https://github.com/docker/metadata-action",
  "quote_or_line": "type=semver patterns; major version zero section",
  "consequence": "Publish 0.3.0, 0.3 and latest, but no tag 0. Use the exact version in the compose example."
 },
 {
  "number": 40,
  "statement": "An environment can require reviewers: up to six users or teams, one approval suffices. On the
  Free plan this works in public repositories. Self-review can be forbidden, and admin bypass can be switched
  off. Deployment can be limited to chosen branches and tags.",
  "source": "https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments",
  "quote_or_line": "Required reviewers section (paraphrased)",
  "consequence": "Create an environment such as release with the owner as reviewer, allow only v* tags and
  disable admin bypass. With a single maintainer, self-review must stay allowed, or nobody can approve."
 },
 {
  "number": 41,
  "statement": "A job may wait up to 30 days for environment approval; the whole run may last at most 35 days
  including waiting. Rejecting makes the workflow fail.",
  "source": "https://docs.github.com/en/actions/reference/limits and
  https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments",
  "quote_or_line": "Gate approval time: 30 days; workflow run: 35 days",
  "consequence": "Order: build, test and scan without write rights, then approval, then a publish job holding
  the write rights that pushes, attests and tags."
 },
 {
  "number": 42,
  "statement": "Draft releases do not trigger workflows through created, edited or deleted; published does
  trigger. Apart from workflow_dispatch and repository_dispatch, events caused by GITHUB_TOKEN generally start
  no new workflow run.",
  "source":
  "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows",
  "quote_or_line": "release event and GITHUB_TOKEN notes (paraphrased)",
  "consequence": "Publishing a draft by hand can serve as the approval step by itself. If the workflow
  publishes the release with GITHUB_TOKEN, do not expect a second workflow to start from it."
 },
 {
  "number": 43,
  "statement": "docker buildx imagetools create can put a new tag on an existing digest without rebuilding.
  With a single index as source it makes an exact copy.",
  "source": "https://docs.docker.com/reference/cli/docker/buildx/imagetools/create/",
  "quote_or_line": "--prefer-index, default true",
  "consequence": "Alternative flow: push a candidate, scan and attest that digest, and add 0.3.0, 0.3 and
  latest only after approval. The candidate is already publicly visible once the package is public."
 }
]
```
