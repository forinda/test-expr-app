export const TYPES = {
  Application: Symbol.for("Application"),
  Controller: Symbol.for("Controller"),
  RouterRegistrar: Symbol.for("RouterRegistrar"),
  AppState: Symbol.for("AppState"),
  RequestContext: Symbol.for("RequestContext")
} as const;

export type Awaitable<T> = T | Promise<T>;
