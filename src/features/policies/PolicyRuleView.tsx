import { ArrowLeft, ListChecks } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { policyRepoHref, policyRulesHref } from "@/lib/routes";
import { groupByTarget, type TargetGroup } from "./findings";
import { POLICY_SCOPE_LABEL } from "./labels";
import type { OrgState } from "./load";
import type { PolicyRow } from "./merge";
import { LevelPill, ModeText, PoliciesHeader, PolicyStatusPill } from "./PolicyBits";

function Prose({ label, value }: { label: string; value: string | null }) {
  return (
    <section className="policy-prose">
      <h3>{label}</h3>
      <p>{value ?? <span className="subtle">não informado no catálogo</span>}</p>
    </section>
  );
}

function TargetCell({ org, group }: { org: string; group: TargetGroup }) {
  if (group.kind !== "repo") return <span className="mono">{group.target}</span>;
  return (
    <Link href={policyRepoHref(org, group.name)} className="mono">
      {group.target}
    </Link>
  );
}

function Findings({ org, row }: { org: string; row: PolicyRow }) {
  if (row.findings.length === 0) {
    const message =
      row.status === "conforme"
        ? "Nenhum achado: a auditoria não encontrou nada fora da regra."
        : "Sem achados para mostrar.";
    return <EmptyState compact>{message}</EmptyState>;
  }
  const groups = groupByTarget([row], true).sort((a, b) => a.target.localeCompare(b.target));
  return (
    <Table caption={`Achados de ${row.id} por lugar`} head={["Onde", "Mensagens"]}>
      {groups.map((group) => (
        <tr key={group.target}>
          <th scope="row">
            <TargetCell org={org} group={group} />
          </th>
          <td>
            <ul className="policy-messages">
              {group.hits[0]?.messages.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
          </td>
        </tr>
      ))}
    </Table>
  );
}

/**
 * `/politicas/<org>/regras/<id>`: o que a regra diz, por que existe, como é verificada e os
 * achados da org, agrupados por alvo.
 */
export function PolicyRuleView({
  org,
  source,
  row,
}: {
  org: OrgState;
  source: string | null;
  row: PolicyRow;
}) {
  const rules = policyRulesHref(org.org);
  return (
    <div className="stack">
      <PoliciesHeader org={org} source={source} title={`${row.id} · ${row.title}`} />
      <Link href={rules} className="row-inline">
        <ArrowLeft size={14} aria-hidden /> Todas as regras de {org.org}
      </Link>
      <div className="policy-detail">
        <Panel title="A regra">
          <div className="stack-sm">
            <Prose label="Por quê" value={row.why} />
            <Prose label="Texto" value={row.text} />
            <Prose label="Como é verificada" value={row.verification} />
          </div>
        </Panel>
        <Panel title="Situação">
          <dl className="meta">
            <dt>Status</dt>
            <dd>
              <PolicyStatusPill status={row.status} />
            </dd>
            {row.reason && (
              <>
                <dt>Motivo</dt>
                <dd>{row.reason}</dd>
              </>
            )}
            <dt>Nível</dt>
            <dd>
              <LevelPill level={row.level} />
            </dd>
            <dt>Modo</dt>
            <dd>
              <ModeText current={row.mode.current} target={row.mode.target} />
            </dd>
            <dt>Escopo</dt>
            <dd>{row.scope ? POLICY_SCOPE_LABEL[row.scope] : "—"}</dd>
            <dt>Checagem</dt>
            <dd className="mono">{row.check ?? "sem checagem automática"}</dd>
            <dt>Domínio</dt>
            <dd>
              <Link href={`${rules}?dominio=${encodeURIComponent(row.domain)}`}>{row.domain}</Link>
            </dd>
          </dl>
        </Panel>
      </div>
      <Panel
        title="Achados"
        icon={<ListChecks size={16} aria-hidden />}
        hint={row.audited ? `${row.findings.length} na última auditoria` : "regra sem auditoria"}
        flush
      >
        <Findings org={org.org} row={row} />
      </Panel>
    </div>
  );
}
