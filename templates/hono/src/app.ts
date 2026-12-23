import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import { createUsersRoutes } from './users.ts';

export function createApp(): Hono {
  const app = new Hono();

  if (process.env.NODE_ENV !== 'test') app.use(logger());
  app.use(secureHeaders());
  app.use(cors());

  app.get('/', (context) => context.json({ message: 'Welcome to your Hono API!' }));
  app.get('/health', (context) => context.json({ status: 'ok', uptime: process.uptime() }));
  app.route('/api/users', createUsersRoutes());

  app.notFound((context) => context.json({ error: 'Not Found' }, 404));
  app.onError((error, context) => {
    // The errors of the client, such as a malformed JSON, have their own status
    if (error instanceof HTTPException) return context.json({ error: error.message }, error.status);
    console.error(error);
    return context.json({ error: 'Internal Server Error' }, 500);
  });

  return app;
}
