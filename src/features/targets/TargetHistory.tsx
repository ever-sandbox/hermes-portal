import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { Digest } from "@/components/Code";
import { SignatureBadge } from "@/components/SignatureBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { HealthPill } from "@/features/monorepos/StatusPills";
import { CACHE_LABEL, EVENT_LABEL } from "@/lib/labels";
import { prHref, runHref } from "@/lib/routes";
import type { DeliveryCell } from "@/features/delivery/derive";
import { BuildRef, OriginRef, PrLink, SmokeRef } from "@/features/delivery/refs";
import type { TargetHistoryEntry } from "./derive";
import { gateLabel } from "@/lib/rules";

/** Digest do target em cada ambiente e por quê (build, PR, merge, aprovação, smoke). */
export function TargetEnvironmentsTable({
  monorepo,
  environments,
}: {
  monorepo: string;
  environments: DeliveryCell[];
}) {
  if (environments.length === 0) {
    return <EmptyState>Este target não publica imagem: não há versão por ambiente.</EmptyState>;
  }
  return (
    <Table
      caption="Imagem por ambiente"
      head={["Ambiente", "Digest", "Construído em", "Chegou por", "Smoke"]}
    >
      {environments.map((env) => (
        <tr key={env.environment}>
          <th scope="row" title={`Arquivo de implantação: ${env.overlay}`}>
            {env.environment}
          </th>
          <td>
            {env.digest ? (
              <span className="stack-xs">
                <Digest digest={env.digest} />
                <SignatureBadge signed={env.signed} />
              </span>
            ) : (
              <span className="muted">sem imagem</span>
            )}
          </td>
          <td>
            <BuildRef cell={env} monorepo={monorepo} />
          </td>
          <td>
            <span className="stack-xs">
              <OriginRef cell={env} />
              {env.incoming && (
                <span className="row-inline">
                  <span className="subtle">a caminho:</span> <PrLink pr={env.incoming} />
                </span>
              )}
            </span>
          </td>
          <td>
            <SmokeRef cell={env} />
          </td>
        </tr>
      ))}
    </Table>
  );
}

export function TargetHistoryTable({
  monorepo,
  history,
}: {
  monorepo: string;
  history: TargetHistoryEntry[];
}) {
  if (history.length === 0) return <EmptyState>Nenhuma execução cita este target.</EmptyState>;
  return (
    <Table
      caption="Histórico do target"
      head={["Execução", "Evento", "No plano", "Saúde", "Cache", "Gates", "Início"]}
    >
      {history.map(({ run, selected, cache, gates, health }) => (
        <tr key={run.id}>
          <td>
            <Link href={runHref(monorepo, run.id)} className="num">
              <strong>{run.id}</strong>
            </Link>
          </td>
          <td>
            {EVENT_LABEL[run.report.run.event]}
            {run.prNumber !== null && (
              <>
                {" "}
                · <Link href={prHref(monorepo, run.prNumber)}>PR #{run.prNumber}</Link>
              </>
            )}
          </td>
          <td>{selected ? "sim" : <span className="muted">não</span>}</td>
          <td>{selected ? <HealthPill health={health} /> : "—"}</td>
          <td>
            {selected ? (
              <StatusPill tone={cache === "reused" ? "ok" : "neutral"}>
                {CACHE_LABEL[cache]}
              </StatusPill>
            ) : (
              "—"
            )}
          </td>
          <td>
            <div className="row">
              {gates.length === 0
                ? "—"
                : gates.map((gate, index) => (
                    <span key={`${gate.gate}-${index}`} className="row" title={gate.gate}>
                      <span className="subtle">{gateLabel(gate.gate)}</span>
                      <StatusBadge status={gate.status} />
                    </span>
                  ))}
            </div>
          </td>
          <td>
            <Time iso={run.report.run.started_at} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
