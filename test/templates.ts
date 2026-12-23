// Creates the templates as a user does, with the real package managers, and tries everything they promise.
//
//   npm run test:templates                         every template with npm
//   npm run test:templates -- hono library         only some templates
//   PM=pnpm DOCKER=docker npm run test:templates   another package manager, and the Dockerfile
import assert from 'node:assert/strict';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { TEMPLATE_KINDS } from '../src/config.ts';
import { isTemplate, VALID_TEMPLATES, type Template } from '../src/validations.ts';

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'index.js');
const manager = process.env.PM || 'npm';
const docker = process.env.DOCKER;
const shell = process.platform === 'win32';
const names = process.argv.slice(2);
const templates = names.length > 0 ? names.filter(isTemplate) : VALID_TEMPLATES;
assert.ok(templates.length > 0 && templates.length === (names.length || VALID_TEMPLATES.length), `Unknown template in "${names.join(' ')}"`);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'create-tsx-app-templates-'));

async function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)(command, args, {
      cwd,
      env: { ...process.env, ...env },
      shell: shell && command === manager,
      maxBuffer: 64 * 1024 * 1024,
    });
    return stdout;
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: string; stderr?: string };
    throw new Error(`"${command} ${args.join(' ')}" failed in ${cwd}\n${stdout}\n${stderr}`, { cause: error });
  }
}

/** Waits for the server, and uses it as a client does. */
async function useServer(url: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(`${url}/health`).catch(() => undefined);
    if (response?.ok) break;
    assert.ok(attempt < 100, `${url} does not answer`);
    await sleep(200);
  }
  const post = (body: string) => fetch(`${url}/api/users`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal((await post('{"name":"Grace","email":"grace@example.com"}')).status, 201);
  assert.equal((await post('{"name":"Grace"}')).status, 400);
  assert.equal((await post('{')).status, 400);
  assert.equal(((await (await fetch(`${url}/api/users`)).json()) as unknown[]).length, 2);
  assert.equal((await fetch(`${url}/unknown`)).status, 404);
}

async function stop(child: ChildProcess): Promise<void> {
  const exit = once(child, 'exit');
  child.kill('SIGTERM');
  const timeout = AbortSignal.timeout(10_000);
  const [code] = (await Promise.race([exit, once(timeout, 'abort').then(() => assert.fail('The server does not stop'))])) as [number | null];
  if (!shell) assert.equal(code, 0);
}

async function tryDocker(project: string, template: Template, port: number): Promise<void> {
  if (!docker) return;
  const image = `create-tsx-app-${template}-${manager}`;
  await run(docker, ['build', '--tag', image, '.'], project);
  if (TEMPLATE_KINDS[template] === 'script') {
    assert.match(await run(docker, ['run', '--rm', image], project), /Hello/);
    return;
  }
  const id = (await run(docker, ['run', '--detach', '--publish', `${port}:3000`, image], project)).trim();
  try {
    await useServer(`http://localhost:${port}`);
  } finally {
    await run(docker, ['rm', '--force', id], project);
  }
}

async function tryTemplate(template: Template, port: number): Promise<void> {
  const kind = TEMPLATE_KINDS[template];
  const project = path.join(root, template);
  // Yarn 1 breaks its cache when more than one installation uses it
  const env = manager === 'yarn' ? { YARN_CACHE_FOLDER: path.join(root, 'cache', template) } : {};
  const create = async (name: string, ...args: string[]): Promise<void> => {
    const output = await run(process.execPath, [cli, name, '--template', template, '--package-manager', manager, '--yes', ...args], root, env);
    assert.match(output, /Dependencies installed/);
  };
  const script = (name: string, cwd = project) => run(manager, ['run', name], cwd);

  await create(template, '--ci', '--license', ...(kind === 'library' ? [] : ['--docker']));
  await script('check');
  await script('build');
  if (kind === 'library') await script('check:package');
  // The first commit has everything, and nothing else
  assert.equal(await run('git', ['status', '--porcelain'], project), '');

  if (kind === 'script') assert.match(await script('start'), /Hello/);
  if (kind === 'server') {
    const child = spawn(process.execPath, ['dist/index.js'], { cwd: project, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
    await useServer(`http://localhost:${port}`);
    await stop(child);
  }
  if (kind !== 'library') await tryDocker(project, template, port + 100);

  const minimal = path.join(root, `${template}-minimal`);
  await create(`${template}-minimal`, '--no-test', '--no-lint', '--no-format', '--no-env', '--no-git');
  await script('check', minimal);
  await script('build', minimal);
  console.log(`✔ ${template} with ${manager}${docker ? ' and Docker' : ''}`);
}

try {
  const results = await Promise.allSettled(templates.map((template, index) => tryTemplate(template, 4100 + index)));
  for (const result of results) {
    if (result.status === 'rejected') {
      console.error(result.reason);
      process.exitCode = 1;
    }
  }
} finally {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
