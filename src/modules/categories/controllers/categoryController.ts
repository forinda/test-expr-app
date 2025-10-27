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
import { CATEGORY_TYPES } from "../types.js";
import type {
  CategoryService,
  CreateCategoryPayload,
  UpdateCategoryPayload
} from "../services/categoryService.js";

const parseCreatePayload = (req: Request): CreateCategoryPayload => {
  const { name, description } = req.body ?? {};

  if (typeof name !== "string" || name.trim().length === 0) {
    throw new Error("name is required");
  }

  if (
    description !== undefined &&
    description !== null &&
    typeof description !== "string"
  ) {
    throw new Error("description must be a string when provided");
  }

  return {
    name,
    description: description ?? null
  };
};

const parseUpdatePayload = (req: Request): UpdateCategoryPayload => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const payload: UpdateCategoryPayload = {};

  if ("name" in body) {
    if (typeof body.name !== "string") {
      throw new Error("name must be a string");
    }
    payload.name = body.name as string;
  }

  if ("description" in body) {
    const description = body.description;
    if (description !== null && typeof description !== "string") {
      throw new Error("description must be null or a string");
    }
    payload.description = description as string | null | undefined;
  }

  return payload;
};

@injectable()
@controller("/categories")
export class CategoryController {
  constructor(
    @inject(CATEGORY_TYPES.CategoryService)
    private readonly categoryService: CategoryService,
    @inject(TYPES.RequestContext)
    private readonly requestContext: RequestContextManager
  ) {}

  @httpGet("/")
  public async list(_req: Request, res: Response): Promise<void> {
    res.json({ categories: this.categoryService.list() });
  }

  @httpPost("/")
  public async create(req: Request, res: Response): Promise<void> {
    try {
      const payload = parseCreatePayload(req);
      const category = this.categoryService.create(payload);
      this.requestContext.setMetadata("lastCreatedCategoryId", category.id);
      res.status(201).json({ category });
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
      const updated = this.categoryService.update(id, payload);

      if (!updated) {
        res.status(404).json({ error: "Category not found" });
        return;
      }

      res.json({ category: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Invalid payload"
      });
    }
  }
}
