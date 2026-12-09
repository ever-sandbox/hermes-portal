import { Plus, SearchX } from "lucide-react";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { loadGovernance, repoDevModeFor } from "@/features/governance/load";
import { isAdmin } from "@/features/account/admin";
import { OverviewBand } from "@/features/overview/OverviewBand";
import { TeamsNotice } from "@/features/teams/TeamsNotice";
import { MainRedList } from "@/features/trunk/MainRedBanner";
import { getBrand } from "@/lib/brand/manifest";
import { viewerSource } from "@/lib/data";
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

const NEW_MONOREPO = "/novo/monorepo";
const NEW_SINGLE = "/novo/single";

const TEAMS_ORIGIN = {
  github: "times do GitHub",
  file: "times do teams.json",
  none: "sem times",
} as const;

/** Com a fonte GitHub, lista vazia é falta de leitura: o portal sempre tem repositórios. */
const NOTHING = {
  github: {
    title: "Nenhum monorepo que você possa ler",
    text: "O portal só mostra repositórios que a sua conta lê no GitHub. Peça leitura (read) ao time dono e espere um minuto.",
  },
  fixtures: {
    title: "Nenhum monorepo configurado",
    text: "Adicione exemplos em fixtures/ ou use a fonte GitHub (governanca.repositorios do hermes-org.yml).",
  },
} as const;

function NoResults({ filters, kind }: { filters: Filters; kind: keyof typeof NOTHING | null }) {
  if (kind) {
    return (
      <div className="panel">
        <EmptyState icon={SearchX} title={NOTHING[kind].title}>
          {NOTHING[kind].text}
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="panel">
      <EmptyState
        icon={SearchX}
        title="Nenhum monorepo com estes filtros"
        action={
          <ButtonLink href={toggleHref(filters, { q: "", health: [], sync: [], team: [] })}>
            Limpar filtros
          </ButtonLink>
        }
      >
        Ajuste a busca ou os filtros laterais.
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
  const { kind } = await viewerSource();
  const source = kind === "github" ? "GitHub" : "exemplos locais";
  const admin = await isAdmin();
  return (
    <div className="stack">
      <OverviewBand
        brand={getBrand()}
        title="Monorepos"
        subtitle="Cada monorepo agrupa targets, ambientes, candidatas e execuções."
        info={admin ? `Fonte dos dados: ${source} · ${TEAMS_ORIGIN[teamsOrigin]}` : undefined}
        actions={
          <>
            <ButtonLink href={NEW_MONOREPO} variant="primary">
              <Plus size={16} aria-hidden /> Criar monorepo
            </ButtonLink>
            <ButtonLink href={NEW_SINGLE}>Criar single repo</ButtonLink>
          </>
        }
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
      <Suspense fallback={null}>
        <MainRedList monorepos={inTeams.map((m) => m.monorepo)} />
      </Suspense>
      <AttentionPanel attention={attentionItems(inTeams)} devModes={devModes} />
      <div className="monorepos-layout">
        <MonorepoFilters
          filters={scoped}
          counts={facetCounts(summaries, filters.q)}
          teams={teams}
        />
        <div className="list-main">
          <div className="monorepos-toolbar">
            <p className="muted num" aria-live="polite">
              {plural(visible.length, "monorepo", "monorepos")} de {summaries.length}
              {filters.q && ` para “${filters.q}”`}
            </p>
            <ViewToggle filters={scoped} />
          </div>
          {visible.length === 0 ? (
            <NoResults filters={scoped} kind={summaries.length === 0 ? kind : null} />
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
