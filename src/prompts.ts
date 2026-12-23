import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as prompts from '@clack/prompts';

import type { ParsedCli } from './cli.ts';
import { TEMPLATE_DESCRIPTIONS, TEMPLATE_KINDS, type FeatureOptions } from './config.ts';
import type { UserConfig } from './user-config.ts';
import {
  detectPackageManager,
  formatTargetDir,
  getVersion,
  isDirEmpty,
  isInside,
  PACKAGE_MANAGERS,
  run,
  toValidPackageName,
  type PackageManager,
} from './utils.ts';
import { isTemplate, isValidPackageName, VALID_TEMPLATES } from './validations.ts';

export interface Answers {
  targetDir: string;
  root: string;
  packageName: string;
  template: string;
  overwrite: boolean;
  features: FeatureOptions;
  packageManager: PackageManager;
  packageManagerVersion?: string | undefined;
  author: string;
}

const DEFAULT_TARGET_DIR = 'tsx-app';

/** An error of the user, which needs only a message. */
export class UsageError extends Error {}

function cancel(message = 'Operation cancelled.'): never {
  prompts.cancel(message);
  process.exit(0);
}

async function ask<T>(answer: Promise<T>): Promise<Exclude<T, symbol>> {
  const value = await answer;
  if (prompts.isCancel(value)) cancel();
  return value as Exclude<T, symbol>;
}

/** Refuses to empty a directory that holds more than an old version of the project. */
function assertCanOverwrite(root: string, template: string): void {
  const cwd = process.cwd();
  if (isInside(cwd, root) && !isInside(root, cwd))
    throw new UsageError(`Refusing to remove the files of "${root}", which contains the current directory.`);
  if (isInside(os.homedir(), root)) throw new UsageError(`Refusing to remove the files of "${root}", which contains your home directory.`);
  if (!isTemplate(template) && isInside(path.resolve(template), root)) {
    throw new UsageError(`Refusing to remove the files of "${root}", which contains the template "${template}".`);
  }
}

