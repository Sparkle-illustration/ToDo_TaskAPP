import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { createApiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import type { TaskService } from './services/task.service';

export function createApp(taskService: TaskService): express.Express {
  const application = express();

  application.use(helmet());
  application.use(express.json({ limit: '16kb' }));
  application.use(express.static(path.join(__dirname, '..', 'public')));
  application.use('/api', createApiRouter(taskService));
  application.use(notFoundHandler);
  application.use(errorHandler);

  return application;
}
