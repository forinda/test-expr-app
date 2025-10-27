import { injectable } from "inversify";
import { v4 as uuidv4 } from "uuid";

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateCategoryPayload {
  name: string;
  description?: string | null;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string | null;
}

export interface CategoryService {
  list(): Category[];
  getById(id: string): Category | undefined;
  create(payload: CreateCategoryPayload): Category;
  update(id: string, payload: UpdateCategoryPayload): Category | undefined;
}

@injectable()
export class InMemoryCategoryService implements CategoryService {
  private readonly categories = new Map<string, Category>();

  list(): Category[] {
    return Array.from(this.categories.values());
  }

  getById(id: string): Category | undefined {
    return this.categories.get(id);
  }

  create(payload: CreateCategoryPayload): Category {
    const now = Date.now();
    const category: Category = {
      id: uuidv4(),
      name: payload.name.trim(),
      description:
        payload.description === undefined ? null : payload.description,
      createdAt: now,
      updatedAt: now
    };

    this.categories.set(category.id, category);
    return category;
  }

  update(id: string, payload: UpdateCategoryPayload): Category | undefined {
    const existing = this.categories.get(id);
    if (!existing) {
      return undefined;
    }

    const next: Category = {
      ...existing,
      name: payload.name ? payload.name.trim() : existing.name,
      description:
        payload.description === undefined ? existing.description : payload.description,
      updatedAt: Date.now()
    };

    this.categories.set(id, next);
    return next;
  }
}
