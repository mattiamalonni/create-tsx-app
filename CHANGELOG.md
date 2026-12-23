# Changelog

## 6.0.0

### Added

- The `hono` and `library` templates.
- `--test`, on by default: Vitest, with the tests of the example code.
- `npm run check` in every project, which runs all the checks.
- `npm create tsx-app` without a directory asks what to create.
- The configuration can also be a `.js` or `.mjs` file.

### Changed

- **Breaking:** an unknown option stops the command. Before, `--tempalte express` created a `basic` project.
- **Breaking:** a configuration with a mistake stops the command, instead of being ignored.
- **Breaking:** the files, the scripts and the versions of a custom template are never replaced.
- The versions of the dependencies are the latest that work with the template. Before, they were the latest of all, also when they were not compatible: a project for Node.js 22 had the types of Node.js 26.
- The templates use TypeScript 7, Zod, imports that end with `.ts`, and Node.js instead of `dotenv` to read `.env`.
- The first commit has your name, instead of `create-tsx-app`.
- `.gitignore` is there also with `--no-git`.

### Fixed

- `--overwrite` deleted your template, if it was inside the directory to overwrite. It also refuses to delete a directory that contains the current one or your home.
- `pnpm create` and `yarn create` used npm.
- `--dry-run my-app` did not find the directory.
- A project inside a Git repository, such as a monorepo, had its own repository. With `--overwrite`, its files were committed to the existing one.
- A custom template copied `node_modules`, also to the first commit.
- The Dockerfile did not work with pnpm, Yarn and Bun, and ignored the lockfile.
- The workflow did not install pnpm and Bun.
- The Express template answered 500 to a malformed JSON, instead of 400.
- `--interactive` without a terminal asked questions that nobody could answer.
- On Windows, the installation did not find the package manager.
- The completion scripts did not have all the options.

## 5.2.0

- **CLI**: resolves every generated dependency from the npm registry at scaffold time, so projects created months after a release use current versions.
- **CLI**: `--offline` keeps the bundled version ranges and skips all network lookups; failed lookups fall back per package with a warning.
- **Verification**: 26 tests, including a local mock registry for version resolution.

## 5.1.0

- **CLI**: `--dry-run` previews every file without touching disk (scaffolding now builds an explicit file plan).
- **CLI**: `create-tsx-app.config.ts` / `.config.mts` provide team defaults; CLI flags override them.
- **CLI**: local template directories are accepted via `--template ./path`.
- **CLI**: new optional generators — `--ci`, `--docker`, `--license` with `--author`.
- **CLI**: `--scope` for `@org/app` package names, `--no-git-commit` for init-only repositories.
- **CLI**: `--completion bash|zsh|fish` and `--list-templates`.
- **Verification**: 24 automated tests covering the new flags and config precedence.

## 5.0.0

- **Tooling**: npm replaces pnpm as the repository package manager; `package-lock.json` replaces `pnpm-lock.yaml`.
- **Tooling**: Oxlint and Oxfmt replace ESLint and Prettier, with minimal `oxlint.config.ts` and `oxfmt.config.ts` files.
- **CLI**: `--eslint`/`--prettier` become `--lint`/`--format` (`-l`/`-f`); generated projects ship Oxc configs and scripts.
- **CLI**: Node.js >= 22.18 is required so TypeScript config files can run natively.
- **Templates**: generated `package.json` is emitted in Oxfmt's canonical order; all templates verified with Oxlint/Oxfmt.

## 4.0.0

- **CLI**: modular architecture with separate validation, prompting, scaffolding and installation steps.
- **CLI**: added `--yes`, `--package-manager`, `--no-install`, non-interactive safety checks and a detected-package-manager summary.
- **CLI**: safe package-manager detection with fallback; dependencies are now written to `package.json` and installed in one pass.
- **CLI**: requires Node.js >= 20.19; all dependencies upgraded (cac 7, @clack/prompts 1, unbuild 3.6, ESLint 9, TypeScript 5.9).
- **Templates**: removed `@ts-nocheck`; every template type-checks under a strict NodeNext configuration and builds to runnable native ESM.
- **Templates**: fixed Express 5 404 handling, added graceful shutdown, typed examples, `.env.example`, project READMEs and modern flat ESLint config.
- **Tooling**: Node test suite for helpers and the CLI, GitHub Actions CI for all templates, Dependabot, EditorConfig, LICENSE.
- **Docs**: rewritten README with accurate options, generated file tree and scripts.
