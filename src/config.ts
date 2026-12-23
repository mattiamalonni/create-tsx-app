import type { Template } from './validations.ts';

export const TEMPLATE_DESCRIPTIONS: Record<Template, string> = {
  basic: 'Minimal project for scripts, tools and utilities',
  express: 'REST API with Express 5, Zod, CORS, Helmet and Morgan',
  fastify: 'REST API with Fastify 5 and its interactive documentation',
  hono: 'REST API with Hono and Zod, ready for other runtimes',
  library: 'npm package with tsdown, types and publint',
};

/** What a template is: a server listens on a port, and a library goes to npm. */
export const TEMPLATE_KINDS: Record<Template, 'script' | 'server' | 'library'> = {
  basic: 'script',
  express: 'server',
  fastify: 'server',
  hono: 'server',
  library: 'library',
};

export interface FeatureOptions {
  test: boolean;
  lint: boolean;
  format: boolean;
  git: boolean;
  gitCommit: boolean;
  ci: boolean;
  docker: boolean;
  env: boolean;
  install: boolean;
  license: boolean;
}

export interface DependencySet {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const CORE_DEV_DEPENDENCIES: Record<string, string> = {
  '@types/node': '^22.20.7',
  typescript: '^7.1.2',
};

export const VITE_VERSION = '^8.4.5';

interface TemplateDependencies extends DependencySet {
  testDependencies?: Record<string, string>;
}

const TEMPLATE_DEPENDENCIES: Record<Template, TemplateDependencies> = {
  basic: { dependencies: {}, devDependencies: { tsx: '^4.23.16' } },
  express: {
    dependencies: {
      cors: '^2.8.6',
      express: '^5.3.0',
      helmet: '^9.0.0',
      morgan: '^1.12.1',
      zod: '^4.6.7',
    },
    devDependencies: {
      '@types/cors': '^2.8.19',
      '@types/express': '^5.0.6',
      '@types/morgan': '^1.9.10',
      tsx: '^4.23.16',
    },
    testDependencies: { '@types/supertest': '^7.2.1', supertest: '^7.3.2' },
  },
  fastify: {
    dependencies: {
      '@fastify/cors': '^11.4.3',
      '@fastify/helmet': '^13.2.1',
      '@fastify/swagger': '^9.10.0',
      '@fastify/swagger-ui': '^6.1.5',
      fastify: '^5.12.10',
    },
    devDependencies: { tsx: '^4.23.16' },
  },
  hono: {
    dependencies: {
      '@hono/node-server': '^2.1.13',
      '@hono/zod-validator': '^0.9.2',
      hono: '^5.0.5',
      zod: '^4.6.7',
    },
    devDependencies: { tsx: '^4.23.16' },
  },
  library: { dependencies: {}, devDependencies: { publint: '^0.3.25', tsdown: '^0.23.11' } },
};

/** Builds the exact dependency manifest written to the generated package.json. */
export function getDependencies(template: Template, features: FeatureOptions): DependencySet {
  const base = TEMPLATE_DEPENDENCIES[template];
  const devDependencies = { ...CORE_DEV_DEPENDENCIES, ...base.devDependencies };

  if (features.lint) devDependencies.oxlint = '^1.99.0';
  if (features.format) devDependencies.oxfmt = '^0.84.0';
  if (features.test) Object.assign(devDependencies, { vitest: '^5.1.2' }, base.testDependencies);

  return { dependencies: { ...base.dependencies }, devDependencies };
}
