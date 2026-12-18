import type { Request, Response } from 'express';
import { ApiError } from '../middleware/errorHandler';
import { parseCreateTaskBody, parseUpdateTaskBody } from '../middleware/validate';
import type { TaskService } from '../services/task.service';

export function createTaskController(taskService: TaskService) {
  function requireTask(id: string) {
    const task = taskService.getById(id);
    if (!task) {
      throw new ApiError(404, `Task with id "${id}" was not found`);
    }
    return task;
  }

  return {
    listTasks(_req: Request, res: Response): void {
      res.json(taskService.getAll());
    },
    getTask(req: Request, res: Response): void {
      res.json(requireTask(req.params.id));
    },
    createTask(req: Request, res: Response): void {
      const task = taskService.create(parseCreateTaskBody(req.body));
      res.status(201).json(task);
    },
    updateTask(req: Request, res: Response): void {
      const task = taskService.update(req.params.id, parseUpdateTaskBody(req.body));
      if (!task) {
        throw new ApiError(404, `Task with id "${req.params.id}" was not found`);
      }
      res.json(task);
    },
    deleteTask(req: Request, res: Response): void {
      const deleted = taskService.delete(req.params.id);
      if (!deleted) {
        throw new ApiError(404, `Task with id "${req.params.id}" was not found`);
      }
      res.status(204).send();
    },
  };
}
