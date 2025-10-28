import { EventEmitter } from "node:events";
import { inject, injectable } from "inversify";
import type { Server } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import {
  AppStateManager,
  AppStateShape
} from "../../state/appState.js";
import { PluginManager } from "../pluginManager.js";
import { TYPES } from "../../types.js";

interface DevtoolsEnvelope<TData = unknown> {
  type: string;
  data: TData;
  timestamp: number;
}

@injectable()
export class DevtoolsStateGateway extends EventEmitter {
  private wss: WebSocketServer | null = null;
  private unsubscribers: Array<() => void> = [];
  private connectionCount = 0;

  constructor(
    @inject(TYPES.AppState)
    private readonly appState: AppStateManager<AppStateShape>,
    @inject(TYPES.PluginManager)
    private readonly pluginManager: PluginManager
  ) {
    super();
  }

  public start(server: Server): void {
    if (this.wss) {
      return;
    }

    this.wss = new WebSocketServer({
      server,
      path: "/_internal/devtools"
    });

    this.wss.on("connection", (socket) => {
      this.connectionCount += 1;
      this.emit("connections", this.connectionCount);

      socket.on("close", () => {
        this.connectionCount = Math.max(0, this.connectionCount - 1);
        this.emit("connections", this.connectionCount);
      });

      this.send(socket, {
        type: "devtools/welcome",
        data: {
          state: this.appState.snapshot(),
          plugins: this.pluginManager.getPluginsSnapshot()
        },
        timestamp: Date.now()
      });

      socket.on("message", (buffer) => {
        this.handleMessage(socket, buffer.toString());
        this.emit("message");
      });
    });

    this.unsubscribers.push(
      this.appState.onStateChange((state) => {
        this.broadcast({
          type: "state/update",
          data: state,
          timestamp: Date.now()
        });
      })
    );

    this.unsubscribers.push(
      this.pluginManager.onPluginsChange((plugins) => {
        this.broadcast({
          type: "devtools/plugins",
          data: plugins,
          timestamp: Date.now()
        });
      })
    );

    server.once("close", () => {
      this.stop();
    });
  }

  public stop(): void {
    this.unsubscribers.forEach((dispose) => dispose());
    this.unsubscribers = [];

    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.close(1001, "server_shutdown");
        }
      });
      this.wss.close();
      this.wss = null;
    }

    if (this.connectionCount !== 0) {
      this.connectionCount = 0;
      this.emit("connections", this.connectionCount);
    }
  }

  private handleMessage(socket: WebSocket, raw: string): void {
    try {
      const message = JSON.parse(raw) as DevtoolsEnvelope;
      if (message.type === "state/request") {
        this.send(socket, {
          type: "state/snapshot",
          data: this.appState.snapshot(),
          timestamp: Date.now()
        });
      }
    } catch (error) {
      this.send(socket, {
        type: "devtools/error",
        data: {
          message:
            error instanceof Error ? error.message : "Unable to process message"
        },
        timestamp: Date.now()
      });
    }
  }

  private broadcast<TData>(payload: DevtoolsEnvelope<TData>): void {
    if (!this.wss) {
      return;
    }

    const serialized = JSON.stringify(payload);
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    });
  }

  private send<TData>(socket: WebSocket, payload: DevtoolsEnvelope<TData>): void {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }

  public getConnectionCount(): number {
    return this.connectionCount;
  }
}
