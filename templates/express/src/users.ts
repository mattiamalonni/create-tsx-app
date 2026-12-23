import { randomUUID } from 'node:crypto';

import { Router } from 'express';
import { z } from 'zod';

const newUserSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});

type User = z.infer<typeof newUserSchema> & { id: string };

export function createUsersRouter(): Router {
  // Replace it with your database
  const users: User[] = [{ id: randomUUID(), name: 'Ada Lovelace', email: 'ada@example.com' }];
  const router = Router();

  router.get('/', (_request, response) => {
    response.json(users);
  });

  router.post('/', (request, response) => {
    const result = newUserSchema.safeParse(request.body);
    if (!result.success) {
      response.status(400).json({ error: 'Invalid user', issues: result.error.issues });
      return;
    }

    const user: User = { id: randomUUID(), ...result.data };
    users.push(user);
    response.status(201).json(user);
  });

  return router;
}
