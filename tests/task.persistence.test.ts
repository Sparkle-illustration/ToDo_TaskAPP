import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it, onTestFinished } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { openTaskDb } from '../src/db/sqlite';
import { TaskService } from '../src/services/task.service';

const tempDir = mkdtempSync(join(tmpdir(), 'taskflow-persist-'));
let dbFileCount = 0;

function nextDbPath(): string {
  dbFileCount += 1;
  return join(tempDir, `tasks-${dbFileCount}.db`);
}

function closeOnce(db: DatabaseSync): () => void {
  let closed = false;
  return () => {
    if (closed) {
      return;
    }
    closed = true;
    db.close();
  };
}

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('persistence across restarts', () => {
  it('starts empty on a fresh database file', async () => {
    const db = openTaskDb(nextDbPath());
    onTestFinished(() => db.close());
    const app = createApp(new TaskService(db));

    const response = await request(app).get('/api/tasks');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('keeps a task created before a restart', async () => {
    const dbPath = nextDbPath();
    const first = openTaskDb(dbPath);
    const closeFirst = closeOnce(first);
    onTestFinished(closeFirst);
    const created = await request(createApp(new TaskService(first)))
      .post('/api/tasks')
      .send({ title: 'Persist me', description: 'Across restarts', completed: true })
      .expect(201);
    closeFirst();

    const second = openTaskDb(dbPath);
    onTestFinished(() => second.close());
    const response = await request(createApp(new TaskService(second))).get(
      `/api/tasks/${created.body.id}`,
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: created.body.id,
      title: 'Persist me',
      description: 'Across restarts',
      completed: true,
      createdAt: created.body.createdAt,
    });
  });

  it('keeps updates and deletes made before a restart', async () => {
    const dbPath = nextDbPath();
    const first = openTaskDb(dbPath);
    const closeFirst = closeOnce(first);
    onTestFinished(closeFirst);
    const firstApp = createApp(new TaskService(first));
    const kept = await request(firstApp).post('/api/tasks').send({ title: 'Kept' }).expect(201);
    const removed = await request(firstApp).post('/api/tasks').send({ title: 'Removed' }).expect(201);
    await request(firstApp).put(`/api/tasks/${kept.body.id}`).send({ completed: true }).expect(200);
    await request(firstApp).delete(`/api/tasks/${removed.body.id}`).expect(204);
    closeFirst();

    const second = openTaskDb(dbPath);
    onTestFinished(() => second.close());
    const secondApp = createApp(new TaskService(second));
    const list = await request(secondApp).get('/api/tasks');

    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id: kept.body.id, completed: true });
    await request(secondApp).get(`/api/tasks/${removed.body.id}`).expect(404);
  });
});

describe('stored values round-trip through SQLite', () => {
  it('preserves unicode, quotes, sql-like text, NUL characters and empty descriptions', () => {
    const db = openTaskDb(nextDbPath());
    onTestFinished(() => db.close());
    const service = new TaskService(db);
    const title = 'မြန်မာ "quoted" -- DROP TABLE tasks; \u0000end';

    const created = service.create({ title, description: '' });

    expect(service.getById(created.id)).toEqual({
      id: created.id,
      title,
      description: '',
      completed: false,
      createdAt: created.createdAt,
    });
  });

  it('round-trips completed booleans in both directions', () => {
    const db = openTaskDb(nextDbPath());
    onTestFinished(() => db.close());
    const service = new TaskService(db);

    const created = service.create({ title: 'On', completed: true });
    const updated = service.update(created.id, { completed: false });

    expect(created.completed).toBe(true);
    expect(updated?.completed).toBe(false);
    expect(service.getById(created.id)?.completed).toBe(false);
  });

  it('keeps insertion order when createdAt values are equal', () => {
    const db = openTaskDb(nextDbPath());
    onTestFinished(() => db.close());
    const service = new TaskService(db);

    const first = service.create({ title: 'First' });
    const second = service.create({ title: 'Second' });
    db.prepare('UPDATE tasks SET createdAt = ? WHERE id = ?').run(second.createdAt, first.id);

    expect(service.getById(first.id)?.createdAt).toBe(second.createdAt);
    expect(service.getAll().map((task) => task.id)).toEqual([first.id, second.id]);
  });
});

describe('independent service instances are isolated', () => {
  it('does not share tasks between two in-memory apps', async () => {
    const seeded = openTaskDb(':memory:');
    onTestFinished(() => seeded.close());
    const seededApp = createApp(new TaskService(seeded));
    await request(seededApp).post('/api/tasks').send({ title: 'Mine' }).expect(201);

    const other = openTaskDb(':memory:');
    onTestFinished(() => other.close());
    const response = await request(createApp(new TaskService(other))).get('/api/tasks');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
