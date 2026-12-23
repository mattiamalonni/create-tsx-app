# create-tsx-app

[![npm](https://img.shields.io/npm/v/create-tsx-app)](https://www.npmjs.com/package/create-tsx-app)
[![CI](https://github.com/mattiamalonni/create-tsx-app/actions/workflows/ci.yml/badge.svg)](https://github.com/mattiamalonni/create-tsx-app/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/create-tsx-app)](LICENSE)

Creates a TypeScript project in seconds: an API, an npm library or a simple script, with tests, linter and formatter already working.

```sh
npm create tsx-app@latest
```

It asks for the directory, the template and what to include. With a directory it does not ask anything, and uses the defaults:

```sh
npm create tsx-app@latest my-api -- --template hono --docker --ci
pnpm create tsx-app my-api --template hono --docker --ci
```

## Templates

| Template  | Use it for                                         | What it has                                                            |
| --------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| `basic`   | Scripts, tools and utilities. It is the default    | The minimum                                                            |
| `express` | A REST API with [Express 5](https://expressjs.com) | Zod, CORS, Helmet and Morgan                                           |
| `fastify` | A REST API with [Fastify 5](https://fastify.dev)   | Schemas, CORS, Helmet and interactive documentation at `/docs`         |
| `hono`    | A REST API with [Hono](https://hono.dev)           | Zod, CORS and secure headers                                           |
| `library` | A package for npm                                  | [tsdown](https://tsdown.dev), types and [publint](https://publint.dev) |

The APIs have an example route with validation, a health check, errors in JSON and a clean shutdown.

Every project has:

- [tsx](https://tsx.is) to run TypeScript without a build, except in `library`, and `tsc` for the build
- strict TypeScript 7, with ES modules and imports that end with `.ts`
- [Vitest](https://vitest.dev), with the tests of the example code
- [Oxlint](https://oxc.rs/docs/guide/usage/linter) and [Oxfmt](https://oxc.rs/docs/guide/usage/formatter)
- `npm run check`, which runs every check
- the latest versions of the dependencies that work with the template

## Options

| Option                    | Default        | Description                                                         |
| ------------------------- | -------------- | ------------------------------------------------------------------- |
| `-t`, `--template`        | `basic`        | A template of the table above, or a [directory](#your-own-template) |
| `-p`, `--package-manager` | The one in use | `npm`, `pnpm`, `yarn` or `bun`                                      |
| `-i`, `--interactive`     |                | Asks about every option, also with a directory                      |
| `-y`, `--yes`             |                | Never asks                                                          |
| `-n`, `--dry-run`         |                | Shows the files without writing them                                |
| `-o`, `--overwrite`       | off            | Removes the files of the directory, except `.git`                   |
| `--test`                  | on             | Vitest                                                              |
| `-l`, `--lint`            | on             | Oxlint                                                              |
| `-f`, `--format`          | on             | Oxfmt                                                               |
| `--env`                   | on             | A `.env` file, loaded at the start                                  |
| `--git`                   | on             | A Git repository, unless the directory is already in one            |
| `--git-commit`            | on             | The first commit                                                    |
| `--install`               | on             | Installs the dependencies                                           |
| `--ci`                    | off            | A GitHub Actions workflow                                           |
| `--docker`                | off            | A `Dockerfile` with a small image that does not run as root         |
| `--license`, `--author`   | off            | An MIT license, with your name                                      |
| `-s`, `--scope`           |                | The scope of the package, such as `@acme`                           |
| `--offline`               | off            | Does not look for the latest versions                               |
| `--list-templates`        |                | Lists the templates                                                 |
| `--completion`            |                | Prints the completion script for `bash`, `zsh` or `fish`            |

Add `no-` to turn an option off, such as `--no-lint`.

## Defaults for a team

Put a `create-tsx-app.config.ts` in the directory where you run the command. The options of the command come first.

```ts
export default {
  template: 'fastify',
  packageManager: 'pnpm',
  scope: 'acme',
  ci: true,
  docker: true,
};
```

## Your own template

`--template` accepts a directory with at least a `package.json` and `src/index.ts`:

```sh
npm create tsx-app@latest my-app -- --template ./templates/service
```

Its files, scripts and versions stay as they are, and the command adds only what is missing, such as `tsconfig.json`. `_gitignore` becomes `.gitignore`, and `_env` becomes `.env.example`.

## Requirements

Node.js 22.18 or later.

## Development

```sh
npm install
npm run check                          # formatting, lint, types and tests
npm run test:templates                 # creates every template and tries it
npm run test:templates -- hono         # only one
npm run dev -- /tmp/demo -t express    # runs the command from the sources
```

`PM=pnpm npm run test:templates` uses another package manager, and `DOCKER=docker` also tries the `Dockerfile`.

Publishing a GitHub release whose tag is the version in `package.json`, such as `v6.0.0`, publishes the package to npm.

## License

[MIT](LICENSE)
