import {
  BadgeCheck,
  Crosshair,
  ExternalLink,
  GitPullRequest,
  LayoutDashboard,
  Layers,
  Rocket,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Term } from "@/components/ui/Term";
import type { RepoDevModeState } from "@/features/governance/dev-mode";
import { loadGovernance, repoDevModeFor } from "@/features/governance/load";
import { RepoDevModeBadge } from "@/features/security/DevMode";
import { SecurityLevelTag } from "@/features/security/SecurityPanel";
import { teamName, teamSlug } from "@/features/teams/derive";
import { loadReleases } from "@/features/releases/load";
import { loadTeams } from "@/features/teams/load";
import { MainRedBanner } from "@/features/trunk/MainRedBanner";
import { preloadMainHealth } from "@/features/trunk/load";
import type { Monorepo } from "@/lib/data/types";
import { MONOREPO_SECTIONS, sectionHref, type MonorepoSection } from "@/lib/routes";
import { loadMonorepo, type MonorepoData } from "./load";
import { sectionCounts } from "./section-page";
import { SYNC_HELP } from "./health";
import { HealthPill, SyncPill } from "./StatusPills";

const ICONS: Record<MonorepoSection, LucideIcon> = {
  visao: LayoutDashboard,
  targets: Crosshair,
  ambientes: Layers,
  candidatas: BadgeCheck,
  prs: GitPullRequest,
  execucoes: Rocket,
  releases: Tag,
};

function MonorepoHeader({ data, devMode }: { data: MonorepoData; devMode: RepoDevModeState }) {
  const { monorepo, summary } = data;
  return (
    <PageHeader
      title={monorepo.name}
      status={
        <>
          <HealthPill health={summary.health} />
          <Term label={`Sincronia. ${SYNC_HELP}`}>
            <SyncPill sync={summary.sync} />
          </Term>
          {devMode.kind === "active" && <RepoDevModeBadge state={devMode} />}
        </>
      }
      actions={
        <ButtonLink href={`https://github.com/${monorepo.repo}`} variant="ghost" rel="noreferrer">
          <ExternalLink size={16} aria-hidden /> GitHub
        </ButtonLink>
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
      {devMode.kind !== "active" && <RepoDevModeBadge state={devMode} />}
    </PageHeader>
  );
}

/**
 * Moldura das seções de um monorepo: cabeçalho (saúde, sincronia, time) e as abas das seções,
 * que espelham a barra lateral e mostram quantos itens cada uma tem. O conteúdo recebe os dados
 * já carregados.
 */
export async function MonorepoFrame({
  monorepo,
  section,
  children,
}: {
  monorepo: Monorepo;
  section: MonorepoSection;
  children: (data: MonorepoData) => ReactNode;
}) {
  preloadMainHealth(monorepo.name);
  const [data, releases, governance] = await Promise.all([
    loadTeams().then(({ teams }) => loadMonorepo(monorepo, teams)),
    loadReleases(monorepo.name).catch(() => null),
    loadGovernance(),
  ]);
  const devMode = repoDevModeFor(governance, data.delivery.config);
  const counts = sectionCounts(data, releases);
  return (
    <>
      <MonorepoHeader data={data} devMode={devMode} />
      <MainRedBanner monorepo={monorepo} compact={section !== MONOREPO_SECTIONS[0]?.id} />
      <Tabs
        label={`Seções de ${monorepo.name}`}
        active={section}
        items={MONOREPO_SECTIONS.map((s) => {
          const Icon = ICONS[s.id];
          return {
            id: s.id,
            label: s.label,
            href: sectionHref(monorepo.name, s.id),
            icon: <Icon size={16} aria-hidden />,
            count: counts[s.id],
          };
        })}
      />
      {children(data)}
    </>
  );
}
