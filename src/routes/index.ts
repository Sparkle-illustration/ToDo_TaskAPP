import { Router } from 'express';
import { getHealth } from '../controllers/health.controller';
import { createTaskRouter } from './task.routes';
import type { TaskService } from '../services/task.service';

export function createApiRouter(taskService: TaskService): Router {
  const apiRouter = Router();

  apiRouter.get('/health', getHealth);
  apiRouter.use('/tasks', createTaskRouter(taskService));

  return apiRouter;
}
