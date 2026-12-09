import { Clock, GitPullRequest, HeartPulse, Layers } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/Badge";
import { Sha } from "@/components/Code";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { Time } from "@/components/ui/Time";
import type { PullRequestSummary } from "@/features/pull-requests/explain";
import { plural } from "@/lib/format";
import { EVENT_LABEL } from "@/lib/labels";
import { EnvironmentDots, HealthPill, SyncPill } from "./StatusPills";
import type { MonorepoSummary } from "./summary";
import { prHref, runHref } from "@/lib/routes";

/** De onde veio a saúde: a main (nunca um PR). */
function HealthFooter({ summary }: { summary: MonorepoSummary }) {
  const { latestMain, mainRed, failingPullRequests } = summary;
  const source =
    mainRed === true ? (
      "a main está vermelha"
    ) : latestMain ? (
      <>
        pela última execução na main (<Time iso={latestMain.report.run.started_at} />)
      </>
    ) : (
      "sem execução na main ainda"
    );
  if (failingPullRequests === 0) return <>{source}</>;
  return (
    <>
      {source} · {plural(failingPullRequests, "PR com CI vermelho", "PRs com CI vermelho")}
    </>
  );
}

/** Cartões do topo da página do monorepo: saúde, última execução, ambientes e PRs. */
export function SummaryCards({
  summary,
  pullRequests,
}: {
  summary: MonorepoSummary;
  pullRequests: PullRequestSummary[];
}) {
  const { latest, monorepo } = summary;

  return (
    <StatGrid>
      <StatCard
        label="Saúde"
        icon={<HeartPulse size={14} aria-hidden />}
        footer={<HealthFooter summary={summary} />}
      >
        <HealthPill health={summary.health} />
      </StatCard>
      <StatCard
        label="Última execução"
        icon={<Clock size={14} aria-hidden />}
        footer={
          latest && (
            <>
              {EVENT_LABEL[latest.report.run.event]} · <Sha sha={latest.report.run.sha} />
            </>
          )
        }
      >
        {latest ? (
          <>
            <Link href={runHref(monorepo.name, latest.id)} className="num">
              {latest.id}
            </Link>
            <StatusBadge status={latest.report.verdict} />
          </>
        ) : (
          <span className="muted">nenhuma</span>
        )}
        {latest && (
          <span className="subtle">
            <Time iso={latest.report.run.started_at} />
          </span>
        )}
      </StatCard>
      <StatCard
        label="Ambientes"
        icon={<Layers size={14} aria-hidden />}
        footer={<EnvironmentDots environments={summary.environments} />}
      >
        <SyncPill sync={summary.sync} />
      </StatCard>
      <StatCard
        label="Pull requests"
        icon={<GitPullRequest size={14} aria-hidden />}
        footer={
          pullRequests[0] ? (
            <>
              mais recente:{" "}
              <Link href={prHref(monorepo.name, pullRequests[0].number)}>
                #{pullRequests[0].number}
              </Link>
            </>
          ) : (
            "nenhum com relatório"
          )
        }
      >
        <span className="num">{pullRequests.length}</span>
      </StatCard>
    </StatGrid>
  );
}
