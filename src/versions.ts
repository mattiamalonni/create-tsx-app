import type { FilePlan } from './scaffold.ts';
import { satisfiesCaret } from './validations.ts';

const DEFAULT_REGISTRY = 'https://registry.npmjs.org/';

interface PackageManifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export interface RefreshResult {
  /** How many packages the registry knows. */
  resolved: number;
  failed: number;
  /** The packages with a newer version that the template may not support, such as `zod 5.0.0`. */
  newer: string[];
}

/** Fetches the registry's `latest` tag for each package, tolerating failures. */
export async function resolveLatestVersions(names: string[]): Promise<Record<string, string>> {
  const registry = (process.env.npm_config_registry || DEFAULT_REGISTRY).replace(/\/+$/, '');

  const results = await Promise.all(
    names.map(async (name): Promise<readonly [string, string] | null> => {
      try {
        const response = await fetch(`${registry}/${name.replace('/', '%2f')}/latest`, {
          signal: AbortSignal.timeout(3000),
          headers: { accept: 'application/json' },
        });
        if (!response.ok) return null;

        const data = (await response.json()) as { version?: unknown; 'dist-tags'?: { latest?: unknown } };
        const version = data['dist-tags']?.latest ?? data.version;
        return typeof version === 'string' ? ([name, version] as const) : null;
      } catch {
        return null;
      }
    }),
  );

  return Object.fromEntries(results.filter((entry) => entry !== null));
}

/** Rewrites the generated manifest with the latest versions that are compatible with the template. */
export async function refreshPlanVersions(plan: FilePlan[]): Promise<RefreshResult> {
  const entry = plan.find((file) => file.path === 'package.json');
  if (!entry?.content) return { resolved: 0, failed: 0, newer: [] };

  const manifest = JSON.parse(entry.content) as PackageManifest;
  const names = [...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})];
  const versions = await resolveLatestVersions(names);
  const newer: string[] = [];

  for (const section of [manifest.dependencies, manifest.devDependencies]) {
    for (const [name, range] of Object.entries(section ?? {})) {
      const version = versions[name];
      // A custom template can have any other range, which stays as it is
      if (!section || !version || !/^\^\d+\.\d+\.\d+$/.test(range)) continue;
      if (satisfiesCaret(version, range)) section[name] = `^${version}`;
      // The types of Node.js follow the version of Node.js
      else if (name !== '@types/node' && Number.parseInt(version, 10) > Number.parseInt(range.slice(1), 10)) newer.push(`${name} ${version}`);
    }
  }

  entry.content = `${JSON.stringify(manifest, null, 2)}\n`;
  return { resolved: Object.keys(versions).length, failed: names.length - Object.keys(versions).length, newer };
}
