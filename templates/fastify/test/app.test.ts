import { expect, test } from 'vitest';

import { createApp } from '../src/app.ts';

test('creates a user', async () => {
  const app = await createApp();
  const response = await app.inject({ method: 'POST', url: '/api/users', payload: { name: 'Grace', email: 'grace@example.com' } });
  expect(response.statusCode).toBe(201);
  expect(response.json()).toMatchObject({ name: 'Grace', email: 'grace@example.com' });
  expect((await app.inject('/api/users')).json()).toContainEqual(response.json());
});

test('refuses an invalid user', async () => {
  const app = await createApp();
  const response = await app.inject({ method: 'POST', url: '/api/users', payload: { name: 'Grace' } });
  expect(response.statusCode).toBe(400);
});

test('documents the API', async () => {
  const app = await createApp();
  expect((await app.inject('/docs/json')).json().paths).toHaveProperty('/api/users/');
  expect((await app.inject('/unknown')).statusCode).toBe(404);
});
