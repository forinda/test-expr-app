import { Container, ContainerModule, interfaces } from "inversify";
import { DevtoolsStateGateway } from "../plugins/devtools/stateGateway.js";
import { PluginManager } from "../plugins/pluginManager.js";
import {
  AppStateConfig,
  AppStateManager,
  AppStateShape
} from "../state/appState.js";
import { RequestContextManager } from "../http/requestContext.js";
import { TYPES } from "../types.js";

export interface AppContainerOptions {
  defaultScope?: interfaces.DefaultScope;
  autoBindInjectable?: boolean;
  skipBaseClassChecks?: boolean;
  appStateConfig?: AppStateConfig<AppStateShape>;
}

export const createAppContainer = (
  modules: ContainerModule[] = [],
  options: AppContainerOptions = {}
): Container => {
  const container = new Container({
    defaultScope: options.defaultScope ?? "Transient",
    autoBindInjectable: options.autoBindInjectable ?? false,
    skipBaseClassChecks: options.skipBaseClassChecks ?? true
  });

  const appStateManager = new AppStateManager(options.appStateConfig);
  container
    .bind<AppStateManager<AppStateShape>>(TYPES.AppState)
    .toConstantValue(appStateManager);

  container
    .bind<AppStateManager<AppStateShape>>(AppStateManager)
    .toConstantValue(appStateManager);

  container
    .bind<RequestContextManager>(TYPES.RequestContext)
    .to(RequestContextManager)
    .inSingletonScope();

  container
    .bind<PluginManager>(TYPES.PluginManager)
    .to(PluginManager)
    .inSingletonScope();

  container
    .bind<DevtoolsStateGateway>(TYPES.DevtoolsGateway)
    .to(DevtoolsStateGateway)
    .inSingletonScope();

  if (modules.length > 0) {
    container.load(...modules);
  }

  const pluginManager = container.get<PluginManager>(TYPES.PluginManager);
  pluginManager.attachContainer(container);

  return container;
};
