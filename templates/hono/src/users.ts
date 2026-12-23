import { randomUUID } from 'node:crypto';

import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

const newUserSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});

type User = z.infer<typeof newUserSchema> & { id: string };

export function createUsersRoutes(): Hono {
  // Replace it with your database
  const users: User[] = [{ id: randomUUID(), name: 'Ada Lovelace', email: 'ada@example.com' }];
  const routes = new Hono();

  routes.get('/', (context) => context.json(users));

  routes.post('/', zValidator('json', newUserSchema), (context) => {
    const user: User = { id: randomUUID(), ...context.req.valid('json') };
    users.push(user);
    return context.json(user, 201);
  });

  return routes;
}
