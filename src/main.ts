import "reflect-metadata";
import express from "express";
import { createAppContainer, RouterRegistrar } from "./core/index.js";
import { SampleModule } from "./modules/sample/index.js";

const bootstrap = () => {
  const app = express();
  app.use(express.json());

  const container = createAppContainer([SampleModule], {
    defaultScope: "Singleton"
  });

  const registrar = new RouterRegistrar(container);
  registrar.register(app);

  const port = Number(process.env.PORT ?? 3000);

  app.listen(port, () => {
    console.log(`Server is listening on port ${port}`);
  });

  return app;
};

bootstrap();
