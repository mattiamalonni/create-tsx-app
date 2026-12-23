import './env.ts';

import { createApp } from './app.ts';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST ?? '0.0.0.0';

const app = await createApp({ logger: true });

try {
  await app.listen({ port, host });
  app.log.info(`API docs available at http://localhost:${port}/docs`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

const shutdown = async (signal: string): Promise<void> => {
  app.log.info(`${signal} received, shutting down...`);
  await app.close();
  process.exit(0);
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
