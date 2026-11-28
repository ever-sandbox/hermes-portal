/**
 * Gera os tipos TypeScript a partir do JSON Schema copiado do engine.
 * Usado pelo script `contracts:generate` e pelo teste que reprova tipos desatualizados.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compile, type JSONSchema } from "json-schema-to-typescript";

// npm e vitest sempre rodam a partir da raiz do repositório.
export const ROOT = process.cwd();
export const SCHEMA_PATH = join(ROOT, "contracts", "hermes-report.schema.json");
export const GENERATED_PATH = join(
  ROOT,
  "src",
  "lib",
  "contracts",
  "generated",
  "hermes-report.ts",
);

const BANNER = [
  "/* eslint-disable */",
  "/**",
  " * GERADO por `npm run contracts:generate` a partir de contracts/hermes-report.schema.json.",
  " * Não edite à mão: altere o schema (vindo do hermes-engine) e gere de novo.",
  " */",
].join("\n");

export async function renderContracts(): Promise<string> {
  const schema = JSON.parse(await readFile(SCHEMA_PATH, "utf-8")) as JSONSchema;
  return compile(schema, "HermesReport", {
    bannerComment: BANNER,
    additionalProperties: false,
    unreachableDefinitions: true,
    style: { printWidth: 100 },
  });
}
