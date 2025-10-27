export const METADATA_KEYS = {
  controller: Symbol.for("inversify:controller"),
  routes: Symbol.for("inversify:controller:routes")
} as const;

export type HttpMethod =
  | "get"
  | "post"
  | "put"
  | "patch"
  | "delete"
  | "head"
  | "options";

export interface RouteDefinition {
  httpMethod: HttpMethod;
  path: string;
  key: string;
}
