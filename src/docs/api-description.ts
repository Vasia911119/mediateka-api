import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { z } from "zod";

export const API_DESCRIPTION_PATH = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);

// Only the main parts: the sync tests compare the rest with the code.
const documentSchema = z.looseObject({
  openapi: z.string(),
  info: z.looseObject({ title: z.string(), version: z.string() }),
  paths: z.record(z.string(), z.looseObject({})),
});

export type ApiDescription = {
  text: string;
  document: z.infer<typeof documentSchema>;
};

export function loadApiDescription(path: string): ApiDescription {
  try {
    const text = readFileSync(path, "utf8");
    const result = documentSchema.safeParse(parse(text));
    if (!result.success) {
      throw new Error(z.prettifyError(result.error));
    }
    return { text, document: result.data };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot load the API description from ${path}: ${reason}`, {
      cause: error,
    });
  }
}
