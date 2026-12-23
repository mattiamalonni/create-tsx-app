import './env.ts';

import { serve } from '@hono/node-server';

import { createApp } from './app.ts';

const port = Number(process.env.PORT) || 3000;

const server = serve({ fetch: createApp().fetch, port }, () => {
  console.log(`🚀 Server listening on http://localhost:${port}`);
});

const shutdown = (signal: string): void => {
  console.log(`${signal} received, shutting down...`);
  server.close(() => process.exit(0));
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
