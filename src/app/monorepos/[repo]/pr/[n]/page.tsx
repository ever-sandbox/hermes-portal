import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MainRedBanner } from "@/features/trunk/MainRedBanner";
import { preloadMainHealth } from "@/features/trunk/load";
import { preloadTrail, TrailPanel } from "@/features/pull-requests/TrailPanel";
import { Sha } from "@/components/Code";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { pickTab } from "@/components/ui/Tabs";
import { Time } from "@/components/ui/Time";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { runsForPullRequest, splitTargets } from "@/features/pull-requests/explain";
import { HermesCiBadge } from "@/features/pull-requests/HermesCiBadge";
import { TargetList } from "@/features/pull-requests/TargetList";
import { REPORT_TABS, ReportTabs } from "@/features/runs/ReportTabs";
import { LoadedTabContent } from "@/features/runs/LoadedTabContent";
import { PanelSkeleton } from "@/components/ui/PageSkeleton";
import { WhyFailed } from "@/features/runs/WhyFailed";
import { RunList } from "@/features/runs/RunList";
import { RunDevFindings } from "@/features/security/DevMode";
import { viewerSource } from "@/lib/data";
import type { RunRecord } from "@/lib/data/types";
import { prHref, runHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string; n: string }>;
  searchParams: Promise<{ aba?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { repo, n } = await params;
  return { title: `PR #${n} · ${decodeURIComponent(repo)}` };
}

function PullRequestSummary({ runs, latest }: { runs: RunRecord[]; latest: RunRecord }) {
  const { selected, skipped } = splitTargets(latest.report);
  return (
    <div className="stack">
      <Panel
        title="Targets selecionados e por quê"
        hint="Por que cada target entrou: o que mudou e o que depende disso."
        flush
      >
        <TargetList targets={selected} empty="Nenhum target selecionado." />
      </Panel>
      <div className="grid-2">
        <Panel title="Fora do plano" flush>
          <TargetList targets={skipped} empty="Todos os targets entraram no plano." />
        </Panel>
        <Panel title="Execuções deste PR" flush>
          <RunList runs={runs} />
        </Panel>
      </div>
    </div>
  );
}

export default async function PullRequestPage({ params, searchParams }: Props) {
  const { repo, n } = await params;
  const monorepo = await requireMonorepo(repo);
  const prNumber = Number(n);
  if (!Number.isInteger(prNumber) || prNumber <= 0) notFound();
  // Faixa da main e caminho até produção sem Suspense (nada salta depois de pintar): as leituras
  // começam aqui, junto com a das execuções.
  preloadMainHealth(monorepo.name);
  preloadTrail(monorepo, prNumber);
  const runs = runsForPullRequest(await (await viewerSource()).listRuns(monorepo.name), prNumber);
  const latest = runs[0];
  if (!latest) notFound();
  const tab = pickTab((await searchParams).aba, REPORT_TABS);
  const { report } = latest;
  const base = prHref(monorepo.name, prNumber);
  return (
    <>
      <PageHeader
        title={runs.find((r) => r.title)?.title ?? `PR #${prNumber}`}
        status={<HermesCiBadge verdict={report.verdict} />}
        actions={
          <ButtonLink
            href={`https://github.com/${monorepo.repo}/pull/${prNumber}`}
            variant="ghost"
            rel="noreferrer"
          >
            <ExternalLink size={16} aria-hidden /> Ver no GitHub
          </ButtonLink>
        }
      >
        <span className="mono">
          #{prNumber} · {latest.branch ?? "branch desconhecida"}
        </span>
        <span className="sep"> commit</span> <Sha sha={report.run.sha} />
        <span className="sep">
          {" "}
          <Time iso={report.run.started_at} />
        </span>
        <Link className="sep" href={runHref(monorepo.name, latest.id)}>
          {" "}
          execução {latest.id}
        </Link>
      </PageHeader>
      <MainRedBanner monorepo={monorepo} />
      <TrailPanel monorepo={monorepo} pr={prNumber} />
      <RunDevFindings report={report} />
      <ReportTabs report={report} base={base} active={tab} />
      {tab === "resumo" ? (
        <div className="stack">
          <WhyFailed report={report} />
          <PullRequestSummary runs={runs} latest={latest} />
        </div>
      ) : (
        <Suspense fallback={<PanelSkeleton />}>
          <LoadedTabContent run={latest} base={base} active={tab} />
        </Suspense>
      )}
    </>
  );
}
