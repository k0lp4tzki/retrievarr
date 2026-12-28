# Second opinion: Workflows

[← All prompts](../README.md) · [Report](../../docs/reports/round-17.md)

|  |  |
|---|---|
| Part of | Round 17: version 0.3 with its containers |
| Model | Claude Opus 5.6 (`claude-opus-5-6`) |
| Reasoning level | `medium` |
| Start | Dec 27, 09:57 (CET) |
| Runtime | 2 min |
| of which thinking | 1 min |
| Answers / tool calls | 4 / 11 |
| Output tokens | 8,771 |

## Prompt

```text
Retrievarr is a self-hosted program that starts searches in Radarr and Sonarr. Version 0.3 can run as two
containers from one image, mainly on Unraid. The code is in <workspace>/runde17 (a copy, read only for you).
New or changed in 0.3: src/container.ts, src/shared/{guard,boot,config,protocol}.ts,
src/worker/{server,main}.ts, src/web/{worker-client,server,net,store}.ts, src/reset-login.ts, texts in
src/web/public, Dockerfile, .dockerignore, docker/, compose.yaml, unraid/, dev/check-image.ts,
dev/templates.ts, test/container.test.ts, test/image.test.ts, .github/. The design behind it, in German:
<workspace>/entwurf-docker.md is an old version, the present one is not needed. Checked facts about Docker,
Bun images and Unraid: <workspace>/docker-fakten.txt and <workspace>/unraid-fakten.json.
Docker and Linux are not available on this computer (Windows, Bun 1.4.5), so the Dockerfile, the compose file
and dev/check-image.ts have NEVER been run. For experiments copy the folder to a new one of your own under
<workspace>/pruefung17/ and run Bun there; keep commands short and do not start more than one test file at a
time. Never touch any other folder, never contact a real Radarr or Sonarr. You may read public documentation
and public source code with WebFetch or WebSearch (load through ToolSearch), without private details in the
requests.
Write in English. Report only real defects: something wrong, not working, weaker than claimed or missing.
Prove each with a line of code, an experiment or a source. No matters of taste. No findings is a good result.
Do not review the sign-in of the page. Severity: high = the separation or the emergency stop breaks, or it
does not start at all; medium = users stumble over it, lose data, or a check proves nothing; low = the rest.

Give a second opinion on these findings of another reviewer. Try to refute each one at the code, by an
experiment or at a source. Use the same titles, and improve the fix where a simpler or safer one exists.

[
 {
  "title": "Every release after the first one stops, because the text for a missing version is never 'manifest
  unknown'",
  "severity": "medium",
  "place": ".github/workflows/release.yml:88-94",
  "what": "The step takes a version as free only if the output of 'docker manifest inspect' contains 'manifest
  unknown'. Docker 28.0.4, the version on ubuntu-24.04, swallows that answer of the registry and prints 'no
  such manifest: ghcr.io/...'. So v0.3.1, v0.4.0-beta.1 and every later new version end here with exit 1,
  after the approval. The only way on is FIRST_IMAGE=yes, and that lets every other error count as free too
  (network, no rights), which is exactly what the comment rules out. The push could then replace an existing
  version.",
  "proof": "docker/cli v28.0.4, cli/registry/client/fetcher.go: iterateEndpoints handles
  ErrorCodeManifestUnknown, ErrorCodeNameUnknown and ErrorCodeUnauthorized with 'continue', logs the original
  text only at debug level, and ends with 'return newNotFoundError(namedRef.String())', whose text is 'no such
  manifest: ' + ref. inspect.go returns this error unwrapped. Experiment: the original step under bash -eo
  pipefail with a stand-in docker that prints this line gives exit 1 with FIRST empty and exit 0 with
  FIRST=yes.",
  "fix": "Do not just search for 'no such manifest': Docker gives the same text for UNAUTHORIZED. Ask the
  registry with curl instead (token from https://ghcr.io/token, then the manifest with Accept headers for the
  Docker and OCI types) and decide by status: 200 compare .config.digest, 404 free, anything else stop. Limit
  FIRST_IMAGE to the answer of a package that does not exist yet, and remove the variable after the first
  release."
 },
 {
  "title": "A beta is prepared as a normal release and can become 'Latest'",
  "severity": "low",
  "place": ".github/workflows/release.yml:163",
  "what": "For v0.4.0-beta.1 the image correctly gets no 'latest', but the draft is created without
  --prerelease. Whoever presses the button without ticking the box by hand publishes the beta as a normal
  release, which GitHub can show as 'Latest'.",
  "proof": "The command is the same for all tags: gh release create \"$TAG\" finished/* --draft --verify-tag
  --title ... --generate-notes. The gh manual lists --prerelease as an option to set by hand, does not mention
  deriving it from the tag, and gives the default of --latest as 'automatic based on date and version'.",
  "fix": "Add --prerelease (and --latest=false) if the version contains a '-', with the same test as in line
  110."
 },
 {
  "title": "The test 'no check can fail without blocking the merge' misses the two simplest ways",
  "severity": "low",
  "place": "test/image.test.ts:104-108",
  "what": "It compares only the list in 'needs' and the number in the jq filter. If 'if: always()' disappears
  from the last job, a failed check makes that job skipped, and GitHub may then allow the merge. A job with
  'continue-on-error: true' reports success although it failed. Both changes stay unnoticed. The present
  checks.yml is right, only the guard is weaker than its name.",
  "proof": "Experiment in a copy: removed 'if: always()' from 'passed' -> image.test.ts 9 pass, 0 fail. Added
  'continue-on-error: true' to 'dependencies' -> 9 pass, 0 fail. GitHub's page on required status checks says
  of a job that depends on a failed one: 'The dependent job is skipped and may not block merging.'",
  "fix": "Also expect passed.if to be 'always()', and no 'continue-on-error' in any job or step. Add both
  mistakes to dev/prove-tests.ts."
 },
 {
  "title": "With the containerd image store the release breaks after the version was already pushed",
  "severity": "low",
  "place": ".github/workflows/release.yml:90 and 108, checks.yml:151",
  "what": "No problem today (Docker 28.0.4, classic store). But 'id' is taken from docker image inspect .Id
  and compared with .config.digest of the manifest. With the containerd store .Id is the digest of the
  manifest, so the two never match. Line 81 still passes, the push goes through, and line 108 then fails: the
  version is public without 0.3, latest, certificate or draft. A repeated run stops at line 90 with 'exists
  already, with something else in it'. This happens as soon as the jobs move to ubuntu-26.04.",
  "proof": "moby v28.0.4 daemon/containerd/image_inspect.go: 'ID: target.Digest.String()'. Docker
  documentation: the containerd store is the default for fresh installations from 29.0 on. runner-images
  toolset-2604.json: docker-ce 29.4.2; toolset-2404.json: 28.0.4.",
  "fix": "Record the config digest independently of the store, for example from the manifest inside image.tar
  (docker save), and compare that everywhere. At least check before the push that the store is the classic
  one, and stop otherwise."
 },
 {
  "title": "Repeating an older release moves 'latest' back",
  "severity": "low",
  "place": ".github/workflows/release.yml:109-115",
  "what": "Nothing checks whether a newer version is already published. If the publishing job of v0.3.0 failed
  after the push (for example at the certificate) and is repeated after v0.3.1 came out, the same image passes
  the check of line 90, and '0.3' and 'latest' point to 0.3.0 again. The templates for Unraid use ':latest',
  so users would get the older version. It needs a new approval, but nothing there warns.",
  "proof": "The loop 'for name in \"${version%.*}\" latest' runs for every version without '-', with no
  comparison. Line 90 lets the same image pass on purpose. test/image.test.ts:78 confirms ':latest' in the
  templates. Derived from the code, not run.",
  "fix": "Move '0.3' and 'latest' only if the version is the highest among the v* tags without '-' (git
  ls-remote --tags and sort --version-sort), otherwise leave them and say so."
 },
 {
  "title": "The two variables that the first publication needs are explained nowhere in this copy",
  "severity": "low",
  "place": ".github/workflows/release.yml:91-99, daily.yml:23-24, checks.yml:2",
  "what": "The code provides FIRST_IMAGE=yes for the very first release, and the daily scan of the published
  image runs only with IMAGE_IS_PUBLIC=yes. FIRST_IMAGE is not explained outside the expression that reads it,
  and the error does not name it. If IMAGE_IS_PUBLIC is forgotten, the scan is silently skipped. checks.yml
  points to docs/ci.md, which is not in the copy.",
  "proof": "A search for both names over the whole copy without node_modules finds them only in .github. 'ls
  docs' fails. dev/check-docs.ts does not notice, because the reference stands in a comment of a YAML file. If
  docs/ci.md exists in the real repository and explains both, this finding is void.",
  "fix": "Add docs/ci.md with the steps for the first release (environment, FIRST_IMAGE on and off again,
  visibility, IMAGE_IS_PUBLIC), and name the variable in the error message of the step."
 }
]
```
