export const TYPES = {
  Application: Symbol.for("Application"),
  Controller: Symbol.for("Controller"),
  RouterRegistrar: Symbol.for("RouterRegistrar"),
  AppState: Symbol.for("AppState"),
  RequestContext: Symbol.for("RequestContext"),
  DevtoolsGateway: Symbol.for("DevtoolsGateway"),
  PluginManager: Symbol.for("PluginManager")
} as const;

export type Awaitable<T> = T | Promise<T>;
