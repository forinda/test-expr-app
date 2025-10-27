export const TYPES = {
  Application: Symbol.for("Application"),
  Controller: Symbol.for("Controller"),
  RouterRegistrar: Symbol.for("RouterRegistrar")
} as const;

export type ServiceIdentifier<T> = keyof typeof TYPES extends never
  ? never
  : (typeof TYPES)[keyof typeof TYPES];
