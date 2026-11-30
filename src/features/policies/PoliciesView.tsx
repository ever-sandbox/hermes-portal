import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { Dot } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { POLICY_STATUSES } from "@/lib/data/policies";
import { policyHref } from "@/lib/routes";
import { POLICY_STATUS_HINT, POLICY_STATUS_LABEL, POLICY_STATUS_TONE } from "./labels";
import type { PoliciesState } from "./load";
import {
  applyPolicyFilters,
  countByStatus,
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

function StatusCards({ rows, filters }: { rows: PolicyRow[]; filters: PolicyFilters }) {
  const counts = countByStatus(rows);
  return (
    <StatGrid>
      {POLICY_STATUSES.map((status) => (
        <StatCard
          key={status}
          label={POLICY_STATUS_LABEL[status]}
          icon={<Dot tone={POLICY_STATUS_TONE[status]} />}
          footer={POLICY_STATUS_HINT[status]}
        >
          <Link
            href={policyFilterHref(filters, { status })}
            className="num policy-count"
            aria-current={filters.status === status ? "true" : undefined}
            scroll={false}
          >
            {counts[status]}
            <span className="visually-hidden"> regras {POLICY_STATUS_LABEL[status]}: filtrar</span>
          </Link>
        </StatCard>
      ))}
    </StatGrid>
  );
}

function DomainChips({ groups, filters }: { groups: PolicyGroup[]; filters: PolicyFilters }) {
  return (
    <nav className="chips" aria-label="Filtrar por domínio">
      {groups.map(({ domain, rows }) => (
        <Link
          key={domain.id}
          href={policyFilterHref(filters, { domain: domain.id })}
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

function RuleRow({ row }: { row: PolicyRow }) {
  return (
    <tr>
      <th scope="row">
        <Link href={policyHref(row.id)} className="mono">
          {row.id}
        </Link>
      </th>
      <td>
        <Link href={policyHref(row.id)}>{row.title}</Link>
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

const HEAD = ["Regra", "Título", "Nível", "Modo (atual → alvo)", "Status", "Achados"];

/** `/politicas`: resumo por status e regras agrupadas por domínio. */
export function PoliciesView({ state, filters }: { state: PoliciesState; filters: PolicyFilters }) {
  if (!state.catalog) {
    return (
      <div className="stack">
        <PoliciesHeader state={state} />
        <PoliciesEmpty error={state.error} />
      </div>
    );
  }
  const all = groupByDomain(state.rows, state.catalog.domains);
  const shown = groupByDomain(applyPolicyFilters(state.rows, filters), state.catalog.domains);
  const filtered = Boolean(filters.status || filters.domain);
  return (
    <div className="stack">
      <PoliciesHeader state={state} />
      <PoliciesNotice error={state.error} />
      <StatusCards rows={state.rows} filters={filters} />
      <div className="row-between policy-filters">
        <DomainChips groups={all} filters={filters} />
        {filtered && (
          <Link
            href={policyFilterHref({ status: null, domain: null }, {})}
            className="btn btn-ghost btn-sm"
          >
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
              <RuleRow key={row.id} row={row} />
            ))}
          </Table>
        </Panel>
      ))}
    </div>
  );
}
