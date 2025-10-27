import type { Request, Response } from "express";
import { inject, injectable } from "inversify";
import {
  RequestContextManager,
  TYPES,
  controller,
  httpGet,
  httpPatch,
  httpPost
} from "../../../core/index.js";
import { TODO_TYPES } from "../types.js";
import type {
  CreateTodoPayload,
  TodoService,
  UpdateTodoPayload
} from "../services/todoService.js";

const parseCreatePayload = (req: Request): CreateTodoPayload => {
  const { title, categoryId } = req.body ?? {};

  if (typeof title !== "string" || title.trim().length === 0) {
    throw new Error("title is required");
  }

  if (
    categoryId !== undefined &&
    categoryId !== null &&
    typeof categoryId !== "string"
  ) {
    throw new Error("categoryId must be a string when provided");
  }

  return {
    title,
    categoryId: categoryId ?? null
  };
};

const parseUpdatePayload = (req: Request): UpdateTodoPayload => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const payload: UpdateTodoPayload = {};
  if ("title" in body) {
    if (typeof body.title !== "string") {
      throw new Error("title must be a string");
    }
    payload.title = body.title as string;
  }

  if ("categoryId" in body) {
    const categoryId = body.categoryId;
    if (categoryId !== null && typeof categoryId !== "string") {
      throw new Error("categoryId must be null or a string");
    }
    payload.categoryId = categoryId as string | null | undefined;
  }

  if ("completed" in body) {
    if (typeof body.completed !== "boolean") {
      throw new Error("completed must be a boolean");
    }
    payload.completed = body.completed as boolean;
  }

  return payload;
};

@injectable()
@controller("/todos")
export class TodoController {
  constructor(
    @inject(TODO_TYPES.TodoService)
    private readonly todoService: TodoService,
    @inject(TYPES.RequestContext)
    private readonly requestContext: RequestContextManager
  ) {}

  @httpGet("/")
  public async list(_req: Request, res: Response): Promise<void> {
    const todos = this.todoService.list();
    res.json({ todos });
  }

  @httpPost("/")
  public async create(req: Request, res: Response): Promise<void> {
    try {
      const payload = parseCreatePayload(req);
      const todo = this.todoService.create(payload);
      this.requestContext.setMetadata("lastCreatedTodoId", todo.id);
      res.status(201).json({ todo });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Invalid payload"
      });
    }
  }

  @httpPatch("/:id")
  public async update(req: Request, res: Response): Promise<void> {
    const { id } = req.params;

    try {
      const payload = parseUpdatePayload(req);
      const updated = this.todoService.update(id, payload);

      if (!updated) {
        res.status(404).json({ error: "Todo not found" });
        return;
      }

      res.json({ todo: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Invalid payload"
      });
    }
  }

  @httpPatch("/:id/toggle")
  public async toggle(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const toggled = this.todoService.toggleComplete(id);

    if (!toggled) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }

    res.json({ todo: toggled });
  }
}
