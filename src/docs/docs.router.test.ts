import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { API_DESCRIPTION_PATH } from "./api-description.ts";

describe("GET /docs", () => {
  it("opens the page without a session", async () => {
    const res = await request(app).get("/docs").redirects(1);

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("swagger-ui-bundle.js");
  });

  it("loads its scripts and styles only from this server", async () => {
    const page = await request(app).get("/docs/");
    const urls = [...page.text.matchAll(/(?:src|href)="([^"]+)"/g)].map(
      (match) => match[1] ?? "",
    );

    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url).toMatch(/^\.\//);
      const res = await request(app).get(`/docs/${url.slice(2)}`);
      expect(res.status, url).toBe(200);
    }
  });

  it("turns off the external validator", async () => {
    const res = await request(app).get("/docs/swagger-ui-init.js");

    expect(res.text).toMatch(/"validatorUrl":\s*null/);
  });

  it("returns 404 for an unknown address", async () => {
    const res = await request(app).get("/docs/unknown");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});

describe("GET /docs/openapi.yaml", () => {
  it("returns the description file without a session", async () => {
    const res = await request(app).get("/docs/openapi.yaml").buffer(true);

    expect(res.status).toBe(200);
    expect(res.type).toBe("application/yaml");
    expect(res.text).toBe(readFileSync(API_DESCRIPTION_PATH, "utf8"));
  });
});
