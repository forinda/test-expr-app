import "reflect-metadata";
import express, { Application, RequestHandler } from "express";
import { interfaces } from "inversify";
import { TYPES } from "../types.js";
import { METADATA_KEYS, RouteDefinition } from "../metadataKeys.js";

type ControllerInstance = Record<string, unknown>;

const ensureRequestHandler = (
  instance: ControllerInstance,
  key: string
): RequestHandler => {
  const handler = instance[key];

  if (typeof handler !== "function") {
    throw new Error(
      `Controller method "${key}" is not a function on ${instance.constructor.name}`
    );
  }

  const bound = handler.bind(instance);

  const safeHandler: RequestHandler = async (req, res, next) => {
    try {
      const result = bound(req, res, next);
      await Promise.resolve(result);
    } catch (error) {
      next(error);
    }
  };

  return safeHandler;
};

const combinePaths = (basePath: string, routePath: string): string => {
  const base = basePath === "" ? "" : basePath.replace(/\/$/, "");
  const route = routePath === "" ? "" : routePath;
  const full = `${base}${route}`;
  return full === "" ? "/" : full;
};

export class RouterRegistrar {
  constructor(private readonly container: interfaces.Container) {}

  public register(app: Application): void {
    const controllers = this.resolveControllers();

    controllers.forEach((controller) => {
      const constructor = controller.constructor as interfaces.Newable<unknown>;
      const controllerMetadata = Reflect.getMetadata(
        METADATA_KEYS.controller,
        constructor
      );

      if (!controllerMetadata) {
        throw new Error(
          `Controller ${constructor.name} is missing @controller decorator`
        );
      }

      const routes: RouteDefinition[] =
        Reflect.getMetadata(METADATA_KEYS.routes, constructor) ?? [];

      routes.forEach((route) => {
        const handler = ensureRequestHandler(controller, route.key);
        const fullPath = combinePaths(controllerMetadata.basePath, route.path);
        const methodInvoker = app as unknown as Record<
          RouteDefinition["httpMethod"],
          (path: string, ...handlers: RequestHandler[]) => Application
        >;
        const register = methodInvoker[route.httpMethod];

        if (typeof register !== "function") {
          throw new Error(
            `HTTP method "${route.httpMethod}" is not supported by Express application`
          );
        }

        register.call(app, fullPath, handler);
      });
    });
  }

  private resolveControllers(): ControllerInstance[] {
    if (!this.container.isBound(TYPES.Controller)) {
      return [];
    }

    return this.container.getAll<ControllerInstance>(TYPES.Controller);
  }
}
