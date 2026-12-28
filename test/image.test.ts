/** The image cannot demand its protections itself. So every way to start it is compared with one list. */
import { describe, expect, test } from 'bun:test';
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
  test('is built on a fixed Bun, the one that all tests use', () => {
    const [, version] = /^FROM oven\/bun:(\d+\.\d+\.\d+)-distroless@sha256:[0-9a-f]{64} AS bun$/m.exec(dockerfile) ?? [];
    // The libraries of the system come from the base itself, because the image of Bun lags behind with corrections.
    const [first, base, ...more] = dockerfile.match(/^FROM .*$/gm) ?? [];
    expect(first).toEndWith(' AS bun');
    expect(base).toMatch(/^FROM gcr\.io\/distroless\/base-nossl-debian13@sha256:[0-9a-f]{64}$/);
    expect(more).toEqual([]);
    expect(dockerfile.match(/--from=.*$/gm)).toEqual(['--from=bun /usr/local/bin/bun /usr/local/bin/bun']);
    expect(version).toBe(/VERSION: (\S+)/.exec(read('.github/actions/bun/action.yml'))?.[1] ?? 'none');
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
