import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MainRedBanner } from "@/features/trunk/MainRedBanner";
import { preloadMainHealth } from "@/features/trunk/load";
import { StatusBadge } from "@/components/Badge";
import { Sha } from "@/components/Code";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { pickTab } from "@/components/ui/Tabs";
import { Time } from "@/components/ui/Time";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { REPORT_TABS, ReportTabs } from "@/features/runs/ReportTabs";
import { LoadedTabContent } from "@/features/runs/LoadedTabContent";
import { PanelSkeleton } from "@/components/ui/PageSkeleton";
import { DeliveryActions } from "@/features/runs/DeliveryActions";
import { VersionsPanel } from "@/features/runs/VersionsPanel";
import { WhyFailed } from "@/features/runs/WhyFailed";
import { RunSummary } from "@/features/runs/RunSummary";
import { buildTimeline } from "@/features/runs/timeline";
import { RunDevFindings } from "@/features/security/DevMode";
import { viewerSource } from "@/lib/data";
import { formatDuration } from "@/lib/format";
import { EVENT_LABEL } from "@/lib/labels";
import { prHref, runHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string; id: string }>;
  searchParams: Promise<{ aba?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { repo, id } = await params;
  return { title: `Execução ${decodeURIComponent(id)} · ${decodeURIComponent(repo)}` };
}

export default async function RunPage({ params, searchParams }: Props) {
  const { repo, id } = await params;
  const monorepo = await requireMonorepo(repo);
  preloadMainHealth(monorepo.name);
  const run = await (await viewerSource()).getRun(monorepo.name, decodeURIComponent(id));
  if (!run) notFound();
  const tab = pickTab((await searchParams).aba, REPORT_TABS);
  const { report } = run;
  const timeline = buildTimeline(report);
  const base = runHref(monorepo.name, run.id);
  return (
    <>
      <PageHeader
        title={`Execução ${run.id}`}
        status={<StatusBadge status={report.verdict} />}
        actions={
          report.run.url && (
            <ButtonLink href={report.run.url} variant="ghost" rel="noreferrer">
              <ExternalLink size={16} aria-hidden /> Ver no GitHub
            </ButtonLink>
          )
        }
      >
        <span>{EVENT_LABEL[report.run.event]}</span>
        {run.prNumber !== null && (
          <Link className="sep" href={prHref(monorepo.name, run.prNumber)}>
            {" "}
            PR #{run.prNumber}
          </Link>
        )}
        <span className="sep"> commit</span> <Sha sha={report.run.sha} />
        <span className="sep">
          {" "}
          <Time iso={report.run.started_at} />
        </span>
        <span className="sep num"> {formatDuration(timeline.durationMs)}</span>
        <span className="sep"> engine {report.engine.version}</span>
      </PageHeader>
      <MainRedBanner monorepo={monorepo} />
      <RunDevFindings report={report} />
      <ReportTabs report={report} base={base} active={tab} />
      {tab === "resumo" ? (
        <div className="stack">
          <WhyFailed report={report} />
          <DeliveryActions report={report} />
          <VersionsPanel report={report} />
          <RunSummary timeline={timeline} />
        </div>
      ) : (
        <Suspense fallback={<PanelSkeleton />}>
          <LoadedTabContent run={run} base={base} active={tab} />
        </Suspense>
      )}
    </>
  );
}
