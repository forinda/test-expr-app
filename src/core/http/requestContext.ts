import { AsyncLocalStorage } from "node:async_hooks";
import type { Request, Response, NextFunction, RequestHandler } from "express";
import { inject, injectable } from "inversify";
import { v4 as uuidv4 } from "uuid";
import { AppStateManager, AppStateShape, RequestRecord } from "../state/appState.js";
import { TYPES } from "../types.js";

export interface RequestContext {
  id: string;
  startedAt: number;
  request: Request;
  response: Response;
  metadata: Record<string, unknown>;
}

@injectable()
export class RequestContextManager {
  private readonly storage = new AsyncLocalStorage<RequestContext>();

  constructor(
    @inject(TYPES.AppState)
    private readonly appState: AppStateManager<AppStateShape>
  ) {}

  public middleware(): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      const requestId = uuidv4();
      const startedAt = Date.now();

      const context: RequestContext = {
        id: requestId,
        startedAt,
        request: req,
        response: res,
        metadata: {}
      };

      this.storage.run(context, () => {
        this.onRequestStart(context);
        res.setHeader("X-Request-Id", requestId);

        res.once("finish", () => {
          this.onRequestFinish(context);
        });

        next();
      });
    };
  }

  public getCurrent(): RequestContext | undefined {
    return this.storage.getStore();
  }

  public setMetadata(key: string, value: unknown): void {
    const context = this.storage.getStore();
    if (!context) {
      return;
    }

    context.metadata[key] = value;
  }

  private onRequestStart(context: RequestContext): void {
    this.appState.update((state) => {
      state.metrics.requestCount += 1;
      state.metrics.activeRequests += 1;
      state.metrics.lastRequestId = context.id;

      const record: RequestRecord = {
        id: context.id,
        method: context.request.method,
        url: context.request.originalUrl ?? context.request.url,
        startedAt: context.startedAt
      };

      this.appState.addRequestRecord(record);
    });
  }

  private onRequestFinish(context: RequestContext): void {
    const finishedAt = Date.now();
    const durationMs = finishedAt - context.startedAt;

    this.appState.update((state) => {
      state.metrics.activeRequests = Math.max(
        0,
        state.metrics.activeRequests - 1
      );
      this.appState.updateRequestRecord(context.id, (record) => {
        record.finishedAt = finishedAt;
        record.durationMs = durationMs;
        record.statusCode = context.response.statusCode;
      });
    });
  }
}
