import { randomUUID } from 'node:crypto';

import type { FastifyPluginAsync } from 'fastify';

interface NewUser {
  name: string;
  email: string;
}

interface User extends NewUser {
  id: string;
}

const newUserSchema = {
  type: 'object',
  required: ['name', 'email'],
  additionalProperties: false,
  properties: { name: { type: 'string', minLength: 1 }, email: { type: 'string', format: 'email' } },
};

const userSchema = {
  type: 'object',
  required: ['id', 'name', 'email'],
  properties: { id: { type: 'string' }, ...newUserSchema.properties },
};

export const usersRoutes: FastifyPluginAsync = async (app) => {
  // Replace it with your database
  const users: User[] = [{ id: randomUUID(), name: 'Ada Lovelace', email: 'ada@example.com' }];

  app.get('/', { schema: { response: { 200: { type: 'array', items: userSchema } } } }, async () => users);

  app.post<{ Body: NewUser }>('/', { schema: { body: newUserSchema, response: { 201: userSchema } } }, async (request, reply) => {
    const user: User = { id: randomUUID(), ...request.body };
    users.push(user);
    return reply.code(201).send(user);
  });
};
