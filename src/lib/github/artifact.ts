import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { ENGINE_TAG, type HermesReport } from "@/lib/contracts";
import { validateReport } from "@/lib/contracts/validate";

export const REPORT_ARTIFACT_NAME = "hermes-report";
export const REPORT_FILE_NAME = "hermes-report.json";
export const SBOM_ARTIFACT_NAME = "hermes-sbom";

/** Limites do relatório (o zip vem de uma execução qualquer do repositório). */
export const MAX_ZIP_BYTES = 10 * 1024 * 1024;
export const MAX_REPORT_BYTES = 30 * 1024 * 1024;

/** Extrai `hermes-report.json` do zip de um artefato do GitHub Actions. */
export function extractReportJson(zip: Uint8Array): string | null {
  const files = unzipSync(zip, {
    filter: (file) =>
      file.name.split("/").pop() === REPORT_FILE_NAME && file.originalSize <= MAX_REPORT_BYTES,
  });
  const entry = Object.values(files)[0];
  return entry ? strFromU8(entry) : null;
}

export type ReadReport = { ok: true; report: HermesReport } | { ok: false; reason: string };

const MAX_REASONS = 5;

/** Lê e valida o zip; se não servir, diz o motivo (sem o conteúdo do relatório). */
export function readReport(zip: Uint8Array): ReadReport {
  if (zip.byteLength > MAX_ZIP_BYTES) return { ok: false, reason: "artefato grande demais" };
  let text: string | null;
  try {
    text = extractReportJson(zip);
  } catch {
    return { ok: false, reason: "zip ilegível" };
  }
  if (text === null) return { ok: false, reason: `zip sem ${REPORT_FILE_NAME} (ou grande demais)` };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "JSON ilegível" };
  }
  const result = validateReport(data);
  if (result.ok) return result;
  const more = result.errors.length - MAX_REASONS;
  const reasons = result.errors.slice(0, MAX_REASONS).join("; ");
  return {
    ok: false,
    reason: `fora do contrato ${ENGINE_TAG}: ${reasons}${more > 0 ? `; e mais ${more}` : ""}`,
  };
}
