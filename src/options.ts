import { PACKAGE_MANAGERS } from './utils.ts';
import { VALID_TEMPLATES } from './validations.ts';

export const SHELLS = ['bash', 'zsh', 'fish'] as const;
export type Shell = (typeof SHELLS)[number];

export interface CliOption {
  name: string;
  alias?: string;
  /** The name of the value. Without it, the option is a boolean. */
  value?: string;
  values?: readonly string[];
  description: string;
  /** Whether it is on by default, or can be on in the configuration, so `--no-…` is useful. */
  negatable?: boolean;
}

/** Every option of the command. The help, the completion and the validation come from here. */
export const OPTIONS: readonly CliOption[] = [
  {
    name: 'template',
    alias: 't',
    value: 'template',
    values: VALID_TEMPLATES,
    description: `Template (${VALID_TEMPLATES.join(', ')}) or a local directory`,
  },
  {
    name: 'package-manager',
    alias: 'p',
    value: 'manager',
    values: PACKAGE_MANAGERS,
    description: `Package manager (${PACKAGE_MANAGERS.join(', ')})`,
  },
  { name: 'interactive', alias: 'i', description: 'Ask about every option' },
  { name: 'yes', alias: 'y', description: 'Accept the defaults without asking' },
  { name: 'overwrite', alias: 'o', description: 'Remove the files of the target directory, except .git', negatable: true },
  { name: 'dry-run', alias: 'n', description: 'Show what would be created without writing anything' },
  { name: 'test', description: 'Add Vitest (default: on)', negatable: true },
  { name: 'lint', alias: 'l', description: 'Add Oxlint (default: on)', negatable: true },
  { name: 'format', alias: 'f', description: 'Add Oxfmt (default: on)', negatable: true },
  { name: 'env', description: 'Create a .env file and load it (default: on)', negatable: true },
  { name: 'git', description: 'Initialize a Git repository (default: on)', negatable: true },
  { name: 'git-commit', description: 'Create the first commit (default: on)', negatable: true },
  { name: 'install', description: 'Install the dependencies (default: on)', negatable: true },
  { name: 'ci', description: 'Add a GitHub Actions workflow', negatable: true },
  { name: 'docker', description: 'Add a Dockerfile', negatable: true },
  { name: 'license', description: 'Add an MIT license', negatable: true },
  { name: 'author', value: 'name', description: 'Author of the license' },
  { name: 'scope', alias: 's', value: 'scope', description: 'npm scope of the package' },
  { name: 'offline', description: 'Do not look for the latest versions of the dependencies', negatable: true },
  { name: 'list-templates', description: 'List the templates' },
  { name: 'completion', value: 'shell', values: SHELLS, description: `Print a completion script (${SHELLS.join(', ')})` },
  { name: 'help', alias: 'h', description: 'Show this text' },
  { name: 'version', alias: 'v', description: 'Show the version' },
];
