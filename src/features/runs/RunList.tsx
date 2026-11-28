import { Rocket } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { Sha } from "@/components/Code";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import type { RunRecord } from "@/lib/data/types";
import { formatDuration, durationMs } from "@/lib/format";
import { EVENT_LABEL } from "@/lib/labels";
import { monorepoHref, prHref, runHref } from "@/lib/routes";

/** Tabela de execuções; `showMonorepo` para a visão global. */
export function RunList({
  runs,
  showMonorepo = false,
}: {
  runs: RunRecord[];
  showMonorepo?: boolean;
}) {
  if (runs.length === 0) {
    return (
      <EmptyState icon={Rocket} title="Nenhuma execução">
        Ainda não há relatórios do Hermes para mostrar.
      </EmptyState>
    );
  }
  const head = [
    "Execução",
    ...(showMonorepo ? ["Monorepo"] : []),
    "Veredito",
    "Evento",
    "Commit",
    "Início",
    "Duração",
  ];
  return (
    <Table caption="Execuções" head={head}>
      {runs.map((run) => {
        return (
          <tr key={`${run.monorepo}-${run.id}`}>
            <td>
              <Link href={runHref(run.monorepo, run.id)} className="num">
                <strong>{run.id}</strong>
              </Link>
            </td>
            {showMonorepo && (
              <td>
                <Link href={monorepoHref(run.monorepo)}>{run.monorepo}</Link>
              </td>
            )}
            <td>
              <StatusBadge status={run.report.verdict} />
            </td>
            <td>
              {EVENT_LABEL[run.report.run.event]}
              {run.prNumber !== null && (
                <>
                  {" "}
                  · <Link href={prHref(run.monorepo, run.prNumber)}>PR #{run.prNumber}</Link>
                </>
              )}
            </td>
            <td>
              <Sha sha={run.report.run.sha} />
            </td>
            <td>
              <Time iso={run.report.run.started_at} />
            </td>
            <td className="num">
              {formatDuration(durationMs(run.report.run.started_at, run.report.run.finished_at))}
            </td>
          </tr>
        );
      })}
    </Table>
  );
}
