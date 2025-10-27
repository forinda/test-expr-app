import { Container, ContainerModule, interfaces } from "inversify";

export interface AppContainerOptions {
  defaultScope?: interfaces.DefaultScope;
  autoBindInjectable?: boolean;
  skipBaseClassChecks?: boolean;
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

  if (modules.length > 0) {
    container.load(...modules);
  }

  return container;
};
