import { injectable } from "inversify";
import { computed, reactive, watch } from "./reactivity.js";

export interface RequestRecord {
  id: string;
  method: string;
  url: string;
  startedAt: number;
  finishedAt?: number;
  statusCode?: number;
  durationMs?: number;
}

export interface AppMetricsState {
  startedAt: number;
  requestCount: number;
  activeRequests: number;
  lastRequestId: string | null;
}

export interface AppStateShape {
  metrics: AppMetricsState;
  recentRequests: RequestRecord[];
}

export interface AppStateConfig<TState extends object> {
  initialState?: Partial<TState>;
  recentRequestLimit?: number;
}

const defaultState = (): AppStateShape => ({
  metrics: {
    startedAt: Date.now(),
    requestCount: 0,
    activeRequests: 0,
    lastRequestId: null
  },
  recentRequests: []
});

const deepClone = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value)) as T;

@injectable()
export class AppStateManager<TState extends AppStateShape = AppStateShape> {
  public readonly state: TState;
  private readonly recentRequestLimit: number;

  constructor(config?: AppStateConfig<TState>) {
    const baseState = defaultState();
    const mergedState = {
      ...baseState,
      ...(config?.initialState as Partial<AppStateShape>)
    } as TState;

    this.state = reactive(mergedState);
    this.recentRequestLimit = config?.recentRequestLimit ?? 50;
  }

  public snapshot(): TState {
    return deepClone(this.state);
  }

  public update(mutator: (state: TState) => void): void {
    mutator(this.state);
  }

  public onMetricsChange(
    callback: (metrics: TState["metrics"], previous: TState["metrics"]) => void
  ): () => void {
    let previousSnapshot = deepClone(this.state.metrics);

    return watch(
      () => deepClone(this.state.metrics),
      (next) => {
        callback(next, previousSnapshot);
        previousSnapshot = deepClone(next);
      }
    );
  }

  public onStateChange(
    callback: (state: TState, previous: TState) => void
  ): () => void {
    let previousSnapshot = this.snapshot();

    return watch(() => this.snapshot(), (next, prev) => {
      const previous = prev ?? previousSnapshot;
      callback(next, previous);
      previousSnapshot = next;
    });
  }

  public addRequestRecord(record: RequestRecord): void {
    this.state.recentRequests.unshift(record);

    if (this.state.recentRequests.length > this.recentRequestLimit) {
      this.state.recentRequests.length = this.recentRequestLimit;
    }
  }

  public updateRequestRecord(
    id: string,
    updater: (record: RequestRecord) => void
  ): void {
    const record = this.state.recentRequests.find((entry) => entry.id === id);
    if (record) {
      updater(record);
    }
  }

  public select<TSelected>(selector: () => TSelected): TSelected {
    const result = computed(selector);
    return result.value;
  }
}
