/**
 * Políticas da organização: o catálogo (`catalogo.yml`, escrito por pessoas) e o relatório de
 * conformidade (`conformidade.json`, saída do `hermes politicas auditar`). Contrato v1.
 */

export const POLICY_STATUSES = [
  "conforme",
  "nao_conforme",
  "parcial",
  "a_verificar",
  "nao_aplicavel",
] as const;
export type PolicyStatus = (typeof POLICY_STATUSES)[number];

export const POLICY_LEVELS = ["DEVE", "DEVERIA", "PODE"] as const;
export type PolicyLevel = (typeof POLICY_LEVELS)[number];

export const POLICY_MODES = ["auditar", "impor"] as const;
export type PolicyMode = (typeof POLICY_MODES)[number];

export const POLICY_SCOPES = ["enterprise", "org", "repo", "processo"] as const;
export type PolicyScope = (typeof POLICY_SCOPES)[number];

export interface PolicyDomain {
  id: string;
  name: string;
}

export interface PolicyRule {
  /** `GOV-<DOMINIO>-<NNN>`. */
  id: string;
  domain: string;
  title: string;
  level: PolicyLevel | null;
  why: string | null;
  text: string | null;
  verification: string | null;
  scope: PolicyScope | null;
  mode: { current: PolicyMode | null; target: PolicyMode | null };
  /** Nome da checagem Rego; `null` = sem checagem automática. */
  check: string | null;
}

export interface PolicyCatalog {
  policy: {
    code: string | null;
    title: string | null;
    version: string | null;
    date: string | null;
  };
  domains: PolicyDomain[];
  rules: PolicyRule[];
}

export interface PolicyFinding {
  target: string;
  message: string;
  /** Faltou dado para conferir: não é violação. */
  pending: boolean;
}

export interface ComplianceRule {
  id: string;
  status: PolicyStatus;
  reason: string | null;
  findings: PolicyFinding[];
}

/** A coleta viu todos os repositórios da org? */
export interface CollectionInfo {
  complete: boolean;
  reason: string | null;
  collected: number | null;
  total: number | null;
}

/** Com o que o relatório foi feito (`proveniencia`, gravada pelo engine). */
export interface ReportOrigin {
  engine: string | null;
  rulesCommit: string | null;
  catalog: string | null;
}

export interface ComplianceReport {
  generatedAt: string | null;
  /** Depois desta data o relatório é velho; `null` = relatório antigo, sem validade. */
  validUntil: string | null;
  collection: CollectionInfo | null;
  origin: ReportOrigin | null;
  org: string | null;
  policy: { code: string | null; version: string | null };
  rules: ComplianceRule[];
}

/** Políticas de uma organização: catálogo efetivo (o da org ou o padrão) e a auditoria dela. */
export interface OrgPolicies {
  /** Nome da org (pasta `<dir>/<org>/` ou campo `org` do `conformidade.json` da raiz). */
  org: string;
  catalog: PolicyCatalog | null;
  /** O catálogo veio de `<dir>/<org>/catalogo.yml` (e não do padrão)? */
  ownCatalog: boolean;
  compliance: ComplianceReport | null;
  error: string | null;
}

/**
 * O que `ReportSource.getPolicies()` devolve. `orgs` vazio e `catalog: null` sem erro = nada
 * configurado. `catalog` é o catálogo padrão (`<dir>/catalogo.yml`).
 */
export interface PoliciesData {
  catalog: PolicyCatalog | null;
  orgs: OrgPolicies[];
  /** De onde veio (pasta), para a interface citar. */
  source: string | null;
  error: string | null;
}

export const EMPTY_POLICIES: PoliciesData = {
  catalog: null,
  orgs: [],
  source: null,
  error: null,
};
