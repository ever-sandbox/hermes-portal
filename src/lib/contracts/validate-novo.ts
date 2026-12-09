import Ajv2020 from "ajv/dist/2020";
import schema from "../../../contracts/hermes-novo.schema.json";
import type { HermesNovoSpec } from "./generated/hermes-novo";

/**
 * Validação do pedido de repositório (`hermes-novo.schema.json`, o mesmo do `hermes novo
 * --spec`). Roda no servidor antes do disparo: o engine valida de novo, mas o portal não manda
 * nada que ele vá recusar. O schema não expressa as regras entre campos do engine
 * (`contracts/new_repo.py`): elas ficam em `crossFieldErrors`.
 */

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validator = ajv.compile<HermesNovoSpec>(schema);

export type SpecValidation = { ok: true } | { ok: false; errors: string[] };

type Alvo = HermesNovoSpec["alvos"][number];

const alvoId = (a: Alvo) => [a.bc, a.nome ?? "app"].filter(Boolean).join("-");

function repeated(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

/** As regras do engine que o schema não expressa (validadores do modelo `NewRepoSpec`). */
function crossFieldErrors(spec: HermesNovoSpec): string[] {
  const errors = spec.alvos
    .filter((a) => a.stack === "angular" && a.banco)
    .map((a) => `/alvos ${a.nome ?? "app"}: angular não tem banco`);
  if (spec.tipo === "single") {
    return spec.alvos.length === 1 ? errors : [...errors, "/alvos single repo tem exatamente 1"];
  }
  const ids = repeated(spec.alvos.map(alvoId));
  if (ids.length > 0) errors.push(`/alvos IDs de target repetidos: ${ids.join(", ")}`);
  const direct = new Set(spec.alvos.filter((a) => !a.bc).map((a) => `${a.categoria}/${a.nome}`));
  const clash = spec.alvos.filter((a) => a.bc && direct.has(`${a.categoria}/${a.bc}`));
  if (clash.length > 0) errors.push("/alvos um nome é target e bounded context na mesma categoria");
  return errors;
}

export function validateNewRepoSpec(data: unknown): SpecValidation {
  if (validator(data)) {
    const errors = crossFieldErrors(data);
    return errors.length === 0 ? { ok: true } : { ok: false, errors };
  }
  const errors = (validator.errors ?? []).map(
    (error) => `${error.instancePath || "/"} ${error.message ?? "inválido"}`,
  );
  return { ok: false, errors };
}
