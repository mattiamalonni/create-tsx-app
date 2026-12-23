import { expect, test } from 'vitest';

import { createApp } from '../src/app.ts';

const post = (body: string) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

test('creates a user', async () => {
  const app = createApp();
  const response = await app.request('/api/users', post(JSON.stringify({ name: 'Grace', email: 'grace@example.com' })));
  expect(response.status).toBe(201);
  const user = await response.json();
  expect(user).toMatchObject({ name: 'Grace', email: 'grace@example.com' });
  expect(await (await app.request('/api/users')).json()).toContainEqual(user);
});

test('refuses an invalid user', async () => {
  const app = createApp();
  expect((await app.request('/api/users', post('{ "name": "Grace" }'))).status).toBe(400);
  expect((await app.request('/api/users', post('{'))).status).toBe(400);
});

test('answers 404 to an unknown path', async () => {
  expect((await createApp().request('/unknown')).status).toBe(404);
});
