import { createApp } from './app';
import { openTaskDb, resolveTaskDbPath } from './db/sqlite';
import { TaskService } from './services/task.service';

const DEFAULT_PORT = 3000;

function resolvePort(): number {
  const raw = process.env.PORT;
  if (!raw) {
    return DEFAULT_PORT;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? DEFAULT_PORT : parsed;
}

function openTaskService(): TaskService {
  try {
    return new TaskService(openTaskDb(resolveTaskDbPath()));
  } catch (error) {
    console.error('Failed to initialize the task database:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const taskService = openTaskService();
const app = createApp(taskService);
const port = resolvePort();

const server = app.listen(port, () => {
  console.log(`TaskFlow API listening on http://localhost:${port}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    taskService.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
