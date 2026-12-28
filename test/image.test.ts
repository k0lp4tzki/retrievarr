/** The image cannot demand its protections itself. So every way to start it is compared with one list. */
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTemplate, setupCommand } from '../dev/templates.ts';
import { GROUP, NAMES, PLACES, PORT, USERS } from '../src/container.ts';
import { KNOWN } from '../src/shared/config.ts';
import { VERSION } from '../src/shared/protocol.ts';

const read = (path: string) => readFileSync(join(import.meta.dir, '..', path), 'utf8').replaceAll('\r\n', '\n');
const dockerfile = read('Dockerfile');
interface Job {
  if?: string;
  needs?: string[];
  environment?: string;
  permissions?: Record<string, string>;
  steps?: { run?: string; uses?: string }[];
}
const jobsOf = (name: string) => (Bun.YAML.parse(read(`.github/workflows/${name}.yml`)) as { jobs: Record<string, Job> }).jobs;
// biome-ignore lint/suspicious/noExplicitAny: only read here
const compose = Bun.YAML.parse(read('compose.yaml')) as any;
const ROLES = ['web', 'worker'] as const;
const TMP = '/tmp:rw,noexec,nosuid,nodev,size=16m';
const IMAGE = 'ghcr.io/k0lp4tzki/retrievarr';

