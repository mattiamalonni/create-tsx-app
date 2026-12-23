import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { getDependencies } from '../src/config.ts';
import { detectPackageManager, emptyDir, formatTargetDir, isDirEmpty, isInside, toValidPackageName, writeFile } from '../src/utils.ts';
import { createPlan } from '../src/scaffold.ts';
import { compareVersions, isTemplate, isValidPackageName, satisfiesCaret } from '../src/validations.ts';

test('formatTargetDir removes trailing slashes and surrounding whitespace', () => {
  assert.equal(formatTargetDir('  my-app///  '), 'my-app');
  assert.equal(formatTargetDir('.'), '.');
  assert.equal(formatTargetDir('/'), '/');
});

test('toValidPackageName produces npm-compatible names', () => {
  assert.equal(toValidPackageName('My Cool App'), 'my-cool-app');
  assert.equal(toValidPackageName('..weird__name'), 'weird-name');
  assert.equal(toValidPackageName('Perché no'), 'perche-no');
  assert.equal(toValidPackageName('---'), 'tsx-app');
  assert.equal(toValidPackageName('日本'), 'tsx-app');
  assert.equal(toValidPackageName(undefined, '/tmp/Example API'), 'example-api');
  assert.ok(isValidPackageName(toValidPackageName('Hello World!')));
});

test('package name and template validation reject invalid values', () => {
  assert.ok(isValidPackageName('@scope/my-app'));
  assert.ok(!isValidPackageName('My App'));
  assert.ok(!isValidPackageName(''));
  assert.ok(isTemplate('express'));
  assert.ok(!isTemplate('nestjs'));
});

test('compareVersions understands multi-digit parts', () => {
  assert.ok(compareVersions('20.19.0', '18.20.7') > 0);
  assert.ok(compareVersions('22.9.0', '22.10.0') < 0);
  assert.equal(compareVersions('v22.18.0', '22.18.0'), 0);
});

test('dependency manifest follows the selected template and features', () => {
  const base = {
    test: false,
    lint: false,
    format: false,
    git: false,
    gitCommit: true,
    ci: false,
    docker: false,
    env: false,
    install: false,
    license: false,
  };

  assert.deepEqual(getDependencies('basic', base).dependencies, {});
  assert.ok('express' in getDependencies('express', base).dependencies);
  assert.ok('fastify' in getDependencies('fastify', base).dependencies);
  assert.ok('hono' in getDependencies('hono', base).dependencies);
  assert.ok('tsdown' in getDependencies('library', base).devDependencies);
  assert.ok(!('supertest' in getDependencies('express', base).devDependencies));
  assert.ok('supertest' in getDependencies('express', { ...base, test: true }).devDependencies);
  assert.ok('oxlint' in getDependencies('basic', { ...base, lint: true }).devDependencies);
  assert.ok('oxfmt' in getDependencies('basic', { ...base, format: true }).devDependencies);
  assert.ok(!('oxlint' in getDependencies('basic', { ...base, format: true }).devDependencies));
});

test('emptyDir preserves .git', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'create-tsx-app-utils-'));
  const target = path.join(root, 'target');
  fs.mkdirSync(path.join(target, '.git'), { recursive: true });
  fs.mkdirSync(path.join(target, 'keep'));
  writeFile(path.join(target, 'keep', 'old.txt'), 'old');
  writeFile(path.join(target, '.git', 'config'), 'repo');

  assert.equal(isDirEmpty(path.join(root, 'missing')), true);
  assert.equal(isDirEmpty(target), false);

  emptyDir(target);
  assert.equal(fs.existsSync(path.join(target, '.git', 'config')), true);
  assert.equal(fs.existsSync(path.join(target, 'keep')), false);

  fs.rmSync(root, { recursive: true, force: true });
});

test('satisfiesCaret follows the rules of npm', () => {
  for (const [version, range, expected] of [
    ['1.2.3', '^1.2.3', true],
    ['1.9.0', '^1.2.3', true],
    ['1.2.2', '^1.2.3', false],
    ['2.0.0', '^1.2.3', false],
    ['1.3.0-beta.1', '^1.2.3', false],
    ['0.84.5', '^0.84.0', true],
    ['0.85.0', '^0.84.0', false],
    ['0.0.4', '^0.0.3', false],
    ['1.0.0', '^0.9.2', false],
  ] as const) {
    assert.equal(satisfiesCaret(version, range), expected, `${version} ${range}`);
  }
});

test('detectPackageManager reads the program that runs the command', () => {
  assert.equal(detectPackageManager('pnpm/10.1.0 npm/? node/v22.18.0 darwin arm64'), 'pnpm');
  assert.equal(detectPackageManager('yarn/1.22.22 npm/? node/v22.18.0 darwin arm64'), 'yarn');
  assert.equal(detectPackageManager('bun/1.3.0 npm/? node/v22.18.0 darwin arm64'), 'bun');
  assert.equal(detectPackageManager('npm/10.9.4 node/v22.18.0 darwin arm64 workspaces/false'), 'npm');
  assert.equal(detectPackageManager(''), 'npm');
});

test('isInside compares paths and not only their text', () => {
  const root = path.resolve('/a/b');
  assert.ok(isInside(root, root));
  assert.ok(isInside(path.join(root, 'c'), root));
  assert.ok(isInside(path.join(root, '..c'), root));
  assert.ok(!isInside(path.resolve('/a/bc'), root));
  assert.ok(!isInside(path.resolve('/a'), root));
});

test('the scripts and the files follow the version of Yarn', () => {
  const plan = (packageManagerVersion: string) =>
    createPlan({
      targetDir: 'lib',
      root: path.resolve('lib'),
      packageName: 'lib',
      template: 'library',
      overwrite: false,
      features: {
        test: true,
        lint: true,
        format: true,
        git: true,
        gitCommit: true,
        ci: true,
        docker: false,
        env: false,
        install: false,
        license: false,
      },
      packageManager: 'yarn',
      packageManagerVersion,
      author: 'Ada',
    });
  const read = (version: string, name: string) => plan(version).find((file) => file.path === name)?.content;

  assert.match(read('1.22.22', 'package.json') ?? '', /publint --strict --pack npm/);
  assert.match(read('1.22.22', '.github/workflows/ci.yml') ?? '', /yarn install --frozen-lockfile/);
  assert.equal(read('1.22.22', '.yarnrc.yml'), undefined);
  assert.doesNotMatch(read('4.19.0', 'package.json') ?? '', /--pack/);
  assert.match(read('4.19.0', '.github/workflows/ci.yml') ?? '', /yarn install --immutable/);
  assert.match(read('4.19.0', '.yarnrc.yml') ?? '', /node-modules/);
});
