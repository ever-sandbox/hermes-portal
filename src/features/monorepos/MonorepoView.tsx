import {
  BadgeCheck,
  Crosshair,
  ExternalLink,
  GitPullRequest,
  Layers,
  Network,
  Rocket,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Tabs } from "@/components/ui/Tabs";
import { DeliveryPanel } from "@/features/delivery/DeliveryPanel";
import { EMPTY_PROMOTION_QUERY, type PromotionQuery } from "@/features/promotion/query";
import { CandidateTable } from "@/features/releases/CandidateTable";
import { SecurityLevelTag } from "@/features/security/SecurityPanel";
import { listPullRequests } from "@/features/pull-requests/explain";
import { PullRequestList } from "@/features/pull-requests/PullRequestList";
import { gateAnchor } from "@/features/pull-requests/GateTable";
import { RunList } from "@/features/runs/RunList";
import { TargetTable } from "@/features/targets/TargetTable";
import { teamName, teamSlug } from "@/features/teams/derive";
import { ResourceTree } from "@/features/tree/ResourceTree";
import { loadTeams } from "@/features/teams/load";
import type { Monorepo } from "@/lib/data/types";
import { EVENT_LABEL } from "@/lib/labels";
import { monorepoHref, releasesHref, runHref, targetHref } from "@/lib/routes";
import { loadMonorepo, type MonorepoData } from "./load";
import { HealthPill, SyncPill } from "./StatusPills";
import { SummaryCards } from "./SummaryCards";

export const MONOREPO_TABS = [
  "arvore",
  "targets",
  "ambientes",
  "candidatas",
  "prs",
  "execucoes",
] as const;
export type MonorepoTab = (typeof MONOREPO_TABS)[number];

function TreePanel({ data }: { data: MonorepoData }) {
  const latest = data.summary.latest;
  const name = data.monorepo.name;
  if (!latest) {
    return (
      <Panel title="Árvore do plano">
        <EmptyState icon={Network} title="Sem execuções">
          A árvore aparece quando o Hermes publicar o primeiro relatório deste monorepo.
        </EmptyState>
      </Panel>
    );
  }
  return (
    <Panel
      title="Árvore do plano"
      flush
      hint={`Execução ${latest.id} · ${EVENT_LABEL[latest.report.run.event]} · waves em colunas; clique num target para o detalhe`}
    >
      <ResourceTree
        report={latest.report}
        nodeHref={(target) =>
          target
            ? targetHref(name, target)
            : `${runHref(name, latest.id)}?aba=gates#${gateAnchor(null)}`
        }
      />
    </Panel>
  );
}

function TabContent({
  data,
  tab,
  env,
  promotion,
}: {
  data: MonorepoData;
  tab: MonorepoTab;
  env: string | null;
  promotion: PromotionQuery;
}) {
  const name = data.monorepo.name;
  if (tab === "arvore") return <TreePanel data={data} />;
  if (tab === "targets") {
    return (
      <Panel
        title="Targets"
        hint="Unidades do monorepo (apps, libs, services) e a imagem de cada uma por ambiente."
        flush
      >
        <TargetTable targets={data.targets} scoped />
      </Panel>
    );
  }
  if (tab === "ambientes") {
    return <DeliveryPanel data={data} requested={env} promotion={promotion} />;
  }
  if (tab === "candidatas") {
    return (
      <Panel
        title="Candidatas"
        hint="Conjunto congelado para produção (infra/releases/candidata-N.yaml), aceite (UAT) e PR de produção."
        flush
      >
        <CandidateTable rows={data.delivery.candidates.map((c) => ({ ...c, monorepo: name }))} />
      </Panel>
    );
  }
  if (tab === "prs") {
    return (
      <Panel title="Pull requests" flush>
        <PullRequestList pullRequests={listPullRequests(data.runs)} monorepo={name} />
      </Panel>
    );
  }
  return (
    <Panel title="Execuções" flush>
      <RunList runs={data.runs} />
    </Panel>
  );
}

/** Página do monorepo no estilo da visão de aplicação do Argo CD. */
export async function MonorepoView({
  monorepo,
  tab,
  env = null,
  promotion = EMPTY_PROMOTION_QUERY,
}: {
  monorepo: Monorepo;
  tab: MonorepoTab;
  env?: string | null;
  promotion?: PromotionQuery;
}) {
  const data = await loadMonorepo(monorepo, (await loadTeams()).teams);
  const { summary } = data;
  const pullRequests = listPullRequests(data.runs);
  const base = monorepoHref(monorepo.name);
  const icon = (Icon: typeof Network) => <Icon size={16} aria-hidden />;
  return (
    <>
      <PageHeader
        title={monorepo.name}
        status={
          <>
            <HealthPill health={summary.health} />
            <SyncPill sync={summary.sync} />
          </>
        }
        actions={
          <>
            <ButtonLink href={releasesHref(monorepo.name)}>
              <Tag size={16} aria-hidden /> Releases
            </ButtonLink>
            <ButtonLink
              href={`https://github.com/${monorepo.repo}`}
              variant="ghost"
              rel="noreferrer"
            >
              <ExternalLink size={16} aria-hidden /> GitHub
            </ButtonLink>
          </>
        }
      >
        <span className="mono">{monorepo.repo}</span>
        {data.delivery.config?.securityLevel && (
          <SecurityLevelTag
            level={data.delivery.config.securityLevel}
            mode={data.delivery.config.securityMode}
          />
        )}
        <Link href={`/monorepos?time=${teamSlug(data.team)}`} className="row">
          <Users size={14} aria-hidden /> {teamName(data.team)}
        </Link>
        {monorepo.description && <span className="sep"> {monorepo.description}</span>}
      </PageHeader>
      <SummaryCards summary={summary} pullRequests={pullRequests} />
      <Tabs
        label="Seções do monorepo"
        active={tab}
        items={[
          { id: "arvore", label: "Árvore", href: `${base}?aba=arvore`, icon: icon(Network) },
          {
            id: "targets",
            label: "Targets",
            href: `${base}?aba=targets`,
            icon: icon(Crosshair),
            count: data.targets.length,
          },
          {
            id: "ambientes",
            label: "Ambientes",
            href: `${base}?aba=ambientes`,
            icon: icon(Layers),
            count: summary.environments.length,
          },
          {
            id: "candidatas",
            label: "Candidatas",
            href: `${base}?aba=candidatas`,
            icon: icon(BadgeCheck),
            count: data.delivery.candidates.length,
          },
          {
            id: "prs",
            label: "Pull requests",
            href: `${base}?aba=prs`,
            icon: icon(GitPullRequest),
            count: pullRequests.length,
          },
          {
            id: "execucoes",
            label: "Execuções",
            href: `${base}?aba=execucoes`,
            icon: icon(Rocket),
            count: data.runs.length,
          },
        ]}
      />
      <TabContent data={data} tab={tab} env={env} promotion={promotion} />
    </>
  );
}
