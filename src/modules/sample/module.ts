import { ContainerModule } from "inversify";
import { TYPES } from "../../core/types.js";
import { SAMPLE_TYPES } from "./types.js";
import { GreetingServiceImpl } from "./services/greetingService.js";
import { GreetingController } from "./controllers/greetingController.js";

export const SampleModule = new ContainerModule((bind) => {
  bind(SAMPLE_TYPES.GreetingService).to(GreetingServiceImpl).inSingletonScope();
  bind(TYPES.Controller).to(GreetingController).inSingletonScope();
});
