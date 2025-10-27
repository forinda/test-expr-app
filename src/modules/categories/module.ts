import { ContainerModule } from "inversify";
import { TYPES } from "../../core/types.js";
import { CATEGORY_TYPES } from "./types.js";
import { InMemoryCategoryService } from "./services/categoryService.js";
import { CategoryController } from "./controllers/categoryController.js";

export const CategoriesModule = new ContainerModule((bind) => {
  bind(CATEGORY_TYPES.CategoryService)
    .to(InMemoryCategoryService)
    .inSingletonScope();
  bind(TYPES.Controller).to(CategoryController).inSingletonScope();
});
