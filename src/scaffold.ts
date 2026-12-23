import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getDependencies, TEMPLATE_KINDS, VITE_VERSION } from './config.ts';
import {
  ciWorkflow,
  DOCKERIGNORE,
  dockerfile,
  isModernYarn,
  licenseFile,
  OXFMT_CONFIG,
  OXLINT_CONFIG,
  PNPM_WORKSPACE,
  readme,
  YARN_CONFIG,
  type Manager,
} from './generators.ts';
import type { Answers } from './prompts.ts';
import { emptyDir, writeFile } from './utils.ts';
import { isTemplate, MIN_NODE_VERSION, VALID_TEMPLATES } from './validations.ts';

/** npm renames or removes these files when it publishes a package. */
const RENAMED_FILES: Record<string, string> = { _gitignore: '.gitignore', _env: '.env.example' };
const IGNORED_FILES = new Set(['node_modules', '.git', '.DS_Store']);

export interface FilePlan {
  path: string;
  content?: string;
  source?: string;
}

/** Oxfmt sorts package.json by default; emit the canonical order up front. */
function ordered<T extends Record<string, unknown>>(value: T, preferred: string[] = []): T {
  const position = (key: string): number => (preferred.includes(key) ? preferred.indexOf(key) : preferred.length);
  const keys = Object.keys(value).toSorted((left, right) => position(left) - position(right) || (left < right ? -1 : 1));
  return Object.fromEntries(keys.map((key) => [key, value[key]])) as T;
}

function listFiles(dir: string, relative = ''): FilePlan[] {
  return fs
    .readdirSync(path.join(dir, relative))
    .toSorted()
    .filter((name) => !IGNORED_FILES.has(name))
    .flatMap((name) => {
      const file = path.join(relative, name);
      const source = path.join(dir, file);
      // `posix`, so the paths of a plan are the same on every system
      return fs.statSync(source).isDirectory() ? listFiles(dir, file) : [{ path: file.split(path.sep).join('/'), source }];
    });
}

export function templatesDirectory(): string {
  // It is next to both `src` and `dist`
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates');
}

export function resolveTemplate(template: string): { dir: string; custom: boolean } {
  if (isTemplate(template)) return { dir: path.join(templatesDirectory(), template), custom: false };

  const resolved = path.resolve(process.cwd(), template);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`Template "${template}" is neither a built-in template (${VALID_TEMPLATES.join(', ')}) nor an existing directory.`);
  }
  if (!fs.existsSync(path.join(resolved, 'package.json'))) {
    throw new Error(`Custom template "${template}" must contain a package.json.`);
  }
  if (!fs.existsSync(path.join(resolved, 'src', 'index.ts'))) {
    throw new Error(`Custom template "${template}" must contain src/index.ts (the generated scripts use it).`);
  }
  return { dir: resolved, custom: true };
}

function getScripts({ features, packageManager }: Answers, isLibrary: boolean, manager: Manager): Record<string, string> {
  const checks = ['type-check', ...(features.lint ? ['lint'] : []), ...(features.format ? ['format:check'] : []), ...(features.test ? ['test'] : [])];
  // publint cannot read what the `pack` command of Yarn 1 creates
  const isYarn1 = manager.name === 'yarn' && !isModernYarn(manager);
  const checkPackage = `publint --strict${isYarn1 ? ' --pack npm' : ''}`;
  const run = (scripts: string[]): string => scripts.map((script) => `${packageManager} run ${script}`).join(' && ');

  return {
    dev: isLibrary ? 'tsdown --watch' : 'tsx watch src/index.ts',
    build: isLibrary ? 'tsdown' : 'tsc -p tsconfig.build.json',
    ...(isLibrary ? {} : { start: 'node --enable-source-maps dist/index.js' }),
    check: run(checks),
    'type-check': 'tsc',
    ...(features.test ? { test: 'vitest run', 'test:watch': 'vitest' } : {}),
    ...(features.lint ? { lint: 'oxlint', 'lint:fix': 'oxlint --fix' } : {}),
    ...(features.format ? { format: 'oxfmt', 'format:check': 'oxfmt --check' } : {}),
    ...(isLibrary ? { 'check:package': checkPackage, prepublishOnly: run(['check', 'build', 'check:package']) } : {}),
  };
}

