import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { Sha } from "@/components/Code";
import { EmptyState } from "@/components/EmptyState";
import { EVENT_LABEL } from "@/lib/labels";
import { formatDateTime } from "@/lib/format";
import type { RunRecord } from "@/lib/data/types";

export function RunList({ runs, product }: { runs: RunRecord[]; product: string }) {
  if (runs.length === 0) return <EmptyState />;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Execução</th>
            <th>Veredito</th>
            <th>Evento</th>
            <th>Commit</th>
            <th>Início</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id}>
              <td>
                <Link href={`/${product}/runs/${run.id}`}>{run.id}</Link>
              </td>
              <td>
                <StatusBadge status={run.report.verdict} />
              </td>
              <td>
                {EVENT_LABEL[run.report.run.event]}
                {run.prNumber !== null && (
                  <>
                    {" "}
                    · <Link href={`/${product}/pr/${run.prNumber}`}>PR #{run.prNumber}</Link>
                  </>
                )}
              </td>
              <td>
                <Sha sha={run.report.run.sha} />
              </td>
              <td>{formatDateTime(run.report.run.started_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
