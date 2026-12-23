import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface UserConfig {
  template?: string;
  packageManager?: string;
  scope?: string;
  author?: string;
  test?: boolean;
  lint?: boolean;
  format?: boolean;
  git?: boolean;
  gitCommit?: boolean;
  ci?: boolean;
  docker?: boolean;
  env?: boolean;
  install?: boolean;
  license?: boolean;
  offline?: boolean;
  overwrite?: boolean;
}

const CONFIG_FILES = ['create-tsx-app.config.ts', 'create-tsx-app.config.mts', 'create-tsx-app.config.js', 'create-tsx-app.config.mjs'] as const;

const BOOLEAN_KEYS = ['test', 'lint', 'format', 'git', 'gitCommit', 'ci', 'docker', 'env', 'install', 'license', 'offline', 'overwrite'] as const;
const STRING_KEYS = ['template', 'packageManager', 'scope', 'author'] as const;

function normalize(value: unknown): UserConfig {
  if (!value || typeof value !== 'object') return {};
  const source = value as Record<string, unknown>;
  const config: UserConfig = {};

  for (const [name, option] of Object.entries(source)) {
    if (option === undefined) continue;
    const isBoolean = (BOOLEAN_KEYS as readonly string[]).includes(name);
    const isString = (STRING_KEYS as readonly string[]).includes(name);
    if (!isBoolean && !isString) throw new Error(`"${name}" is not an option`);
    if (typeof option !== (isBoolean ? 'boolean' : 'string')) throw new Error(`"${name}" must be a ${isBoolean ? 'boolean' : 'string'}`);
    Object.assign(config, { [name]: option });
  }

  return config;
}

/** Loads optional team defaults from the current working directory. */
export async function loadUserConfig(cwd: string): Promise<UserConfig> {
  for (const file of CONFIG_FILES) {
    const fullPath = path.join(cwd, file);
    if (!fs.existsSync(fullPath)) continue;

    try {
      const imported = (await import(pathToFileURL(fullPath).href)) as { default?: unknown };
      return normalize(imported.default);
    } catch (error) {
      // Going on would create a project that ignores the choices of the team
      throw new Error(`Could not load ${file}: ${error instanceof Error ? error.message : 'Unknown error'}`, { cause: error });
    }
  }

  return {};
}
