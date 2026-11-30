import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCatalog, parseCompliance } from "./parse-policies";
import { EMPTY_POLICIES, type PoliciesData } from "./policies";

export const CATALOG_FILE = "catalogo.yml";
export const COMPLIANCE_FILE = "conformidade.json";

async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

function parseBoth(catalogText: string, complianceText: string | null) {
  const catalog = parseCatalog(catalogText);
  const compliance = complianceText === null ? null : parseCompliance(complianceText);
  return {
    catalog: catalog.value,
    compliance: compliance?.value ?? null,
    error: catalog.error ?? compliance?.error ?? null,
  };
}

/**
 * Catálogo e relatório de uma pasta local. Nunca lança: sem pasta ou sem catálogo, volta vazio
 * (a página explica como configurar); sem relatório, volta só o catálogo.
 */
export async function readPoliciesDir(dir: string | null, shown?: string): Promise<PoliciesData> {
  if (!dir) return EMPTY_POLICIES;
  const source = shown ?? dir;
  try {
    const [catalogText, complianceText] = await Promise.all([
      readOptional(join(dir, CATALOG_FILE)),
      readOptional(join(dir, COMPLIANCE_FILE)),
    ]);
    if (catalogText === null) {
      return { ...EMPTY_POLICIES, source, error: `${CATALOG_FILE} não encontrado em ${source}.` };
    }
    return { ...parseBoth(catalogText, complianceText), source };
  } catch (error) {
    return {
      ...EMPTY_POLICIES,
      source,
      error: `não foi possível ler: ${(error as Error).message}`,
    };
  }
}
