import "server-only";
import { strFromU8, unzipSync } from "fflate";

export const REPORT_ARTIFACT_NAME = "hermes-report";
export const REPORT_FILE_NAME = "hermes-report.json";
export const SBOM_ARTIFACT_NAME = "hermes-sbom";

/** Extrai `hermes-report.json` do zip de um artefato do GitHub Actions. */
export function extractReportJson(zip: Uint8Array): string | null {
  const files = unzipSync(zip, {
    filter: (file) => file.name.split("/").pop() === REPORT_FILE_NAME,
  });
  const entry = Object.values(files)[0];
  return entry ? strFromU8(entry) : null;
}
