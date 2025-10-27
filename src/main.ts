import "reflect-metadata";
import express from "express";
import {
  AppStateManager,
  RequestContextManager,
  RouterRegistrar,
  TYPES,
  createAppContainer
} from "./core/index.js";
import {
  CategoriesModule,
  SampleModule,
  TodosModule
} from "./modules/index.js";

const bootstrap = () => {
  const app = express();
  app.use(express.json());

  const container = createAppContainer(
    [SampleModule, TodosModule, CategoriesModule],
    {
      defaultScope: "Singleton",
      appStateConfig: {
        recentRequestLimit: 100
      }
    }
  );

  if (container.isBound(TYPES.Application)) {
    container.rebind(TYPES.Application).toConstantValue(app);
  } else {
    container.bind(TYPES.Application).toConstantValue(app);
  }

  const appState = container.get<AppStateManager>(TYPES.AppState);
  const requestContext = container.get<RequestContextManager>(
    TYPES.RequestContext
  );

  app.use(requestContext.middleware());

  appState.onMetricsChange((metrics) => {
    console.log(
      `[app-state] total=${metrics.requestCount} active=${metrics.activeRequests} lastId=${metrics.lastRequestId}`
    );
  });

  const registrar = new RouterRegistrar(container);
  registrar.register(app);

  const port = Number(process.env.PORT ?? 3000);

  app.listen(port, () => {
    console.log(`Server is listening on port http://localhost:${port}`);
  });

  return app;
};

bootstrap();
