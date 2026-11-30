import { ArrowLeft, ListChecks } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { POLICIES_HOME } from "@/lib/routes";
import { POLICY_SCOPE_LABEL } from "./labels";
import type { PoliciesState } from "./load";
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

function Findings({ row }: { row: PolicyRow }) {
  if (row.findings.length === 0) {
    const message =
      row.status === "conforme"
        ? "Nenhum achado: a auditoria não encontrou nada fora da regra."
        : "Sem achados para mostrar.";
    return <EmptyState compact>{message}</EmptyState>;
  }
  return (
    <Table caption={`Achados de ${row.id}`} head={["Alvo", "Mensagem"]}>
      {row.findings.map((finding, index) => (
        <tr key={`${finding.target}-${index}`}>
          <th scope="row" className="mono">
            {finding.target}
          </th>
          <td>{finding.message}</td>
        </tr>
      ))}
    </Table>
  );
}

/** `/politicas/<id>`: o que a regra diz, por que existe, como é verificada e os achados. */
export function PolicyRuleView({ state, row }: { state: PoliciesState; row: PolicyRow }) {
  return (
    <div className="stack">
      <PoliciesHeader state={state} title={`${row.id} · ${row.title}`} />
      <Link href={POLICIES_HOME} className="row-inline">
        <ArrowLeft size={14} aria-hidden /> Todas as políticas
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
              <Link href={`${POLICIES_HOME}?dominio=${encodeURIComponent(row.domain)}`}>
                {row.domain}
              </Link>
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
        <Findings row={row} />
      </Panel>
    </div>
  );
}
