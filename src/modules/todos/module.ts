import { ContainerModule } from "inversify";
import { TYPES } from "../../core/types.js";
import { TODO_TYPES } from "./types.js";
import { InMemoryTodoService } from "./services/todoService.js";
import { TodoController } from "./controllers/todoController.js";

export const TodosModule = new ContainerModule((bind) => {
  bind(TODO_TYPES.TodoService).to(InMemoryTodoService).inSingletonScope();
  bind(TYPES.Controller).to(TodoController).inSingletonScope();
});
