import type { Request, Response } from "express";
import { inject, injectable } from "inversify";
import { controller, httpGet } from "../../../core/index.js";
import { SAMPLE_TYPES } from "../types.js";
import type { GreetingService } from "../services/greetingService.js";

@injectable()
@controller("/greetings")
export class GreetingController {
  constructor(
    @inject(SAMPLE_TYPES.GreetingService)
    private readonly greetingService: GreetingService
  ) {}

  @httpGet("/")
  public async index(req: Request, res: Response): Promise<void> {
    const name =
      typeof req.query.name === "string" ? (req.query.name as string) : undefined;

    res.json({
      message: this.greetingService.getGreeting(name)
    });
  }
}
