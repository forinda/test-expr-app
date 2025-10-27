import "reflect-metadata";
import { METADATA_KEYS } from "../metadataKeys.js";

export interface ControllerMetadata {
  basePath: string;
}

const normalizePath = (path: string): string => {
  if (!path) {
    return "";
  }

  if (path === "/") {
    return "";
  }

  return path.startsWith("/") ? path : `/${path}`;
};

export function controller(basePath = "/"): ClassDecorator {
  return (target) => {
    const normalized = normalizePath(basePath);
    const metadata: ControllerMetadata = {
      basePath: normalized
    };

    Reflect.defineMetadata(METADATA_KEYS.controller, metadata, target);
  };
}
