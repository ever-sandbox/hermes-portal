import {
  POLICY_STATUSES,
  type ComplianceReport,
  type PolicyCatalog,
  type PolicyDomain,
  type PolicyFinding,
  type PolicyRule,
  type PolicyStatus,
} from "@/lib/data/policies";

/** Regra do catálogo com o resultado da última auditoria. */
export interface PolicyRow extends PolicyRule {
  status: PolicyStatus;
  reason: string | null;
  findings: PolicyFinding[];
  /** A regra está no relatório? (`false` = "sem auditoria") */
  audited: boolean;
}

export interface PolicyGroup {
  domain: PolicyDomain;
  rows: PolicyRow[];
}

export const NOT_AUDITED = "sem auditoria";

/**
 * Junta o catálogo (fonte da verdade sobre quais regras existem) ao relatório. Regra do
 * catálogo fora do relatório vira `a_verificar` "sem auditoria"; regra só do relatório é
 * ignorada (catálogo mais novo que a auditoria removeu a regra).
 */
export function mergePolicies(
  catalog: PolicyCatalog,
  compliance: ComplianceReport | null,
): PolicyRow[] {
  const results = new Map((compliance?.rules ?? []).map((rule) => [rule.id, rule]));
  return catalog.rules.map((rule) => {
    const result = results.get(rule.id);
    if (!result) {
      return { ...rule, status: "a_verificar", reason: NOT_AUDITED, findings: [], audited: false };
    }
    const { status, reason, findings } = result;
    return { ...rule, status, reason, findings, audited: true };
  });
}

export function countByStatus(rows: PolicyRow[]): Record<PolicyStatus, number> {
  const counts = Object.fromEntries(POLICY_STATUSES.map((s) => [s, 0])) as Record<
    PolicyStatus,
    number
  >;
  for (const row of rows) counts[row.status] += 1;
  return counts;
}

/** Grupos na ordem de `dominios` do catálogo; domínio não declarado vai para o fim. */
export function groupByDomain(rows: PolicyRow[], domains: PolicyDomain[]): PolicyGroup[] {
  const known = new Map(domains.map((d) => [d.id, d]));
  const order = [...domains.map((d) => d.id)];
  for (const row of rows) if (!order.includes(row.domain)) order.push(row.domain);
  return order
    .map((id) => ({
      domain: known.get(id) ?? { id, name: id },
      rows: rows.filter((row) => row.domain === id),
    }))
    .filter((group) => group.rows.length > 0);
}

export interface PolicyFilters {
  status: PolicyStatus | null;
  domain: string | null;
}

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** `?status=<status>&dominio=<id>`; valores desconhecidos são ignorados. */
export function parsePolicyFilters(query: Query): PolicyFilters {
  const status = POLICY_STATUSES.find((s) => s === first(query.status)) ?? null;
  const domain = first(query.dominio)?.trim().toUpperCase() || null;
  return { status, domain: domain && /^[A-Z]+$/.test(domain) ? domain : null };
}

export function applyPolicyFilters(rows: PolicyRow[], filters: PolicyFilters): PolicyRow[] {
  return rows.filter(
    (row) =>
      (!filters.status || row.status === filters.status) &&
      (!filters.domain || row.domain === filters.domain),
  );
}

/**
 * Link da lista de regras (`base`, ex.: `/politicas/<org>/regras`) com o filtro trocado (o mesmo
 * valor de novo desliga o filtro).
 */
export function policyFilterHref(
  base: string,
  filters: PolicyFilters,
  change: Partial<PolicyFilters>,
): string {
  const next = { ...filters };
  if ("status" in change)
    next.status = filters.status === change.status ? null : (change.status ?? null);
  if ("domain" in change)
    next.domain = filters.domain === change.domain ? null : (change.domain ?? null);
  const params = new URLSearchParams();
  if (next.status) params.set("status", next.status);
  if (next.domain) params.set("dominio", next.domain);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
