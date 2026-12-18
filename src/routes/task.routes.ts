import { Router } from 'express';
import { createTaskController } from '../controllers/task.controller';
import type { TaskService } from '../services/task.service';

export function createTaskRouter(taskService: TaskService): Router {
  const taskRouter = Router();
  const {
    listTasks,
    getTask,
    createTask,
    updateTask,
    deleteTask,
  } = createTaskController(taskService);

  taskRouter.get('/', listTasks);
  taskRouter.get('/:id', getTask);
  taskRouter.post('/', createTask);
  taskRouter.put('/:id', updateTask);
  taskRouter.delete('/:id', deleteTask);

  return taskRouter;
}
