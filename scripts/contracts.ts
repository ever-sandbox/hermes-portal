/**
 * Gera os tipos TypeScript a partir dos JSON Schemas copiados do engine.
 * Usado pelo script `contracts:generate` e pelo teste que reprova tipos desatualizados.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compile, type JSONSchema } from "json-schema-to-typescript";

// npm e vitest sempre rodam a partir da raiz do repositório.
export const ROOT = process.cwd();
const GENERATED_DIR = join(ROOT, "src", "lib", "contracts", "generated");

/** Um contrato: o schema (cópia do engine), o tipo raiz e o arquivo gerado. */
export interface Contract {
  schema: string;
  rootType: string;
  generated: string;
  /** Sem tuplas enormes para `minItems`/`maxItems` (o Ajv confere os limites). */
  ignoreItemLimits?: boolean;
  /** O título do schema é texto para gente: o tipo raiz leva `rootType`, não o título. */
  rootFromContract?: boolean;
}

export const CONTRACTS: readonly Contract[] = [
  {
    schema: join(ROOT, "contracts", "hermes-report.schema.json"),
    rootType: "HermesReport",
    generated: join(GENERATED_DIR, "hermes-report.ts"),
  },
  {
    schema: join(ROOT, "contracts", "hermes-novo.schema.json"),
    rootType: "HermesNovoSpec",
    generated: join(GENERATED_DIR, "hermes-novo.ts"),
    ignoreItemLimits: true,
    rootFromContract: true,
  },
];

const banner = (schema: string) =>
  [
    "/* eslint-disable */",
    "/**",
    ` * GERADO por \`npm run contracts:generate\` a partir de contracts/${schema}.`,
    " * Não edite à mão: altere o schema (vindo do hermes-engine) e gere de novo.",
    " */",
  ].join("\n");

export async function renderContract(contract: Contract): Promise<string> {
  const parsed = JSON.parse(await readFile(contract.schema, "utf-8")) as JSONSchema;
  const schema = contract.rootFromContract ? { ...parsed, title: contract.rootType } : parsed;
  return compile(schema, contract.rootType, {
    bannerComment: banner(contract.schema.split("/").pop() ?? ""),
    additionalProperties: false,
    unreachableDefinitions: true,
    ignoreMinAndMaxItems: contract.ignoreItemLimits ?? false,
    style: { printWidth: 100 },
  });
}
