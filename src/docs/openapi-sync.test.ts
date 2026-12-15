import type { Router } from "express";
import { describe, expect, it } from "vitest";
import { z, type ZodType } from "zod";
import { app } from "../app.ts";
import type { Schemas } from "../middleware/validate.ts";
import { API_DESCRIPTION_PATH, loadApiDescription } from "./api-description.ts";

type Json = Record<string, unknown>;

type Input = {
  body: { required: boolean; schema: Json } | undefined;
  query: Json | undefined;
  params: Json | undefined;
  // The code has no validated headers or cookies, so the description of an
  // input must not have them. The session cookie is in `security`.
  header?: Json | undefined;
  cookie?: Json | undefined;
};

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

// Keys that explain a field but do not limit its value.
const ANNOTATIONS = ["$schema", "title", "description", "example", "examples"];

const { document } = loadApiDescription(API_DESCRIPTION_PATH);

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asObject(value: unknown): Json {
  if (!isObject(value)) {
    throw new Error(`Expected an object, got ${JSON.stringify(value)}`);
  }
  return value;
}

function resolve(value: unknown): Json {
  const { $ref: ref, ...siblings } = asObject(value);
  if (typeof ref !== "string") {
    return asObject(value);
  }
  const keys = ref.replace(/^#\//, "").split("/");
  const target = keys.reduce<unknown>(
    (node, key) => asObject(node)[key],
    document,
  );
  // OpenAPI 3.1 also applies the keys next to a `$ref`.
  return { ...resolve(target), ...siblings };
}

// One form for a schema from Zod and from the description.
function normalize(value: unknown): Json {
  const schema = { ...resolve(value) };
  for (const key of ANNOTATIONS) {
    delete schema[key];
  }
  // Zod details that the description leaves out: the regular expression behind
  // `format: email`, and the safe integer limit that Zod adds to every integer.
  if (schema["format"] === "email") {
    delete schema["pattern"];
  }
  if (schema["maximum"] === Number.MAX_SAFE_INTEGER) {
    delete schema["maximum"];
  }
  if (Array.isArray(schema["enum"])) {
    schema["enum"] = schema["enum"].map(String).sort();
  }
  if (isObject(schema["properties"])) {
    schema["properties"] = Object.fromEntries(
      Object.entries(schema["properties"]).map(([name, property]) => [
        name,
        normalize(property),
      ]),
    );
    const required = Array.isArray(schema["required"])
      ? schema["required"]
      : [];
    schema["required"] = required.map(String).sort();
  }
  return schema;
}

function isValidator(handle: unknown): handle is { schemas: Schemas } {
  return typeof handle === "function" && "schemas" in handle;
}

function codeInput({ body, query, params }: Schemas): Input {
  const convert = (schema: ZodType) =>
    normalize(z.toJSONSchema(schema, { io: "input" }));
  return {
    body: body && {
      required: !body.safeParse(undefined).success,
      schema: convert(body),
    },
    query: query && convert(query),
    params: params && convert(params),
  };
}

type ListedRoute = { path: string | RegExp; router?: Router };

// `listRoutes` is in the `router` package but not in `@types/express`.
function hasListRoutes(
  router: unknown,
): router is { listRoutes(): ListedRoute[] } {
  return typeof router === "function" && "listRoutes" in router;
}

function joinPath(prefix: string, path: unknown): string {
  if (typeof path !== "string") {
    throw new Error(`Unsupported route path: ${String(path)}`);
  }
  return path === "/" ? prefix : `${prefix}${path}`;
}

function mountedRouters(router: Router, prefix: string): [string, Router][] {
  if (!hasListRoutes(router)) {
    throw new Error("The router cannot list its routes");
  }
  return router
    .listRoutes()
    .flatMap(({ path, router: mounted }): [string, Router][] =>
      mounted ? [[joinPath(prefix, path), mounted]] : [],
    );
}

function routesOf(router: Router, prefix: string): [string, Input][] {
  const own = router.stack.flatMap(({ route }) => {
    if (!route) {
      return [];
    }
    const path = joinPath(prefix, route.path).replace(/:(\w+)/g, "{$1}");
    const schemas: Schemas = {};
    for (const { handle } of route.stack) {
      if (isValidator(handle)) {
        Object.assign(schemas, handle.schemas);
      }
    }
    const methods = new Set(route.stack.map(({ method }) => method));
    return [...methods].map((method): [string, Input] => [
      `${method.toUpperCase()} ${path}`,
      codeInput(schemas),
    ]);
  });
  const nested = mountedRouters(router, prefix)
    .filter(([path]) => path !== "/docs")
    .flatMap(([path, mounted]) => routesOf(mounted, path));
  return [...own, ...nested];
}

function parametersInput(
  parameters: Json[],
  location: string,
): Json | undefined {
  const matching = parameters.filter((item) => item["in"] === location);
  if (matching.length === 0) {
    return undefined;
  }
  return normalize({
    type: "object",
    properties: Object.fromEntries(
      matching.map((item) => [String(item["name"]), item["schema"]]),
    ),
    required: matching
      .filter((item) => item["required"] === true)
      .map((item) => item["name"]),
  });
}

function bodyInput(operation: Json): Input["body"] {
  if (operation["requestBody"] === undefined) {
    return undefined;
  }
  const body = resolve(operation["requestBody"]);
  const content = asObject(body["content"]);
  return {
    required: body["required"] === true,
    schema: normalize(asObject(content["application/json"])["schema"]),
  };
}

function parametersOf(node: Json): Json[] {
  const parameters = node["parameters"];
  return Array.isArray(parameters) ? parameters.map(resolve) : [];
}

function describedEndpoints(): Map<string, Input> {
  const entries = Object.entries(document.paths).flatMap(([path, item]) =>
    Object.entries(item)
      .filter(([method]) => METHODS.includes(method))
      .map(([method, value]): [string, Input] => {
        const operation = asObject(value);
        const parameters = [...parametersOf(item), ...parametersOf(operation)];
        return [
          `${method.toUpperCase()} ${path}`,
          {
            body: bodyInput(operation),
            query: parametersInput(parameters, "query"),
            params: parametersInput(parameters, "path"),
            header: parametersInput(parameters, "header"),
            cookie: parametersInput(parameters, "cookie"),
          },
        ];
      }),
  );
  return new Map(entries);
}

describe("docs/openapi.yaml", () => {
  const code = new Map(routesOf(app.router, ""));
  const described = describedEndpoints();

  it("describes the same endpoints as the code", () => {
    expect(code.size).toBeGreaterThan(0);
    expect([...described.keys()].sort()).toEqual([...code.keys()].sort());
  });

  it.each([...code.keys()])("describes the input of %s", (endpoint) => {
    expect(described.get(endpoint)).toEqual(code.get(endpoint));
  });
});
