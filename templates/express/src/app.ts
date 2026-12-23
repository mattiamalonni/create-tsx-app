import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import { createUsersRouter } from './users.ts';

const handleError: ErrorRequestHandler = (error: { status?: number; message?: string }, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  // The errors of the client, such as a malformed JSON, have their own status
  const status = error.status ?? 500;
  if (status >= 500) console.error(error);
  response.status(status).json({ error: status >= 500 ? 'Internal Server Error' : error.message });
};

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors());
  if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json());

  app.get('/', (_request, response) => {
    response.json({ message: 'Welcome to your Express API!' });
  });

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api/users', createUsersRouter());

  app.use((_request, response) => {
    response.status(404).json({ error: 'Not Found' });
  });
  app.use(handleError);

  return app;
}
