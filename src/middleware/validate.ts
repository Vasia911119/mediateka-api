import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

export type Schemas = {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
};

export function validate(schemas: Schemas) {
  const handler = (req: Request, res: Response, next: NextFunction): void => {
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    if (schemas.query) {
      res.locals["query"] = schemas.query.parse(req.query);
    }
    if (schemas.params) {
      res.locals["params"] = schemas.params.parse(req.params);
    }
    next();
  };
  // The API description test reads the schemas of each route.
  return Object.assign(handler, { schemas });
}
