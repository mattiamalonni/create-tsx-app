import { parseArgs, type ParseArgsConfig } from 'node:util';

import pkg from '../package.json' with { type: 'json' };
import { OPTIONS } from './options.ts';

export interface CliOptions {
  overwrite?: boolean;
  interactive?: boolean;
  template?: string;
  test?: boolean;
  lint?: boolean;
  format?: boolean;
  git?: boolean;
  gitCommit?: boolean;
  ci?: boolean;
  docker?: boolean;
  env?: boolean;
  install?: boolean;
  yes?: boolean;
  dryRun?: boolean;
  packageManager?: string;
  scope?: string;
  author?: string;
  license?: boolean;
  offline?: boolean;
  completion?: string;
  listTemplates?: boolean;
  help?: boolean;
  version?: boolean;
}

export interface ParsedCli {
  args: string[];
  options: CliOptions;
}

const toCamelCase = (name: string): string => name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase());

/** Reads the arguments of the command, and throws an error if one is unknown or needs a value. */
export function parseCli(argv: string[]): ParsedCli {
  const options: NonNullable<ParseArgsConfig['options']> = {};
  for (const { name, alias, value } of OPTIONS) {
    options[name] = { type: value ? 'string' : 'boolean', ...(alias ? { short: alias } : {}) };
  }

  const { values, positionals } = parseArgs({ args: argv, options, allowPositionals: true, allowNegative: true });
  const empty = Object.keys(values).find((name) => values[name] === '');
  if (empty) throw new Error(`Option '--${empty}' needs a value.`);
  if (positionals.length > 1) throw new Error(`Only one directory is allowed, but there are ${positionals.length}: ${positionals.join(', ')}.`);

  return { args: positionals, options: Object.fromEntries(Object.entries(values).map(([name, value]) => [toCamelCase(name), value])) };
}

export const versionText = (): string => `${pkg.name}/${pkg.version} ${process.platform}-${process.arch} node-${process.version}`;

export function helpText(): string {
  const rows = OPTIONS.map(({ name, alias, value, description }) => [
    `${alias ? `-${alias},` : '   '} --${name}${value ? ` <${value}>` : ''}`,
    description,
  ]);
  const width = Math.max(...rows.map(([usage = '']) => usage.length));
  return `${pkg.name} ${pkg.version}

Usage:
  npm create tsx-app@latest [directory] -- [options]
  npx ${pkg.name}@latest [directory] [options]

Options:
${rows.map(([usage = '', description = '']) => `  ${usage.padEnd(width)}  ${description}`).join('\n')}

Add --no- to turn an option off, such as --no-lint.

Examples:
  ${pkg.name} my-app
  ${pkg.name} my-api --template hono --docker --ci
  ${pkg.name} my-app --interactive
  ${pkg.name} my-app --no-lint --no-format --no-install`;
}
