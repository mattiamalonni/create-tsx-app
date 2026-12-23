#!/usr/bin/env node
import path from 'node:path';

import * as prompts from '@clack/prompts';

import { helpText, parseCli, versionText, type ParsedCli } from './cli.ts';
import { completionScript, isShell, SHELLS } from './completion.ts';
import { TEMPLATE_DESCRIPTIONS } from './config.ts';
import { initGit, installDependencies } from './install.ts';
import { collectAnswers, UsageError } from './prompts.ts';
import { createPlan, scaffold } from './scaffold.ts';
import { loadUserConfig } from './user-config.ts';
import { isDirEmpty } from './utils.ts';
import { validateNodeVersion, VALID_TEMPLATES } from './validations.ts';
import { refreshPlanVersions } from './versions.ts';

/** Answers to the options that only print something. */
function printInformation({ options }: ParsedCli): boolean {
  if (options.help) console.log(helpText());
  else if (options.version) console.log(versionText());
  else if (options.listTemplates) {
    const width = Math.max(...VALID_TEMPLATES.map((template) => template.length));
    for (const template of VALID_TEMPLATES) console.log(`${template.padEnd(width)}  ${TEMPLATE_DESCRIPTIONS[template]}`);
    console.log('\nUse --template <name>, or the path of a directory with your own template.');
  } else if (options.completion !== undefined) {
    if (!isShell(options.completion)) throw new UsageError(`Unsupported shell "${options.completion}". Available: ${SHELLS.join(', ')}.`);
    process.stdout.write(completionScript(options.completion));
  } else return false;
  return true;
}

async function main(cli: ParsedCli): Promise<void> {
  if (printInformation(cli)) return;

  const node = validateNodeVersion();
  if (!node.isValid) {
    throw new UsageError(`Node.js ${node.requiredVersion} or later is required, and this is ${node.currentVersion}. Update it at https://nodejs.org`);
  }

  prompts.intro('create-tsx-app');
  const config = await loadUserConfig(process.cwd());
  const answers = await collectAnswers(cli, config);
  const { root, targetDir, template, features, packageManager } = answers;
  const plan = createPlan(answers);

  if (cli.options.dryRun) {
    prompts.log.step(`${plan.length} files (${template} template):\n${plan.map((file) => `  ${file.path}`).join('\n')}`);
    if (answers.overwrite && !isDirEmpty(root)) prompts.log.warn(`The files that are now in ${targetDir} would be removed.`);
    prompts.outro('Nothing was written.');
    return;
  }

  if (features.install && !(cli.options.offline ?? config.offline)) {
    const spinner = prompts.spinner();
    spinner.start('Looking for the latest versions...');
    const { failed, newer } = await refreshPlanVersions(plan);
    spinner.stop('Dependencies are up to date.');
    if (failed > 0) prompts.log.warn(`The registry did not answer about ${failed} packages, which keep the version of the template.`);
    if (newer.length > 0) prompts.log.info(`There are newer versions, not tested with this template yet: ${newer.join(', ')}.`);
  }

  scaffold(answers, plan);
  prompts.log.success(`${plan.length} files created in ${targetDir} (${template} template).`);

  const isInstalled = features.install && (await installDependencies(answers));
  if (features.git) initGit(root, features.gitCommit);

  const directory = path.relative(process.cwd(), root);
  const steps = [
    ...(directory ? [`cd ${/\s/.test(directory) ? `"${directory}"` : directory}`] : []),
    ...(isInstalled ? [] : [`${packageManager} install`]),
    `${packageManager} run dev`,
  ];
  prompts.outro(`Done. Next:\n\n${steps.map((step) => `     ${step}`).join('\n')}\n`);
}

try {
  let cli: ParsedCli;
  try {
    cli = parseCli(process.argv.slice(2));
  } catch (error) {
    throw new UsageError(`${(error as Error).message.split('. To specify')[0]}\nRun with --help to see all the options.`);
  }
  await main(cli);
} catch (error) {
  prompts.log.error(error instanceof Error ? error.message : String(error), { output: process.stderr });
  // The details help only if the error is a bug
  if (process.env.DEBUG) console.error(error);
  process.exitCode = 1;
}
