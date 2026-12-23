/** The files whose content depends on the options. */
import type { FeatureOptions } from './config.ts';
import type { PackageManager } from './utils.ts';

export const OXLINT_CONFIG = `import { defineConfig } from 'oxlint';

export default defineConfig({
  categories: { correctness: 'error', suspicious: 'warn' },
  ignorePatterns: ['dist'],
});
`;

export const OXFMT_CONFIG = `import { defineConfig } from 'oxfmt';

export default defineConfig({
  printWidth: 150,
  singleQuote: true,
  ignorePatterns: ['dist'],
});
`;

/** Lets pnpm run the script of the only dependency that needs one. Version 11 fails without it. */
export const PNPM_WORKSPACE = `onlyBuiltDependencies:
  - esbuild
allowBuilds:
  esbuild: true
`;

/** The tools of the templates look for \`node_modules\`, which Yarn does not create by default. */
export const YARN_CONFIG = `nodeLinker: node-modules
`;

const LOCKFILES: Record<PackageManager, string> = {
  npm: 'package-lock.json',
  pnpm: 'pnpm-lock.yaml',
  yarn: 'yarn.lock',
  bun: 'bun.lock',
};

export interface Manager {
  name: PackageManager;
  version: string | undefined;
}

/** Yarn changed its options after version 1. */
export const isModernYarn = ({ name, version }: Manager): boolean => name === 'yarn' && version !== undefined && !version.startsWith('1.');

function lockedInstall(manager: Manager): string {
  if (manager.name === 'npm') return 'npm ci';
  return `${manager.name} install ${isModernYarn(manager) ? '--immutable' : '--frozen-lockfile'}`;
}

export function ciWorkflow(manager: Manager, features: FeatureOptions, isLibrary: boolean): string {
  const { name } = manager;
  const scripts = [
    'type-check',
    ...(features.lint ? ['lint'] : []),
    ...(features.format ? ['format:check'] : []),
    ...(features.test ? ['test'] : []),
    'build',
    ...(isLibrary ? ['check:package'] : []),
  ];
  const setup: Partial<Record<PackageManager, string>> = {
    pnpm: '      - uses: pnpm/action-setup@v6\n',
    yarn: '      - run: corepack enable\n',
    bun: '      - uses: oven-sh/setup-bun@v2\n',
  };

  return `name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: ['22', '24']
    steps:
      - uses: actions/checkout@v7
${setup[name] ?? ''}      - uses: actions/setup-node@v7
        with:
          node-version: \${{ matrix.node }}
${name === 'bun' ? '' : `          cache: ${name}\n`}      - run: ${lockedInstall(manager)}
${scripts.map((script) => `      - run: ${name} run ${script}`).join('\n')}
`;
}

export function dockerfile(manager: Manager, isServer: boolean): string {
  const { name } = manager;
  const isBun = name === 'bun';
  const lockfile = LOCKFILES[name];
  const production = {
    npm: '--omit=dev',
    pnpm: '--prod',
    yarn: '--production',
    bun: '--production',
  }[name];
  // The lockfile is not there before the first installation
  const install = (options = ''): string => `if [ -f ${lockfile} ]; then ${lockedInstall(manager)}${options}; else ${name} install${options}; fi`;
  const installProduction = isModernYarn(manager) ? 'yarn workspaces focus --production' : install(` ${production}`);
  const extra = name === 'pnpm' ? ' pnpm-workspace.yaml' : isModernYarn(manager) ? ' .yarnrc.yml' : '';

  return `FROM ${isBun ? 'oven/bun:1-alpine' : 'node:24-alpine'} AS base
WORKDIR /app
${name === 'pnpm' || name === 'yarn' ? 'RUN corepack enable\n' : ''}COPY package.json ${lockfile}*${extra} ./

FROM base AS build
RUN ${install()}
COPY . .
RUN ${name} run build

FROM base
ENV NODE_ENV=production
RUN ${installProduction}
COPY --from=build /app/dist ./dist
USER ${isBun ? 'bun' : 'node'}
${isServer ? 'EXPOSE 3000\n' : ''}CMD [${isBun ? '"bun"' : '"node", "--enable-source-maps"'}, "dist/index.js"]
`;
}

export const DOCKERIGNORE = `node_modules
dist
coverage
.git
.github
.env
.env.*
Dockerfile
.dockerignore
*.log
`;

export function licenseFile(author: string): string {
  return `MIT License

Copyright (c) ${new Date().getFullYear()} ${author}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
}

const SCRIPT_DESCRIPTIONS: Record<string, string> = {
  dev: 'Run the project, and restart it at each change',
  build: 'Build the project in `dist`',
  start: 'Run the build',
  check: 'Run every check below',
  'type-check': 'Check the types',
  test: 'Run the tests',
  'test:watch': 'Run the tests at each change',
  lint: 'Look for errors with Oxlint',
  'lint:fix': 'Fix the errors that Oxlint can fix',
  format: 'Format the files with Oxfmt',
  'format:check': 'Check the format of the files',
  'check:package': 'Check the package that goes to npm',
};

/** Joins the introduction of a template with what its options add. */
export function readme(name: string, introduction: string, manager: PackageManager, scripts: Record<string, string>, isLibrary: boolean): string {
  const rows = Object.keys(scripts)
    .filter((script) => SCRIPT_DESCRIPTIONS[script])
    .map((script) => {
      const description = isLibrary && script === 'dev' ? 'Build the library at each change' : SCRIPT_DESCRIPTIONS[script];
      return [`\`${manager} run ${script}\``, description ?? ''] as const;
    });
  const widths = [0, 1].map((column) => Math.max(...rows.map((row) => row[column as 0 | 1].length), 11));
  const line = (left: string, right: string, fill = ' '): string =>
    `| ${left.padEnd(widths[0] ?? 0, fill)} | ${right.padEnd(widths[1] ?? 0, fill)} |`;

  return `# ${name}

${introduction.trim()}

## Getting started

\`\`\`sh
${manager} install
${manager} run dev
\`\`\`

## Scripts

${[line('Script', 'Description'), line('', '', '-'), ...rows.map(([left, right]) => line(left, right))].join('\n')}

It needs Node.js 22.18 or later. Created with [create-tsx-app](https://github.com/mattiamalonni/create-tsx-app).
`;
}
