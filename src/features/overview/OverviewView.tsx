import { GitPullRequestArrow, Users } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { PendingPromotions, pendingItems } from "@/features/delivery/PendingPromotions";
import { loadGovernance } from "@/features/governance/load";
import { loadPortal } from "@/features/monorepos/load";
import { MonorepoTiles } from "@/features/monorepos/MonorepoTiles";
import { HEALTH_LABEL, HEALTH_TONE } from "@/features/monorepos/health";
import { HEALTHS } from "@/features/monorepos/filters";
import { RunList } from "@/features/runs/RunList";
import { groupByTeam, teamName, teamSlug } from "@/features/teams/derive";
import { TeamsNotice } from "@/features/teams/TeamsView";
import { getBrand } from "@/lib/brand/manifest";
import { getReportSource } from "@/lib/data";
import { sortRuns } from "@/lib/data/sort";
import { plural } from "@/lib/format";
import { OverviewBand } from "./OverviewBand";

/** Visão geral: todos os times e seus monorepos, com filtro por time (`?time=`). */
export async function OverviewView({ team }: { team: string }) {
  const [{ teams, monorepos, teamsNotice }, { status }] = await Promise.all([
    loadPortal(),
    loadGovernance(),
  ]);
  const scoped = team ? monorepos.filter((m) => teamSlug(m.team) === team) : monorepos;
  const summaries = scoped.map((m) => m.summary);
  const targets = scoped.reduce((sum, m) => sum + m.targets.length, 0);
  const groups = groupByTeam(summaries, teams).filter((g) => !team || teamSlug(g.team) === team);
  const runs = sortRuns(scoped.flatMap((m) => m.runs)).slice(0, 8);
  const now = Date.now();
  const pending = scoped.flatMap((m) =>
    pendingItems(
      m.monorepo.name,
      m.delivery.pending,
      m.delivery.environments.map((e) => e.config),
      m.delivery.candidates,
    ),
  );
  const source = getReportSource().kind === "github" ? "GitHub" : "exemplos locais";
  return (
    <div className="stack">
      <OverviewBand
        brand={getBrand()}
        title="Visão geral"
        subtitle={`Times → monorepos → targets · fonte: ${source}`}
        stats={[
          { label: "Times", value: team ? 1 : teams.length },
          { label: "Monorepos", value: summaries.length },
          { label: "Targets", value: targets },
          ...HEALTHS.map((h) => ({
            label: HEALTH_LABEL[h],
            value: summaries.filter((s) => s.health === h).length,
            tone: HEALTH_TONE[h],
          })),
        ]}
      />
      <TeamsNotice notice={teamsNotice} />
      <nav className="chips" aria-label="Filtrar por time">
        <Link href="/" className="chip" aria-current={!team ? "true" : undefined}>
          Todos os times
        </Link>
        {teams.map((t) => (
          <Link
            key={t.slug}
            href={`/?time=${t.slug}`}
            className="chip"
            aria-current={team === t.slug ? "true" : undefined}
          >
            {t.name}
          </Link>
        ))}
      </nav>
      <Panel
        title="Promoções pendentes"
        icon={<GitPullRequestArrow size={16} aria-hidden />}
        hint="PRs abertos pelo Hermes em todos os monorepos do escopo e o que falta para entrarem."
      >
        <PendingPromotions items={pending} devMode={status === "active"} showMonorepo />
      </Panel>
      {groups.map((group) => (
        <Panel
          key={teamSlug(group.team)}
          title={teamName(group.team)}
          icon={<Users size={16} aria-hidden />}
          hint={`${plural(group.items.length, "monorepo", "monorepos")} · ${plural(
            group.items.reduce((sum, s) => sum + s.targetCount, 0),
            "target",
            "targets",
          )}`}
          actions={
            <ButtonLink href={`/monorepos?time=${teamSlug(group.team)}`} variant="ghost">
              Ver monorepos
            </ButtonLink>
          }
        >
          {group.items.length === 0 ? (
            <EmptyState compact>Nenhum monorepo deste time publicou relatórios ainda.</EmptyState>
          ) : (
            <MonorepoTiles summaries={group.items} now={now} showTeam={false} />
          )}
        </Panel>
      ))}
      <Panel title="Execuções recentes" hint="As 8 mais recentes no escopo selecionado." flush>
        <RunList runs={runs} showMonorepo />
      </Panel>
    </div>
  );
}