describe('the image', () => {
  test('is built from fixed parts and in no other way', () => {
    // Only the version and the two digests may change, and Dependabot does that. A comment can load a foreign program for
    // the build, too, so not every comment is left out.
    const lines = dockerfile.replaceAll(/^#(?! *(syntax|escape|check) *=).*\n/gim, '');
    expect(lines.replaceAll(/\d+\.\d+\.\d+-distroless/g, 'VERSION-distroless').replaceAll(/[0-9a-f]{64}/g, 'DIGEST')).toBe(String.raw`FROM oven/bun:VERSION-distroless@sha256:DIGEST AS bun
FROM gcr.io/distroless/base-nossl-debian13@sha256:DIGEST

COPY --chown=0:0 --chmod=755 --from=bun /usr/local/bin/bun /usr/local/bin/bun

LABEL org.opencontainers.image.title="Retrievarr" \
      org.opencontainers.image.description="Has Radarr and Sonarr search again for what they no longer look for." \
      org.opencontainers.image.source="https://github.com/k0lp4tzki/retrievarr" \
      org.opencontainers.image.licenses="AGPL-3.0-only"

ENV BUN_RUNTIME_TRANSPILER_CACHE_PATH=0 \
    DO_NOT_TRACK=1

WORKDIR /app
COPY --chown=0:0 --chmod=755 docker/bunfig.toml package.json LICENSE ./
COPY --chown=0:0 --chmod=755 src ./src

RUN ["bun", "--no-install", "-e", "const fs = require('node:fs'); for (const [path, mode] of [['/secret', 0o700], ['/run/retrievarr', 0o710]]) { fs.mkdirSync(path, { recursive: true }); fs.chownSync(path, 47382, 47380); fs.chmodSync(path, mode); }"]

USER 47381:47380
EXPOSE 7387

HEALTHCHECK --interval=60s --timeout=10s --start-period=30s --retries=3 \
  CMD ["bun", "--no-env-file", "--no-install", "src/container.ts", "health"]

ENTRYPOINT ["bun", "--no-env-file", "--no-install", "src/container.ts"]
`);
  });

  test('and all checks use the same Bun, whose version stands in one place only', () => {
    // biome-ignore lint/suspicious/noExplicitAny: only read here
    const action = Bun.YAML.parse(read('.github/actions/bun/action.yml')) as any;
    const [get, ...others] = action.runs.steps;
    // Word for word: whatever is left out, put in between or added can let a foreign Bun in.
    expect(get.run.replaceAll(/^ *#.*\n/gm, '')).toBe(`pattern='^FROM oven/bun:([0-9]+\\.[0-9]+\\.[0-9]+)-distroless@sha256:[0-9a-f]{64} AS bun$'
from=$(tr -d '\\r' < Dockerfile | grep '^FROM oven/bun' || true)
[[ "$from" =~ $pattern ]] || { echo "::error::The Dockerfile does not name one fixed Bun"; exit 1; }
version=\${BASH_REMATCH[1]}
case "$RUNNER_OS" in
  Linux) name=bun-linux-x64-baseline program=bun ;;
  Windows) name=bun-windows-x64 program=bun.exe ;;
  *) echo "::error::No Bun for $RUNNER_OS" && exit 1 ;;
esac
folder="$RUNNER_TEMP/bun"
mkdir "$folder"
gpg --batch --dearmor < .github/actions/bun/oven.asc > "$folder/oven.gpg"
cd "$folder"
for file in SHASUMS256.txt.asc "$name.zip"; do
  curl --fail --location --silent --show-error --retry 3 --remote-name \\
    "https://github.com/oven-sh/bun/releases/download/bun-v$version/$file"
done
gpgv --keyring ./oven.gpg --output signed.txt SHASUMS256.txt.asc
grep "  $name\\.zip$" signed.txt | sha256sum --check --strict
if [ "$RUNNER_OS" = Windows ]; then "$SYSTEMROOT/System32/tar.exe" -xf "$name.zip"; else unzip -q "$name.zip"; fi
mv "$name/$program" .
if [ "$COMPARE" = true ]; then
  image=\${from#FROM }
  docker create --name official-bun "\${image% AS bun}"
  docker cp --follow-link official-bun:/usr/local/bin/bun from-image
  docker rm official-bun
  cmp "$program" from-image
fi
found=$("$folder/bun" --revision)
[ "\${found%+*}" = "$version" ] || { echo "::error::This is Bun $found, not $version"; exit 1; }
echo "$folder" >> "$GITHUB_PATH"
`);
    // This shell stops at the first line that fails.
    expect([get.shell, get.env]).toEqual(['bash', { COMPARE: '${{ inputs.compare-with-image }}' }]);
    expect(others).toEqual([{ name: 'Get the development packages', shell: 'bash', run: 'bun install --frozen-lockfile' }]);
    // Otherwise every new version that Dependabot suggests for the Dockerfile fails, whether it works or not.
    for (const digest of dockerfile.match(/[0-9a-f]{64}/g) ?? ['none']) expect(read('dev/prove-tests.ts')).not.toContain(digest);
  });

  test('is only built after its Bun was compared with the signed one', () => {
    const { image, ...others } = jobsOf('checks');
    const [, bun, build] = image?.steps ?? [];
    expect(bun as unknown).toEqual({ uses: './.github/actions/bun', with: { 'compare-with-image': true } });
    expect(build?.run).toStartWith('docker build ');
    // And no job gets a Bun, or anything else, from somewhere else.
    const used = [image, ...Object.values(others)].flatMap((job) => job?.steps ?? []).flatMap(({ uses }) => uses?.split('@')[0] ?? []);
    expect([...new Set(used)].sort()).toEqual([
      './.github/actions/bun',
      './.github/actions/grype',
      'actions/checkout',
      'actions/download-artifact',
      'actions/upload-artifact',
      'github/codeql-action/analyze',
      'github/codeql-action/init',
      'zizmorcore/zizmor-action',
    ]);
  });

  test('knows the makers of Bun by their key', () => {
    const text = read('.github/actions/bun/oven.asc');
    const key = Buffer.from(text.split('\n').filter((line) => /^[\w+/]+={0,2}$/.test(line)).join(''), 'base64');
    // The first packet is the key itself. Its fingerprint is calculated from it, see RFC 4880, 12.2.
    expect(key[0]).toBe(0x98);
    const packet = key.subarray(2, 2 + (key[1] ?? 0));
    const fingerprint = createHash('sha1').update(Buffer.from([0x99, 0, packet.length])).update(packet).digest('hex').toUpperCase();
    expect(fingerprint).toBe('F3DCC08A8572C0749B3E18888EAB4D40A7B22B59');
    expect(read('.github/actions/bun/action.yml')).toContain(fingerprint);
    // And nothing else is in the file. A second key would count as well, and nobody sees it in these letters.
    expect(createHash('sha256').update(text).digest('hex')).toBe('cf0ec54ad2f5b74f3b03d98b426d473bf45d6458bcacc60df6e5caaff8ffcaea');
  });

  test('contains only the program, belongs to root and never runs as root', () => {
    expect(read('.dockerignore').split('\n').filter((line) => line && !line.startsWith('#'))).toEqual(['*', '!docker/bunfig.toml', '!package.json', '!LICENSE', '!src']);
    for (const line of dockerfile.match(/^COPY .*$/gm) ?? ['none']) expect(line).toStartWith('COPY --chown=0:0 --chmod=755 ');
    expect(dockerfile.match(/^USER .*$/gm)).toEqual([`USER ${USERS.web}:${GROUP}`]);
    // Whatever needs root has to come before.
    expect(dockerfile.indexOf('\nRUN ')).toBeLessThan(dockerfile.indexOf('\nUSER '));
    expect(dockerfile).not.toMatch(/^(ADD|VOLUME) /m);
    expect(dockerfile).toContain(`EXPOSE ${PORT}\n`);
  });

  test('prepares the two volumes for the worker', () => {
    expect(dockerfile).toContain(`[['${PLACES.secret}', 0o700], ['${PLACES.run}', 0o710]]`);
    expect(dockerfile).toContain(`fs.chownSync(path, ${USERS.worker}, ${GROUP})`);
  });

  test('loads no packages and no file with settings', () => {
    for (const start of ['ENTRYPOINT ', '  CMD ']) expect(dockerfile).toContain(`${start}["bun", "--no-env-file", "--no-install", "src/container.ts"`);
    expect(Bun.TOML.parse(read('docker/bunfig.toml'))).toEqual({ env: false, telemetry: false, install: { auto: 'disable' } });
  });

  test('has the version of the program everywhere', () => {
    expect(JSON.parse(read('package.json')).version).toBe(VERSION);
    for (const role of ROLES) expect(compose.services[role].image).toBe(`${IMAGE}:${VERSION}`);
    // Whoever copies a command from there must not get an old one.
    const pages = readdirSync(join(import.meta.dir, '..')).filter((name) => name.endsWith('.md'));
    const named = pages.flatMap((page) => [...read(page).matchAll(/retrievarr:(\d[\w.]*)/g)].map((found) => found[1]));
    expect(new Set(named)).toEqual(new Set([VERSION]));
  });
});

describe('the protections of a container', () => {
  test('are all in compose.yaml', () => {
    expect(Object.keys(compose.services)).toEqual([...ROLES]);
    const same = (role: (typeof ROLES)[number]) => ({
      container_name: NAMES[role],
      image: `${IMAGE}:${VERSION}`,
      command: [role],
      user: `${USERS[role]}:${GROUP}`,
      read_only: true,
      cap_drop: ['ALL'],
      security_opt: ['no-new-privileges:true'],
      pids_limit: 256,
      tmpfs: [TMP],
      restart: 'unless-stopped',
    });
    // Compared as a whole, so that nothing can be added without this list noticing it.
    expect(compose.services).toEqual({
      web: { ...same('web'), ports: ['7387:7387'], volumes: ['./data/web:/data', 'run:/run/retrievarr:ro'] },
      worker: { ...same('worker'), volumes: ['./data/worker:/data', 'secret:/secret', 'run:/run/retrievarr'] },
    });
    expect(compose.volumes).toEqual({ secret: { name: 'retrievarr-secret' }, run: { name: 'retrievarr-run' } });
  });

  test('are all in the templates for Unraid', () => {
    for (const role of ROLES) {
      const template = readTemplate(role);
      expect(template).toMatchObject({ name: NAMES[role], repository: `${IMAGE}:latest`, network: 'bridge', privileged: 'false', postArgs: role });
      expect(template.extraParams).toBe(`--user=${USERS[role]}:${GROUP} --read-only --cap-drop=ALL --security-opt=no-new-privileges:true --pids-limit 256 --tmpfs=${TMP}`);
      const places = template.configs.filter(({ type }) => type !== 'Variable').map(({ type, target, mode, value }) => [type, target, mode, value]);
      expect(places).toEqual(
        role === 'web'
          ? [['Port', '7387', 'tcp', '7387'], ['Path', '/data', 'rw', '/mnt/user/appdata/retrievarr/web'], ['Path', '/run/retrievarr', 'ro', 'retrievarr-run']]
          : [['Path', '/data', 'rw', '/mnt/user/appdata/retrievarr/worker'], ['Path', '/secret', 'rw', 'retrievarr-secret'], ['Path', '/run/retrievarr', 'rw', 'retrievarr-run']],
      );
      for (const { value, default: usual } of template.configs) expect(value).toBe(usual);
      const names = template.configs.filter(({ type }) => type === 'Variable').map(({ target }) => target);
      expect(names).toEqual(role === 'web' ? ['RETRIEVARR_PUBLIC_URL', 'RETRIEVARR_TRUSTED_PROXIES'] : []);
      for (const name of names) expect(KNOWN as readonly string[]).toContain(name);
    }
  });

  test('come with one command for the folders, and with the hint which container searches', () => {
    const [web, worker] = ROLES.map((role) => readTemplate(role).overview) as [string, string];
    const command = setupCommand(web);
    expect(setupCommand(worker)).toBe(command);
    for (const role of ROLES) expect(command).toContain(`chown ${USERS[role]}:${GROUP} /mnt/user/appdata/retrievarr/${role}`);
    expect(command).toContain('chmod 700 /mnt/user/appdata/retrievarr/web /mnt/user/appdata/retrievarr/worker');
    expect(web).toContain('does NOT stop the searches');
    expect(worker).toContain('To stop all searches at once, stop this container');
  });
});

test('no check can fail without blocking the merge', () => {
  const { passed, ...others } = jobsOf('checks');
  expect([...(passed?.needs ?? [])].sort()).toEqual(Object.keys(others).sort());
  // Without this, the job would be skipped after a failure, and GitHub would let the merge through.
  expect(passed?.if).toBe('always()');
  expect(passed?.steps?.[0]?.run).toContain(`jq --exit-status 'length == ${Object.keys(others).length} and all(.[]; .result == "success")' <<< "$RESULTS" > /dev/null`);
  expect(read('.github/workflows/checks.yml')).not.toContain('continue-on-error');
});

test('only one job may publish an image, and it waits for the checks and for a person', () => {
  for (const workflow of ['checks', 'daily', 'release']) {
    const publishing = Object.entries(jobsOf(workflow)).filter(([, { permissions }]) => permissions?.packages === 'write');
    expect(publishing.map(([name]) => name)).toEqual(workflow === 'release' ? ['image'] : []);
  }
  const { image, draft, ready } = jobsOf('release');
  expect([image?.environment, image?.needs, draft?.needs as unknown]).toEqual(['release', ['checks', 'ready'], 'image']);
  expect(ready?.steps?.at(-1)?.run).toContain('any(.protection_rules[]; .type == "required_reviewers" and (.reviewers | length > 0))');
  // Whatever runs in there could publish anything.
  expect(image?.steps?.flatMap(({ uses }) => uses?.split('@')[0] ?? [])).toEqual(['actions/download-artifact', 'actions/attest']);
});
