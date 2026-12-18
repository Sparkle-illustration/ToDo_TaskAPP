import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_FILE_NAME = 'tasks.db';

const CREATE_TASKS_TABLE = `
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    createdAt TEXT NOT NULL
  )
`;

function foldPath(value: string): string {
  return process.platform === 'win32' ? value.toLowerCase() : value;
}

function isInsideServedDirectory(resolved: string): boolean {
  const publicDir = path.join(__dirname, '..', '..', 'public');
  const servedPrefix = publicDir.endsWith(path.sep) ? publicDir : publicDir + path.sep;
  return (
    foldPath(resolved) === foldPath(publicDir) ||
    foldPath(resolved + path.sep).startsWith(foldPath(servedPrefix))
  );
}

export function resolveTaskDbPath(cwd: string = process.cwd()): string {
  const configured = process.env.TASKFLOW_DB_PATH;
  if (configured === undefined) {
    return path.join(__dirname, '..', '..', 'data', DEFAULT_FILE_NAME);
  }
  if (configured.trim() === '') {
    throw new Error('TASKFLOW_DB_PATH is set but empty; provide a file path or ":memory:"');
  }
  if (configured === ':memory:') {
    return configured;
  }
  const resolved = path.resolve(cwd, configured);
  if (isInsideServedDirectory(resolved)) {
    throw new Error('TASKFLOW_DB_PATH must not point inside the statically served public/ directory');
  }
  return resolved;
}

export function openTaskDb(filePath: string): DatabaseSync {
  if (filePath !== ':memory:') {
    mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(CREATE_TASKS_TABLE);
  return db;
}
