import request from 'supertest';
import { expect, test } from 'vitest';

import { createApp } from '../src/app.ts';

test('creates a user', async () => {
  const agent = request(createApp());
  const { status, body } = await agent.post('/api/users').send({ name: 'Grace', email: 'grace@example.com' });
  expect(status).toBe(201);
  expect(body).toMatchObject({ name: 'Grace', email: 'grace@example.com' });
  expect((await agent.get('/api/users')).body).toContainEqual(body);
});

test('refuses an invalid user', async () => {
  const agent = request(createApp());
  expect((await agent.post('/api/users').send({ name: 'Grace' })).status).toBe(400);
  expect((await agent.post('/api/users').type('json').send('{')).status).toBe(400);
});

test('answers 404 to an unknown path', async () => {
  expect((await request(createApp()).get('/unknown')).status).toBe(404);
});
