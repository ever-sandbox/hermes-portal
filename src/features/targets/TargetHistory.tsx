import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { Digest, Sha } from "@/components/Code";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { HealthPill } from "@/features/monorepos/StatusPills";
import { CACHE_LABEL, EVENT_LABEL } from "@/lib/labels";
import { prHref, runHref } from "@/lib/routes";
import type { TargetEnvironment, TargetHistoryEntry } from "./derive";

export function TargetEnvironmentsTable({ environments }: { environments: TargetEnvironment[] }) {
  return (
    <Table caption="Imagem por ambiente" head={["Ambiente", "Digest", "Commit", "Overlay"]}>
      {environments.map((env) => (
        <tr key={env.name}>
          <td>
            <strong>{env.name}</strong>
          </td>
          <td>
            {env.digest ? (
              <Digest digest={env.digest} />
            ) : (
              <span className="muted">sem imagem</span>
            )}
          </td>
          <td>
            {env.sha ? <Sha sha={env.sha} /> : <span className="muted">sem implantação</span>}
          </td>
          <td className="mono subtle">{env.overlay}</td>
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
                      <span className="subtle mono">{gate.gate}</span>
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