export async function collectAnswers(cli: ParsedCli, config: UserConfig = {}): Promise<Answers> {
  const { args, options } = cli;
  const canPrompt = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !options.yes;
  if (options.interactive && !canPrompt) {
    prompts.log.warn(`Using the defaults, because ${options.yes ? '--yes turns the questions off' : 'only a terminal can show the questions'}.`);
  }
  // Without a directory, the user probably does not know the options
  const interactive = canPrompt && (options.interactive ?? args[0] === undefined);

  let targetDir = formatTargetDir(args[0] ?? '');
  if (!targetDir && canPrompt) {
    targetDir = formatTargetDir(
      await ask(prompts.text({ message: 'Project directory:', defaultValue: DEFAULT_TARGET_DIR, placeholder: DEFAULT_TARGET_DIR })),
    );
  }
  if (!targetDir) throw new UsageError('Missing project directory. Usage: create-tsx-app <directory>');

  const root = path.resolve(targetDir);
  if (root === path.parse(root).root) throw new UsageError('Refusing to create a project in the root of the disk.');
  if (fs.existsSync(root) && !fs.statSync(root).isDirectory()) throw new UsageError(`"${targetDir}" is a file. Choose another directory.`);

  let overwrite = false;
  if (!isDirEmpty(root)) {
    overwrite = options.overwrite ?? config.overwrite ?? false;
    if (!overwrite) {
      if (!canPrompt) throw new UsageError(`"${targetDir}" is not empty. Choose another directory, or add --overwrite to remove its files.`);

      const answer = await ask(
        prompts.select({
          message: `"${targetDir}" is not empty. What do you want to do?`,
          options: [
            { value: 'cancel', label: 'Cancel' },
            { value: 'keep', label: 'Keep the files', hint: 'and replace the ones with the same name' },
            { value: 'overwrite', label: 'Remove the files', hint: 'except .git' },
          ],
          initialValue: 'cancel',
        }),
      );
      if (answer === 'cancel') cancel('Nothing changed.');
      overwrite = answer === 'overwrite';
    }
  }

  const requestedScope = options.scope ?? config.scope;
  if (requestedScope !== undefined && !/^@?[a-z\d][a-z\d\-._~]*$/.test(requestedScope)) {
    throw new UsageError(`Invalid scope "${requestedScope}". Use lowercase letters, digits, dashes, dots or underscores.`);
  }
  const scope = requestedScope ? `@${requestedScope.replace(/^@/, '')}/` : '';
  const packageName = `${scope}${toValidPackageName(path.basename(root))}`;
  if (!isValidPackageName(packageName)) throw new UsageError(`"${packageName}" is too long for the name of a package.`);

  let template = options.template ?? config.template ?? 'basic';
  if (interactive && !options.template) {
    template = await ask(
      prompts.select({
        message: 'Template:',
        options: [
          ...(isTemplate(template) ? [] : [{ value: template, label: template }]),
          ...VALID_TEMPLATES.map((value) => ({ value: value as string, label: value as string, hint: TEMPLATE_DESCRIPTIONS[value] })),
        ],
        initialValue: template,
      }),
    );
  }
  if (overwrite) assertCanOverwrite(root, template);

  const requestedManager = options.packageManager ?? config.packageManager;
  if (requestedManager !== undefined && !(PACKAGE_MANAGERS as readonly string[]).includes(requestedManager)) {
    throw new UsageError(`Invalid package manager "${requestedManager}". Available: ${PACKAGE_MANAGERS.join(', ')}.`);
  }
  let packageManager = (requestedManager as PackageManager | undefined) ?? detectPackageManager();
  if (interactive && !options.packageManager) {
    const installed = PACKAGE_MANAGERS.filter((manager) => getVersion(manager) !== undefined);
    if (installed.length > 1) {
      packageManager = await ask(
        prompts.select({
          message: 'Package manager:',
          options: installed.map((value) => ({ value, label: value })),
          initialValue: packageManager,
        }),
      );
    }
  }
  const packageManagerVersion = getVersion(packageManager);
  if (packageManagerVersion === undefined) throw new UsageError(`${packageManager} is not installed. Install it, or choose another package manager.`);

  const kind = isTemplate(template) ? TEMPLATE_KINDS[template] : 'server';
  if (kind === 'library' && (options.docker || options.env)) {
    prompts.log.warn('The template "library" has no .env file and no Dockerfile, because nothing runs it.');
  }
  const hasGit = getVersion('git') !== undefined;
  if (!hasGit && (options.git ?? config.git ?? true)) prompts.log.warn('Git is not installed, so the project will not have a repository.');

  const defaults: FeatureOptions = {
    test: true,
    lint: true,
    format: true,
    env: kind !== 'library',
    git: true,
    gitCommit: true,
    ci: false,
    docker: false,
    license: false,
    install: true,
  };
  const available: Partial<FeatureOptions> = { git: hasGit, env: kind !== 'library', docker: kind !== 'library' };
  const messages: Partial<Record<keyof FeatureOptions, string>> = {
    test: 'Vitest, to test the project',
    lint: 'Oxlint, to find errors',
    format: 'Oxfmt, to format the files',
    env: 'A .env file',
    git: 'A Git repository',
    ci: 'A GitHub Actions workflow',
    docker: 'A Dockerfile',
    license: 'An MIT license',
    install: 'Install the dependencies',
  };

  const names = Object.keys(defaults) as (keyof FeatureOptions)[];
  const features = { ...defaults };
  for (const name of names) features[name] = (available[name] ?? true) && (options[name] ?? config[name] ?? defaults[name]);
  if (interactive) {
    const choices = names.filter((name) => messages[name] && (available[name] ?? true));
    const chosen = await ask(
      prompts.multiselect({
        message: 'What do you want to include? (space to choose, enter to confirm)',
        options: choices.map((value) => ({ value, label: messages[value] ?? value })),
        initialValues: choices.filter((name) => features[name]),
        required: false,
      }),
    );
    for (const name of choices) features[name] = chosen.includes(name);
  }

  const author = options.author ?? config.author ?? ((features.license && hasGit && getGitName()) || 'Your Name');
  return { targetDir, root, packageName, template, overwrite, features, packageManager, packageManagerVersion, author };
}

function getGitName(): string | undefined {
  try {
    return run('git', ['config', 'user.name']);
  } catch {
    return undefined;
  }
}