function createManifest(answers: Answers, templateDir: string, manager: Manager): Record<string, unknown> {
  const { packageName, template, features } = answers;
  const builtIn = isTemplate(template) ? template : undefined;
  const isLibrary = builtIn !== undefined && TEMPLATE_KINDS[builtIn] === 'library';

  let source: Record<string, unknown>;
  try {
    source = JSON.parse(fs.readFileSync(path.join(templateDir, 'package.json'), 'utf-8')) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`The package.json of the template is not valid: ${(error as Error).message}`, { cause: error });
  }
  const { dependencies, devDependencies } = getDependencies(builtIn ?? 'basic', features);
  // Vitest needs it, and Yarn is the only one that does not install it
  if (features.test && manager.name === 'yarn') devDependencies.vite = VITE_VERSION;
  // What a custom template has comes first, because its author chose it
  const own = (key: string): Record<string, string> => (source[key] ?? {}) as Record<string, string>;
  const allDependencies = { ...dependencies, ...own('dependencies') };
  const allDevDependencies = Object.fromEntries(
    Object.entries({ ...devDependencies, ...own('devDependencies') }).filter(([name]) => !(name in allDependencies)),
  );

  const { private: _private, name: _name, dependencies: _dependencies, devDependencies: _devDependencies, ...rest } = source;
  const manifest: Record<string, unknown> = {
    type: 'module',
    ...rest,
    name: packageName,
    version: source.version ?? '0.1.0',
    ...(isLibrary ? {} : { private: true }),
    ...(isLibrary && features.license ? { license: 'MIT', author: answers.author } : {}),
    scripts: { ...getScripts(answers, isLibrary, manager), ...own('scripts') },
    engines: source.engines ?? { node: `>=${MIN_NODE_VERSION}` },
  };
  if (Object.keys(allDependencies).length > 0) manifest.dependencies = ordered(allDependencies);
  if (Object.keys(allDevDependencies).length > 0) manifest.devDependencies = ordered(allDevDependencies);
  // Corepack and the CI use the same version. npm comes with Node.js
  if (manager.name !== 'npm' && manager.version) manifest.packageManager ??= `${manager.name}@${manager.version}`;

  return ordered(manifest, [
    'name',
    'version',
    'private',
    'description',
    'license',
    'author',
    'files',
    'type',
    'sideEffects',
    'types',
    'exports',
    'scripts',
    'dependencies',
    'devDependencies',
    'engines',
    'packageManager',
  ]);
}

/** Computes every file that would be written, without touching the filesystem. */
export function createPlan(answers: Answers): FilePlan[] {
  const { template, features, packageManager } = answers;
  const { dir: templateDir, custom } = resolveTemplate(template);
  const commonDir = path.join(templatesDirectory(), 'common');
  const kind = isTemplate(template) ? TEMPLATE_KINDS[template] : 'server';
  const isLibrary = kind === 'library';
  const manager: Manager = { name: packageManager, version: answers.packageManagerVersion };

  // The files of the template replace the ones with the same path
  const plan = new Map<string, FilePlan>();
  const add = (file: FilePlan): void => {
    if (!plan.has(file.path)) plan.set(file.path, file);
  };

  for (const file of listFiles(templateDir)) {
    if (file.path === 'package.json' || (!custom && file.path === 'README.md')) continue;
    if (!custom && !features.test && file.path.startsWith('test/')) continue;
    add({ ...file, path: RENAMED_FILES[file.path] ?? file.path });
  }

  const common = (name: string, target = RENAMED_FILES[name] ?? name): void => add({ path: target, source: path.join(commonDir, name) });
  common('_gitignore');
  common('tsconfig.json');
  if (!isLibrary) common('tsconfig.build.json');

  const index = plan.get('src/index.ts');
  if (index?.source && !isLibrary) {
    const content = fs.readFileSync(index.source, 'utf-8');
    const usesEnv = /^import '\.\/env\.[jt]s';$/m.test(content);
    if (usesEnv && features.env) common('env.ts', 'src/env.ts');
    if (usesEnv && !features.env && !custom) {
      plan.set(index.path, { path: index.path, content: content.replace(/^import '\.\/env\.ts';\r?\n\r?\n?/m, '') });
    }
    if (features.env && (usesEnv || !custom)) {
      common('_env');
      common('_env', '.env');
    }
  }

  if (features.lint) add({ path: 'oxlint.config.ts', content: OXLINT_CONFIG });
  if (features.format) add({ path: 'oxfmt.config.ts', content: OXFMT_CONFIG });
  if (features.ci) add({ path: '.github/workflows/ci.yml', content: ciWorkflow(manager, features, isLibrary) });
  if (features.docker) {
    add({ path: 'Dockerfile', content: dockerfile(manager, kind === 'server') });
    add({ path: '.dockerignore', content: DOCKERIGNORE });
  }
  if (features.license) add({ path: 'LICENSE', content: licenseFile(answers.author) });
  if (packageManager === 'pnpm') add({ path: 'pnpm-workspace.yaml', content: PNPM_WORKSPACE });
  if (isModernYarn(manager)) add({ path: '.yarnrc.yml', content: YARN_CONFIG });

  const manifest = createManifest(answers, templateDir, manager);
  add({ path: 'package.json', content: `${JSON.stringify(manifest, null, 2)}\n` });
  if (!custom) {
    const introduction = fs.readFileSync(path.join(templateDir, 'README.md'), 'utf-8');
    const scripts = manifest.scripts as Record<string, string>;
    add({ path: 'README.md', content: readme(answers.packageName, introduction, packageManager, scripts, isLibrary) });
  }

  return [...plan.values()].toSorted((left, right) => (left.path < right.path ? -1 : 1));
}

export function scaffold(answers: Answers, plan: FilePlan[] = createPlan(answers)): FilePlan[] {
  // Everything is read before anything is deleted
  const files = plan.map((file) => ({ path: file.path, content: file.source ? fs.readFileSync(file.source) : (file.content ?? '') }));

  if (answers.overwrite) emptyDir(answers.root);
  fs.mkdirSync(answers.root, { recursive: true });
  for (const file of files) writeFile(path.join(answers.root, file.path), file.content);
  return plan;
}
