import './env.ts';

import { createApp } from './app.ts';

const port = Number(process.env.PORT) || 3000;

const server = createApp().listen(port, (error) => {
  if (error) throw error;
  console.log(`🚀 Server listening on http://localhost:${port}`);
});

const shutdown = (signal: string): void => {
  console.log(`${signal} received, shutting down...`);
  server.close(() => process.exit(0));
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
