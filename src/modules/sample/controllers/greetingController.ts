import type { Request, Response } from "express";
import { inject, injectable } from "inversify";
import {
  RequestContextManager,
  TYPES,
  controller,
  httpGet
} from "../../../core/index.js";
import { SAMPLE_TYPES } from "../types.js";
import type { GreetingService } from "../services/greetingService.js";
import type { AppStateManager, AppStateShape } from "../../../core/state/appState.js";

@injectable()
@controller("/greetings")
export class GreetingController {
  constructor(
    @inject(SAMPLE_TYPES.GreetingService)
    private readonly greetingService: GreetingService,
    @inject(TYPES.RequestContext)
    private readonly requestContext: RequestContextManager,
    @inject(TYPES.AppState)
    private readonly appState: AppStateManager<AppStateShape>
  ) {}

  @httpGet("/")
  public async index(req: Request, res: Response): Promise<void> {
    const name =
      typeof req.query.name === "string" ? (req.query.name as string) : undefined;

    res.json({
      message: this.greetingService.getGreeting(name),
      requestId: this.requestContext.getCurrent()?.id ?? null
    });
  }

  @httpGet("/metrics")
  public async metrics(_req: Request, res: Response): Promise<void> {
    res.json({
      metrics: this.appState.state.metrics,
      recentRequests: this.appState.state.recentRequests
    });
  }
}
