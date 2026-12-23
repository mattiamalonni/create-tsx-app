import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';

import { usersRoutes } from './users.ts';

export async function createApp(options: FastifyServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify(options);

  await app.register(cors);
  await app.register(helmet);
  await app.register(swagger, { openapi: { info: { title: 'Fastify API', version: '0.1.0' } } });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/', async () => ({ message: 'Welcome to your Fastify API!', docs: '/docs' }));
  app.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }));
  await app.register(usersRoutes, { prefix: '/api/users' });

  return app;
}
