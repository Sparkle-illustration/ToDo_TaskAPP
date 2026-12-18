import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { CreateTaskInput, Task, UpdateTaskInput } from '../types/task';

interface TaskRow {
  id: string;
  title: string;
  description: string;
  completed: number;
  createdAt: string;
}

function rowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    completed: Boolean(row.completed),
    createdAt: row.createdAt,
  };
}

export class TaskService {
  private readonly db: DatabaseSync;
  private readonly insertTask;
  private readonly selectTaskById;
  private readonly selectAllTasks;
  private readonly updateTask;
  private readonly deleteTask;
  private readonly deleteAllTasks;

  constructor(db: DatabaseSync) {
    this.db = db;
    this.insertTask = db.prepare(
      'INSERT INTO tasks (id, title, description, completed, createdAt) VALUES (?, ?, ?, ?, ?)',
    );
    this.selectTaskById = db.prepare(
      'SELECT id, title, description, completed, createdAt FROM tasks WHERE id = ?',
    );
    this.selectAllTasks = db.prepare(
      'SELECT id, title, description, completed, createdAt FROM tasks ORDER BY rowid',
    );
    this.updateTask = db.prepare(
      'UPDATE tasks SET title = ?, description = ?, completed = ? WHERE id = ?',
    );
    this.deleteTask = db.prepare('DELETE FROM tasks WHERE id = ?');
    this.deleteAllTasks = db.prepare('DELETE FROM tasks');
  }

  public reset(): void {
    this.deleteAllTasks.run();
  }

  public getAll(): Task[] {
    return (this.selectAllTasks.all() as unknown as TaskRow[]).map(rowToTask);
  }

  public getById(id: string): Task | undefined {
    const row = this.selectTaskById.get(id) as unknown as TaskRow | null | undefined;
    if (row === undefined || row === null) {
      return undefined;
    }
    return rowToTask(row);
  }

  public create(input: CreateTaskInput): Task {
    const task: Task = {
      id: randomUUID(),
      title: input.title,
      description: input.description ?? '',
      completed: input.completed ?? false,
      createdAt: new Date().toISOString(),
    };

    this.insertTask.run(task.id, task.title, task.description, task.completed ? 1 : 0, task.createdAt);
    return task;
  }

  public update(id: string, input: UpdateTaskInput): Task | undefined {
    const existing = this.getById(id);
    if (!existing) {
      return undefined;
    }

    const updated: Task = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.completed !== undefined ? { completed: input.completed } : {}),
    };

    this.updateTask.run(updated.title, updated.description, updated.completed ? 1 : 0, id);
    return updated;
  }

  public delete(id: string): boolean {
    return this.deleteTask.run(id).changes > 0;
  }

  public close(): void {
    this.db.close();
  }
}
