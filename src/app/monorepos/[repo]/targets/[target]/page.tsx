import { Clock, HeartPulse, Image as ImageIcon, Recycle, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MainRedBanner } from "@/features/trunk/MainRedBanner";
import { PageHeader } from "@/components/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { Tag } from "@/components/ui/StatusPill";
import { Time } from "@/components/ui/Time";
import { loadMonorepo } from "@/features/monorepos/load";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { HealthPill } from "@/features/monorepos/StatusPills";
import { GateTable } from "@/features/pull-requests/GateTable";
import { parsePromotionQuery } from "@/features/promotion/query";
import { TargetPromotion } from "@/features/promotion/TargetPromotion";
import { targetHistory } from "@/features/targets/derive";
import { TargetEnvironmentsTable, TargetHistoryTable } from "@/features/targets/TargetHistory";
import { teamName } from "@/features/teams/derive";
import { loadTeams } from "@/features/teams/load";
import { CACHE_LABEL } from "@/lib/labels";
import { monorepoHref, runHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string; target: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { repo, target } = await params;
  return { title: `${decodeURIComponent(target)} · ${decodeURIComponent(repo)}` };
}

export default async function TargetPage({ params, searchParams }: Props) {
  const { repo, target: rawTarget } = await params;
  const monorepo = await requireMonorepo(repo);
  const data = await loadMonorepo(monorepo, (await loadTeams()).teams);
  const target = data.targets.find((t) => t.id === decodeURIComponent(rawTarget));
  if (!target) notFound();
  const history = targetHistory(data.runs, target.id);
  const lastGates = target.lastRun?.report.gates.filter((g) => g.target === target.id) ?? [];
  const lastReasons =
    target.lastRun?.report.plan.targets.find((t) => t.id === target.id)?.reasons ?? [];
  return (
    <>
      <PageHeader title={target.id} status={<HealthPill health={target.health} />}>
        <span className="mono">{target.plan.path}</span>
        <Tag>{target.plan.stack}</Tag>
        <span className="sep">
          {" "}
          monorepo <Link href={monorepoHref(monorepo.name)}>{monorepo.name}</Link>
        </span>
      </PageHeader>
      <Suspense fallback={null}>
        <MainRedBanner monorepo={monorepo} />
      </Suspense>
      <StatGrid>
        <StatCard
          label="Saúde"
          icon={<HeartPulse size={14} aria-hidden />}
          footer="pelos gates do target na última execução em que entrou no plano"
        >
          <HealthPill health={target.health} />
        </StatCard>
        <StatCard
          label="Última execução"
          icon={<Clock size={14} aria-hidden />}
          footer={target.lastRun && <Time iso={target.lastRun.report.run.started_at} />}
        >
          {target.lastRun ? (
            <Link href={runHref(monorepo.name, target.lastRun.id)} className="num">
              {target.lastRun.id}
            </Link>
          ) : (
            <span className="muted">nenhuma</span>
          )}
        </StatCard>
        <StatCard label="Cache" icon={<Recycle size={14} aria-hidden />}>
          <span className="stat-text">{CACHE_LABEL[target.cache]}</span>
        </StatCard>
        <StatCard
          label="Time"
          icon={<Users size={14} aria-hidden />}
          footer={`${target.environments.filter((e) => e.digest).length} de ${target.environments.length} ambientes com imagem`}
        >
          <span className="stat-text">{teamName(target.team)}</span>
        </StatCard>
      </StatGrid>
      <div className="stack">
        <TargetPromotion
          data={data}
          target={target.id}
          query={parsePromotionQuery(await searchParams)}
        />
        <Panel
          title="Imagem por ambiente"
          icon={<ImageIcon size={16} aria-hidden />}
          hint="Versão em cada ambiente (lida do repositório de implantação), com o build que o publicou e o PR que o levou até lá."
          flush
        >
          <TargetEnvironmentsTable monorepo={monorepo.name} environments={target.environments} />
        </Panel>
        <div className="grid-2">
          <Panel title="Por que entrou no último plano">
            {lastReasons.length === 0 ? (
              <p className="subtle">sem motivo registrado</p>
            ) : (
              <ul className="reasons">
                {lastReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Gates na última execução" flush>
            <GateTable gates={lastGates} />
          </Panel>
        </div>
        <Panel
          title="Histórico"
          hint="Execuções que citam este target, da mais recente para a mais antiga."
          flush
        >
          <TargetHistoryTable monorepo={monorepo.name} history={history} />
        </Panel>
      </div>
    </>
  );
}
