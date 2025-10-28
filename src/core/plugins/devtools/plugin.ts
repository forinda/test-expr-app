import express from "express";
import { fileURLToPath } from "node:url";
import {
  AppPluginDefinition,
  PluginStateRef
} from "../pluginManager.js";
import { TYPES } from "../../types.js";
import { DevtoolsStateGateway } from "./stateGateway.js";
import type { AddressInfo } from "node:net";

export interface DevtoolsPluginState {
  connections: number;
  lastEventAt: number | null;
  enabled: boolean;
}

export interface DevtoolsPluginOptions {
  mountPath?: string;
  enabled?: boolean;
  uiDirectory?: string;
  version?: string;
}

const resolveDefaultUiDirectory = (): string => {
  const url = new URL("../../../public/devtools", import.meta.url);
  return fileURLToPath(url);
};

export const createDevtoolsPlugin = (
  options: DevtoolsPluginOptions = {}
): AppPluginDefinition<DevtoolsPluginState> => {
  const mountPath = options.mountPath ?? "/_internal/devtools/ui";
  const version = options.version ?? "0.1.0";
  const uiDirectory = options.uiDirectory ?? resolveDefaultUiDirectory();

  return {
    meta: {
      name: "devtools",
      version,
      description: "Websocket-based inspector for application state and plugins"
    },
    createState: () =>
      new PluginStateRef<DevtoolsPluginState>({
        connections: 0,
        lastEventAt: null,
        enabled: false
      }),
    setup: ({ container, state, pluginManager }) => {
      const gateway = container.get<DevtoolsStateGateway>(TYPES.DevtoolsGateway);
      const connectionListener = (count: number) => {
        state?.patch({
          connections: count,
          lastEventAt: Date.now()
        });
      };

      const messageListener = () => {
        state?.patch({
          lastEventAt: Date.now()
        });
      };

      return {
        async onActivate({ app, server }) {
          const enabled =
            options.enabled ??
            (process.env.EXP_APP_DEVTOOLS === "true" ||
              process.env.NODE_ENV !== "production");

          if (!enabled) {
            if (state) {
              state.patch({ enabled: false });
            }
            pluginManager.setStatus("devtools", "deactivated");
            return;
          }

          if (state) {
            state.patch({ enabled: true });
          }

          app.use(
            mountPath,
            express.static(uiDirectory, {
              index: "index.html",
              fallthrough: true,
              redirect: false
            })
          );

          gateway.on("connections", connectionListener);
          gateway.on("message", messageListener);
          gateway.start(server);

          const address = server.address() as AddressInfo | null;
          const port =
            typeof address === "object" && address !== null
              ? address.port
              : Number(process.env.PORT ?? 3000);

          console.log(
            "[devtools] WebSocket available at ws://localhost:%s/_internal/devtools",
            port
          );
          console.log(
            "[devtools] UI available at http://localhost:%s%s",
            port,
            mountPath
          );
        },
        async onDeactivate() {
          gateway.stop();
          gateway.off("connections", connectionListener);
          gateway.off("message", messageListener);
          if (state) {
            state.patch({ enabled: false, connections: 0 });
          }
          pluginManager.setStatus("devtools", "deactivated");
        },
        async onDispose() {
          gateway.off("connections", connectionListener);
          gateway.off("message", messageListener);
          gateway.stop();
          pluginManager.setStatus("devtools", "deactivated");
        }
      };
    }
  };
};
