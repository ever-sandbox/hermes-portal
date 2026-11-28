import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import schema from "../../../contracts/hermes-report.schema.json";
import type { HermesReport } from "./index";

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validator = ajv.compile<HermesReport>(schema);

export type ValidationResult =
  | { ok: true; report: HermesReport }
  | { ok: false; errors: string[] };

/** Valida um objeto qualquer contra o schema `hermes-report/v1`. */
export function validateReport(data: unknown): ValidationResult {
  if (validator(data)) {
    return { ok: true, report: data };
  }
  const errors = (validator.errors ?? []).map(
    (error) => `${error.instancePath || "/"} ${error.message ?? "inválido"}`,
  );
  return { ok: false, errors };
}

/** Lê o JSON e valida; lança erro legível se não for um relatório válido. */
export function parseReport(text: string, origin: string): HermesReport {
  const result = validateReport(JSON.parse(text));
  if (!result.ok) {
    throw new Error(`Relatório inválido em ${origin}: ${result.errors.join("; ")}`);
  }
  return result.report;
}
