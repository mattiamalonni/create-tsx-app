import * as prompts from '@clack/prompts';

import type { Answers } from './prompts.ts';
import { run, runAsync, type PackageManager } from './utils.ts';

const INSTALL_ARGS: Record<PackageManager, string[]> = {
  npm: ['install', '--no-audit', '--no-fund'],
  // In a CI, pnpm and yarn refuse to create the lockfile
  pnpm: ['install', '--no-frozen-lockfile'],
  yarn: ['install'],
  bun: ['install'],
};

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'Unknown error';
  // Some package managers write their errors to the standard output
  const { stderr, stdout } = error as Error & { stderr?: unknown; stdout?: unknown };
  return String(stderr || '').trim() || String(stdout || '').trim() || error.message;
}

export async function installDependencies({ root, packageManager }: Answers): Promise<boolean> {
  const spinner = prompts.spinner();
  spinner.start(`Installing dependencies with ${packageManager}...`);

  try {
    await runAsync(packageManager, INSTALL_ARGS[packageManager], root);
    spinner.stop('Dependencies installed.');
    return true;
  } catch (error) {
    spinner.stop('Could not install dependencies.');
    prompts.log.error(describeError(error));
    prompts.log.info(`Run \`${packageManager} install\` in the project directory to retry.`);
    return false;
  }
}

function succeeds(args: string[], cwd: string): boolean {
  try {
    run('git', args, cwd);
    return true;
  } catch {
    return false;
  }
}

/** Creates a repository with the first commit, unless the project is already in one. */
export function initGit(root: string, commit = true): boolean {
  if (succeeds(['rev-parse', '--is-inside-work-tree'], root)) {
    prompts.log.info('The project is already in a Git repository, so its files are not committed.');
    return false;
  }

  try {
    // Older versions of Git do not have the option
    if (!succeeds(['init', '--quiet', '--initial-branch=main'], root)) run('git', ['init', '--quiet'], root);
    if (!commit) return true;

    run('git', ['add', '.'], root);
    // Git refuses to commit if the user has not set a name yet
    const hasIdentity = succeeds(['config', 'user.name'], root) && succeeds(['config', 'user.email'], root);
    const identity = hasIdentity ? [] : ['-c', 'user.name=create-tsx-app', '-c', 'user.email=create-tsx-app@localhost'];
    run('git', [...identity, 'commit', '--quiet', '--message', 'Initial commit'], root);
    return true;
  } catch (error) {
    prompts.log.warn(`Could not create the initial commit: ${describeError(error)}`);
    prompts.log.info('Run `git add . && git commit` in the project directory.');
    return false;
  }
}
