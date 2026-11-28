import { GitPullRequest } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import type { PullRequestSummary } from "./explain";
import { prHref } from "@/lib/routes";

export function PullRequestList({
  pullRequests,
  monorepo,
}: {
  pullRequests: PullRequestSummary[];
  monorepo: string;
}) {
  if (pullRequests.length === 0) {
    return (
      <EmptyState icon={GitPullRequest} title="Nenhum PR com relatório">
        Os PRs aparecem aqui quando o Hermes publica o relatório da validação.
      </EmptyState>
    );
  }
  return (
    <Table caption="Pull requests" head={["PR", "Veredito", "Branch", "Execuções", "Última"]}>
      {pullRequests.map((pr) => (
        <tr key={pr.number}>
          <td>
            <Link href={prHref(monorepo, pr.number)}>
              <strong>#{pr.number}</strong>
            </Link>
          </td>
          <td>
            <StatusBadge status={pr.latest.report.verdict} />
          </td>
          <td className="mono">{pr.branch ?? "desconhecida"}</td>
          <td className="num">{pr.runCount}</td>
          <td>
            <Time iso={pr.latest.report.run.started_at} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
