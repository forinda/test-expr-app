import { inject, injectable } from "inversify";
import type { Application } from "express";
import type { Server } from "node:http";
import type { Container } from "inversify";
import { ref, type Ref, watch } from "../state/reactivity.js";
import { AppStateManager, AppStateShape } from "../state/appState.js";
import { TYPES, type Awaitable } from "../types.js";

export type PluginStatus = "registered" | "activating" | "active" | "deactivated" | "error";

export interface AppPluginMeta {
  name: string;
  version?: string;
  description?: string;
}

export interface PluginSnapshot {
  name: string;
  version?: string;
  description?: string;
  status: PluginStatus;
  state?: unknown;
  registeredAt: number;
  error?: string;
}

export class PluginStateRef<TState> {
  private readonly stateRef: Ref<TState>;

  constructor(initialState: TState) {
    this.stateRef = ref(initialState);
  }

  get value(): TState {
    return this.stateRef.value;
  }

  set value(next: TState) {
    this.stateRef.value = next;
  }

  public patch(partial: Partial<TState>): void {
    const current = this.stateRef.value;
    if (current && typeof current === "object") {
      this.stateRef.value = {
        ...(current as Record<string, unknown>),
        ...partial
      } as TState;
      return;
    }

    throw new Error("Cannot patch non-object plugin state");
  }

  public set(next: TState): void {
    this.stateRef.value = next;
  }

  public toRef(): Ref<TState> {
    return this.stateRef;
  }
}

export interface AppPluginContext<TState = unknown> {
  readonly container: Container;
  readonly appState: AppStateManager<AppStateShape>;
  readonly pluginManager: PluginManager;
  readonly state?: PluginStateRef<TState>;
}

export interface AppPluginRuntimeContext<TState = unknown>
  extends AppPluginContext<TState> {
  readonly app: Application;
  readonly server: Server;
}

export interface AppPluginLifecycle<TState = unknown> {
  onRegister?(context: AppPluginContext<TState>): Awaitable<void>;
  onActivate?(context: AppPluginRuntimeContext<TState>): Awaitable<void>;
  onDeactivate?(context: AppPluginRuntimeContext<TState>): Awaitable<void>;
  onDispose?(context: AppPluginContext<TState>): Awaitable<void>;
}

export interface AppPluginDefinition<TState = unknown> {
  meta: AppPluginMeta;
  createState?: () => PluginStateRef<TState>;
  setup: (context: AppPluginContext<TState>) => Awaitable<
    AppPluginLifecycle<TState> | void
  >;
}

interface RegisteredPlugin<TState = unknown> {
  meta: AppPluginMeta;
  state?: PluginStateRef<TState>;
  lifecycle?: AppPluginLifecycle<TState>;
  status: Ref<PluginStatus>;
  registeredAt: number;
  error?: Error;
}

@injectable()
export class PluginManager {
  private container: Container | null = null;
  private readonly plugins = ref<RegisteredPlugin[]>([]);

  constructor(
    @inject(TYPES.AppState)
    private readonly appState: AppStateManager<AppStateShape>
  ) {}

  public attachContainer(container: Container): void {
    this.container = container;
  }

  public async register<TState>(
    definition: AppPluginDefinition<TState>
  ): Promise<void> {
    if (!this.container) {
      throw new Error("PluginManager requires container before registering plugins");
    }

    if (
      this.plugins.value.some((plugin) => plugin.meta.name === definition.meta.name)
    ) {
      throw new Error(`Plugin '${definition.meta.name}' is already registered`);
    }

    const state = definition.createState?.();
    const record: RegisteredPlugin<TState> = {
      meta: definition.meta,
      state,
      status: ref<PluginStatus>("registered"),
      registeredAt: Date.now()
    };

    const context: AppPluginContext<TState> = {
      container: this.container,
      appState: this.appState,
      pluginManager: this,
      state
    };

    try {
      const lifecycle = await definition.setup(context);
      record.lifecycle = lifecycle ?? {};
      if (record.lifecycle?.onRegister) {
        await record.lifecycle.onRegister(context);
      }
      record.status.value = "registered";
    } catch (error) {
      record.status.value = "error";
      record.error = error instanceof Error ? error : new Error(String(error));
    } finally {
      this.plugins.value = [...this.plugins.value, record];
    }
  }

  public async activateAll(app: Application, server: Server): Promise<void> {
    if (!this.container) {
      throw new Error("PluginManager requires container before activating plugins");
    }

    for (const record of this.plugins.value) {
      if (record.status.value === "error") {
        continue;
      }

      record.status.value = "activating";

      try {
        await record.lifecycle?.onActivate?.({
          container: this.container,
          appState: this.appState,
          pluginManager: this,
          state: record.state,
          app,
          server
        });
        if (record.status.value === "activating") {
          record.status.value = "active";
        }
      } catch (error) {
        record.status.value = "error";
        record.error = error instanceof Error ? error : new Error(String(error));
      }
    }
  }

  public async deactivateAll(app: Application, server: Server): Promise<void> {
    if (!this.container) {
      return;
    }

    for (const record of this.plugins.value) {
      if (!record.lifecycle?.onDeactivate || record.status.value !== "active") {
        continue;
      }

      try {
        await record.lifecycle.onDeactivate({
          container: this.container,
          appState: this.appState,
          pluginManager: this,
          state: record.state,
          app,
          server
        });
        record.status.value = "deactivated";
      } catch (error) {
        record.status.value = "error";
        record.error = error instanceof Error ? error : new Error(String(error));
      }
    }
  }

  public async dispose(): Promise<void> {
    if (!this.container) {
      return;
    }

    for (const record of this.plugins.value) {
      if (!record.lifecycle?.onDispose) {
        continue;
      }

      try {
        await record.lifecycle.onDispose({
          container: this.container,
          appState: this.appState,
          pluginManager: this,
          state: record.state
        });
      } catch (error) {
        record.error = error instanceof Error ? error : new Error(String(error));
      }
    }
  }

  public getPluginState<TState>(name: string): PluginStateRef<TState> | undefined {
    const record = this.plugins.value.find(
      (plugin) => plugin.meta.name === name
    );
    return record?.state as PluginStateRef<TState> | undefined;
  }

  public setStatus(name: string, status: PluginStatus): void {
    const record = this.plugins.value.find(
      (plugin) => plugin.meta.name === name
    );

    if (record) {
      record.status.value = status;
    }
  }

  public getPluginsSnapshot(): PluginSnapshot[] {
    return this.plugins.value.map((record) => ({
      name: record.meta.name,
      version: record.meta.version,
      description: record.meta.description,
      status: record.status.value,
      state: record.state?.value,
      registeredAt: record.registeredAt,
      error: record.error?.message
    }));
  }

  public onPluginsChange(
    callback: (snapshot: PluginSnapshot[], previous: PluginSnapshot[]) => void
  ): () => void {
    let previousSnapshot = this.getPluginsSnapshot();

    return watch(
      () => this.getPluginsSnapshot(),
      (next) => {
        callback(next, previousSnapshot);
        previousSnapshot = next;
      }
    );
  }
}
