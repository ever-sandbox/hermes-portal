import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { policyHref, policyOrgHref, policyRulesHref } from "@/lib/routes";
import type { OrgState } from "./load";
import {
  applyPolicyFilters,
  groupByDomain,
  policyFilterHref,
  type PolicyFilters,
  type PolicyGroup,
  type PolicyRow,
} from "./merge";
import {
  LevelPill,
  ModeText,
  PoliciesEmpty,
  PoliciesHeader,
  PoliciesNotice,
  PolicyStatusPill,
} from "./PolicyBits";
import { StatusCards } from "./StatusCards";

function DomainChips({
  base,
  groups,
  filters,
}: {
  base: string;
  groups: PolicyGroup[];
  filters: PolicyFilters;
}) {
  return (
    <nav className="chips" aria-label="Filtrar por domínio">
      {groups.map(({ domain, rows }) => (
        <Link
          key={domain.id}
          href={policyFilterHref(base, filters, { domain: domain.id })}
          className="chip"
          aria-current={filters.domain === domain.id ? "true" : undefined}
          scroll={false}
        >
          {domain.name} ({rows.length})
        </Link>
      ))}
    </nav>
  );
}

function RuleRow({ org, row }: { org: string; row: PolicyRow }) {
  const href = policyHref(org, row.id);
  return (
    <tr>
      <th scope="row">
        <Link href={href} className="mono">
          {row.id}
        </Link>
      </th>
      <td>
        <Link href={href}>{row.title}</Link>
      </td>
      <td>
        <LevelPill level={row.level} />
      </td>
      <td>
        <ModeText current={row.mode.current} target={row.mode.target} />
      </td>
      <td>
        <div className="stack-xs">
          <PolicyStatusPill status={row.status} />
          {row.reason && <span className="subtle">{row.reason}</span>}
        </div>
      </td>
      <td className="num">{row.findings.length}</td>
    </tr>
  );
}

const HEAD = ["Regra", "Título", "Nível", "Modo (atual → pretendido)", "Status", "Achados"];

/** `/politicas/<org>/regras`: resumo por status e as regras da org agrupadas por domínio. */
export function PolicyRulesView({
  org,
  source,
  filters,
}: {
  org: OrgState;
  source: string | null;
  filters: PolicyFilters;
}) {
  const title = `Regras de ${org.org}`;
  if (!org.catalog) {
    return (
      <div className="stack">
        <PoliciesHeader org={org} source={source} title={title} />
        <PoliciesEmpty error={org.error} />
      </div>
    );
  }
  const base = policyRulesHref(org.org);
  const all = groupByDomain(org.rows, org.catalog.domains);
  const shown = groupByDomain(applyPolicyFilters(org.rows, filters), org.catalog.domains);
  const filtered = Boolean(filters.status || filters.domain);
  return (
    <div className="stack">
      <PoliciesHeader org={org} source={source} title={title} />
      <Link href={policyOrgHref(org.org)} className="row-inline">
        <ArrowLeft size={14} aria-hidden /> Visão da organização
      </Link>
      <PoliciesNotice error={org.error} />
      <StatusCards
        rows={org.rows}
        current={filters.status}
        href={(status) => policyFilterHref(base, filters, { status })}
      />
      <div className="row-between policy-filters">
        <DomainChips base={base} groups={all} filters={filters} />
        {filtered && (
          <Link href={base} className="btn btn-ghost btn-sm">
            Limpar filtros
          </Link>
        )}
      </div>
      {shown.length === 0 && (
        <EmptyState title="Nenhuma regra com esses filtros">
          Limpe os filtros para ver todas.
        </EmptyState>
      )}
      {shown.map(({ domain, rows }) => (
        <Panel
          key={domain.id}
          id={`dominio-${domain.id.toLowerCase()}`}
          title={domain.name}
          hint={`${domain.id} · ${rows.length} ${rows.length === 1 ? "regra" : "regras"}`}
          flush
        >
          <Table caption={`Regras de ${domain.name}`} head={HEAD}>
            {rows.map((row) => (
              <RuleRow key={row.id} org={org.org} row={row} />
            ))}
          </Table>
        </Panel>
      ))}
    </div>
  );
}
