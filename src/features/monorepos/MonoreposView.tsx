import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { loadGovernance, repoDevModeFor } from "@/features/governance/load";
import { OverviewBand } from "@/features/overview/OverviewBand";
import { TeamsNotice } from "@/features/teams/TeamsNotice";
import { getBrand } from "@/lib/brand/manifest";
import { getReportSource } from "@/lib/data";
import { plural } from "@/lib/format";
import { attentionItems, inScope, teamScope, viewerTeams } from "./attention";
import { AttentionPanel } from "./AttentionPanel";
import {
  HEALTHS,
  applyFilters,
  facetCounts,
  toggleHref,
  type MonorepoFilters as Filters,
} from "./filters";
import { HEALTH_LABEL, HEALTH_TONE } from "./health";
import { loadPortal } from "./load";
import { MonorepoFilters } from "./MonorepoFilters";
import { MonorepoRows } from "./MonorepoRows";
import { MonorepoTiles } from "./MonorepoTiles";
import { ViewToggle } from "./ViewToggle";

const TEAMS_ORIGIN = {
  github: "times do GitHub",
  file: "times do teams.json",
  none: "sem times",
} as const;

function NoResults({ filters, total }: { filters: Filters; total: number }) {
  return (
    <div className="panel">
      <EmptyState
        icon={SearchX}
        title={total === 0 ? "Nenhum monorepo configurado" : "Nenhum monorepo com estes filtros"}
        action={
          total > 0 && (
            <ButtonLink href={toggleHref(filters, { q: "", health: [], sync: [], team: [] })}>
              Limpar filtros
            </ButtonLink>
          )
        }
      >
        {total === 0
          ? "Configure HERMES_PORTAL_REPOS (fonte GitHub) ou adicione exemplos em fixtures/."
          : "Ajuste a busca ou os filtros laterais."}
      </EmptyState>
    </div>
  );
}

/**
 * Início do portal: os monorepos (os "Applications" do Argo CD), o que pede atenção neles e a
 * lista em blocos ou linhas, com filtros laterais. O resto (targets, ambientes, candidatas,
 * execuções, releases) mora dentro de cada monorepo.
 */
export async function MonoreposView({ filters }: { filters: Filters }) {
  const [{ teams, monorepos, teamsOrigin, teamsNotice }, governance, viewer] = await Promise.all([
    loadPortal(),
    loadGovernance(),
    viewerTeams(),
  ]);
  const scope = teamScope(filters.team, viewer);
  const scoped = { ...filters, team: scope };
  const summaries = monorepos.map((m) => m.summary);
  const visible = applyFilters(summaries, scoped);
  const inTeams = inScope(monorepos, scope);
  const devModes = Object.fromEntries(
    monorepos.map((m) => [m.monorepo.name, repoDevModeFor(governance, m.delivery.config)]),
  );
  const now = Date.now();
  const source = getReportSource().kind === "github" ? "GitHub" : "exemplos locais";
  return (
    <div className="stack">
      <OverviewBand
        brand={getBrand()}
        title="Monorepos"
        subtitle={`Cada monorepo agrupa targets, ambientes, candidatas e execuções · fonte: ${source} · ${TEAMS_ORIGIN[teamsOrigin]}`}
        stats={[
          { label: "Monorepos", value: inTeams.length },
          { label: "Targets", value: inTeams.reduce((sum, m) => sum + m.targets.length, 0) },
          ...HEALTHS.map((h) => ({
            label: HEALTH_LABEL[h],
            value: inTeams.filter((m) => m.summary.health === h).length,
            tone: HEALTH_TONE[h],
          })),
        ]}
      />
      <TeamsNotice notice={teamsNotice} />
      <AttentionPanel attention={attentionItems(inTeams)} devModes={devModes} />
      <div className="monorepos-layout">
        <MonorepoFilters
          filters={scoped}
          counts={facetCounts(summaries, filters.q)}
          teams={teams}
        />
        <div>
          <div className="monorepos-toolbar">
            <p className="muted num" aria-live="polite">
              {plural(visible.length, "monorepo", "monorepos")} de {summaries.length}
              {filters.q && ` para “${filters.q}”`}
            </p>
            <ViewToggle filters={scoped} />
          </div>
          {visible.length === 0 ? (
            <NoResults filters={scoped} total={summaries.length} />
          ) : filters.view === "list" ? (
            <MonorepoRows summaries={visible} now={now} devModes={devModes} />
          ) : (
            <MonorepoTiles summaries={visible} now={now} devModes={devModes} />
          )}
        </div>
      </div>
    </div>
  );
}
