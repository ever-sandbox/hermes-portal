import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCatalog, parseCompliance, type Parsed } from "./parse-policies";
import {
  EMPTY_POLICIES,
  type ComplianceReport,
  type OrgPolicies,
  type PoliciesData,
  type PolicyCatalog,
} from "./policies";

export const CATALOG_FILE = "catalogo.yml";
export const COMPLIANCE_FILE = "conformidade.json";
/** Nome de pasta aceito como org; o resto (`.git`, `_rascunho`, `a b`) é ignorado. */
export const ORG_NAME = /^[A-Za-z0-9][A-Za-z0-9-]*$/;

async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return null;
    throw error;
  }
}

async function orgDirs(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && ORG_NAME.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

interface OrgInput {
  org: string;
  /** `<org>/catalogo.yml`; `null` = usa o padrão. */
  catalogText: string | null;
  compliance: Parsed<ComplianceReport> | null;
}

function orgError(input: OrgInput, catalog: Parsed<PolicyCatalog> | null): string | null {
  if (!catalog) return `sem ${CATALOG_FILE}: falta o padrão na raiz ou um em ${input.org}/.`;
  return catalog.error ?? input.compliance?.error ?? null;
}

function buildOrg(input: OrgInput, fallback: Parsed<PolicyCatalog> | null): OrgPolicies {
  const own = input.catalogText === null ? null : parseCatalog(input.catalogText);
  const catalog = own ?? fallback;
  return {
    org: input.org,
    catalog: catalog?.value ?? null,
    ownCatalog: own !== null,
    compliance: input.compliance?.value ?? null,
    error: orgError(input, catalog),
  };
}

async function readOrg(dir: string, org: string): Promise<OrgInput | null> {
  const [catalogText, complianceText] = await Promise.all([
    readOptional(join(dir, org, CATALOG_FILE)),
    readOptional(join(dir, org, COMPLIANCE_FILE)),
  ]);
  if (catalogText === null && complianceText === null) return null;
  const compliance = complianceText === null ? null : parseCompliance(complianceText);
  return { org, catalogText, compliance };
}

/** `conformidade.json` na raiz (layout antigo): vale como a org do seu campo `org`. */
function rootOrg(text: string | null): { input: OrgInput | null; error: string | null } {
  if (text === null) return { input: null, error: null };
  const compliance = parseCompliance(text);
  if (!compliance.value) return { input: null, error: compliance.error };
  const org = compliance.value.org;
  if (!org || !ORG_NAME.test(org)) {
    return { input: null, error: `${COMPLIANCE_FILE} da raiz sem um campo org válido.` };
  }
  return { input: { org, catalogText: null, compliance }, error: null };
}

async function readLayout(dir: string, source: string): Promise<PoliciesData> {
  const [catalogText, rootText, names] = await Promise.all([
    readOptional(join(dir, CATALOG_FILE)),
    readOptional(join(dir, COMPLIANCE_FILE)),
    orgDirs(dir),
  ]);
  const fallback = catalogText === null ? null : parseCatalog(catalogText);
  const inputs = (await Promise.all(names.map((org) => readOrg(dir, org)))).filter(
    (input): input is OrgInput => input !== null,
  );
  const root = rootOrg(rootText);
  const orgs = withRoot(inputs, root.input).map((input) => buildOrg(input, fallback));
  const missing = !fallback && orgs.length === 0;
  return {
    catalog: fallback?.value ?? null,
    orgs,
    source,
    error: missing
      ? `${CATALOG_FILE} não encontrado em ${source}.`
      : (fallback?.error ?? root.error),
  };
}

/** A pasta da org ganha do `conformidade.json` da raiz. */
function withRoot(inputs: OrgInput[], root: OrgInput | null): OrgInput[] {
  if (!root || inputs.some((input) => input.org === root.org)) return inputs;
  return [...inputs, root].sort((a, b) => a.org.localeCompare(b.org));
}

/**
 * Políticas de uma pasta local, por organização:
 *
 * - `<dir>/catalogo.yml`: catálogo padrão;
 * - `<dir>/<org>/conformidade.json`: auditoria da org (`<dir>/<org>/catalogo.yml`, opcional,
 *   troca o padrão para aquela org);
 * - `<dir>/conformidade.json` (layout antigo): a org do seu campo `org`.
 *
 * Nunca lança: sem pasta, volta vazio (a página explica como configurar).
 */
export async function readPoliciesDir(dir: string | null, shown?: string): Promise<PoliciesData> {
  if (!dir) return EMPTY_POLICIES;
  const source = shown ?? dir;
  try {
    return await readLayout(dir, source);
  } catch (error) {
    return {
      ...EMPTY_POLICIES,
      source,
      error: `não foi possível ler: ${(error as Error).message}`,
    };
  }
}
