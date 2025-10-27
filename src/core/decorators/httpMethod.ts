import "reflect-metadata";
import { METADATA_KEYS, RouteDefinition, HttpMethod } from "../metadataKeys.js";

const normalizePath = (path: string): string => {
  if (!path) {
    return "";
  }

  return path.startsWith("/") ? path : `/${path}`;
};

function requestMapping(method: HttpMethod, path = "/"): MethodDecorator {
  return (target, propertyKey, descriptor) => {
    if (!descriptor || typeof descriptor.value !== "function") {
      throw new Error(`@http${method.toUpperCase()} can only decorate methods`);
    }

    const routes: RouteDefinition[] =
      Reflect.getMetadata(METADATA_KEYS.routes, target.constructor) ?? [];

    routes.push({
      httpMethod: method,
      path: normalizePath(path),
      key: propertyKey.toString()
    });

    Reflect.defineMetadata(METADATA_KEYS.routes, routes, target.constructor);
  };
}

export const httpGet = (path?: string) => requestMapping("get", path);
export const httpPost = (path?: string) => requestMapping("post", path);
export const httpPut = (path?: string) => requestMapping("put", path);
export const httpPatch = (path?: string) => requestMapping("patch", path);
export const httpDelete = (path?: string) => requestMapping("delete", path);
export const httpHead = (path?: string) => requestMapping("head", path);
export const httpOptions = (path?: string) => requestMapping("options", path);
