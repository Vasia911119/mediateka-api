import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { API_DESCRIPTION_PATH, loadApiDescription } from "./api-description.ts";

// Loaded on import, so that the server does not start without a description.
const { text, document } = loadApiDescription(API_DESCRIPTION_PATH);

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.type("application/yaml").send(text);
});
docsRouter.use(swaggerUi.serve);
docsRouter.get(
  "/",
  swaggerUi.setup(document, {
    customSiteTitle: "Mediateka API",
    // Keep the page from calling the public validator of swagger.io.
    swaggerOptions: { validatorUrl: null },
  }),
);
