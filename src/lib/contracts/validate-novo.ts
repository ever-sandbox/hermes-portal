import Ajv2020 from "ajv/dist/2020";
import schema from "../../../contracts/hermes-novo.schema.json";
import type { HermesNovoSpec } from "./generated/hermes-novo";

/**
 * Validação do pedido de repositório (`hermes-novo.schema.json`, o mesmo do `hermes novo
 * --spec`). Roda no servidor antes do disparo: o engine valida de novo, mas o portal não manda
 * nada que ele vá recusar.
 */

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validator = ajv.compile<HermesNovoSpec>(schema);

export type SpecValidation = { ok: true } | { ok: false; errors: string[] };

export function validateNewRepoSpec(data: unknown): SpecValidation {
  if (validator(data)) return { ok: true };
  const errors = (validator.errors ?? []).map(
    (error) => `${error.instancePath || "/"} ${error.message ?? "inválido"}`,
  );
  return { ok: false, errors };
}
