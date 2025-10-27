import { injectable } from "inversify";
import { v4 as uuidv4 } from "uuid";

export interface Todo {
  id: string;
  title: string;
  completed: boolean;
  categoryId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateTodoPayload {
  title: string;
  categoryId?: string | null;
}

export interface UpdateTodoPayload {
  title?: string;
  categoryId?: string | null;
  completed?: boolean;
}

export interface TodoService {
  list(): Todo[];
  getById(id: string): Todo | undefined;
  create(payload: CreateTodoPayload): Todo;
  update(id: string, payload: UpdateTodoPayload): Todo | undefined;
  toggleComplete(id: string): Todo | undefined;
}

@injectable()
export class InMemoryTodoService implements TodoService {
  private readonly todos = new Map<string, Todo>();

  list(): Todo[] {
    return Array.from(this.todos.values());
  }

  getById(id: string): Todo | undefined {
    return this.todos.get(id);
  }

  create(payload: CreateTodoPayload): Todo {
    const now = Date.now();
    const todo: Todo = {
      id: uuidv4(),
      title: payload.title.trim(),
      completed: false,
      categoryId: payload.categoryId ?? null,
      createdAt: now,
      updatedAt: now
    };

    this.todos.set(todo.id, todo);
    return todo;
  }

  update(id: string, payload: UpdateTodoPayload): Todo | undefined {
    const existing = this.todos.get(id);
    if (!existing) {
      return undefined;
    }

    const next: Todo = {
      ...existing,
      title: payload.title ? payload.title.trim() : existing.title,
      categoryId:
        payload.categoryId === undefined
          ? existing.categoryId ?? null
          : payload.categoryId,
      completed:
        payload.completed === undefined ? existing.completed : payload.completed,
      updatedAt: Date.now()
    };

    this.todos.set(id, next);
    return next;
  }

  toggleComplete(id: string): Todo | undefined {
    const existing = this.todos.get(id);
    if (!existing) {
      return undefined;
    }

    const next: Todo = {
      ...existing,
      completed: !existing.completed,
      updatedAt: Date.now()
    };

    this.todos.set(id, next);
    return next;
  }
}
