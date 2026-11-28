import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { plural } from "@/lib/format";
import type { PullRequestSummary } from "./explain";

export function PullRequestList({
  pullRequests,
  product,
}: {
  pullRequests: PullRequestSummary[];
  product: string;
}) {
  if (pullRequests.length === 0) return <EmptyState>Nenhum PR com relatório.</EmptyState>;
  return (
    <ul className="plain">
      {pullRequests.map((pr) => (
        <li key={pr.number} className="row">
          <Link href={`/${product}/pr/${pr.number}`}>PR #{pr.number}</Link>
          <StatusBadge status={pr.latest.report.verdict} />
          <span className="muted">
            {pr.branch ?? "branch desconhecida"} · {plural(pr.runCount, "execução", "execuções")}
          </span>
        </li>
      ))}
    </ul>
  );
}
