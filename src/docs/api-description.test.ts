import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { API_DESCRIPTION_PATH, loadApiDescription } from "./api-description.ts";

let dir = "";
let path = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "api-description-"));
  path = join(dir, "openapi.yaml");
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe("loadApiDescription", () => {
  it("loads the description of this API", () => {
    const { document } = loadApiDescription(API_DESCRIPTION_PATH);

    expect(document.info.title).toBe("Mediateka API");
  });

  it("reports a missing file", () => {
    expect(() => loadApiDescription(path)).toThrow(
      /Cannot load the API description from .*ENOENT/s,
    );
  });

  it("reports invalid YAML", () => {
    writeFileSync(path, "openapi: [3.1.0");

    expect(() => loadApiDescription(path)).toThrow(
      "Cannot load the API description from",
    );
  });

  it("reports a file without paths", () => {
    writeFileSync(path, "openapi: 3.1.0\ninfo: { title: API, version: 1.0.0 }");

    expect(() => loadApiDescription(path)).toThrow(
      /Cannot load the API description from .*paths/s,
    );
  });
});
