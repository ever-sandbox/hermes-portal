import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { formatDateTime, plural } from "@/lib/format";
import type { ProductSummary } from "./summary";

export function ProductList({ summaries }: { summaries: ProductSummary[] }) {
  if (summaries.length === 0) {
    return <EmptyState>Nenhum produto configurado.</EmptyState>;
  }
  return (
    <div className="grid">
      {summaries.map(({ product, latest, runCount, openPullRequests }) => (
        <article key={product.name} className="card">
          <h3>
            <Link href={`/${product.name}`}>{product.name}</Link>
          </h3>
          <p className="muted">{product.description ?? product.repo}</p>
          {latest ? (
            <div className="row">
              <StatusBadge status={latest.report.verdict} />
              <span className="muted">{formatDateTime(latest.report.run.started_at)}</span>
            </div>
          ) : (
            <EmptyState />
          )}
          <p className="muted">
            {plural(runCount, "execução", "execuções")} · {plural(openPullRequests, "PR", "PRs")}{" "}
            com relatório
          </p>
        </article>
      ))}
    </div>
  );
}
