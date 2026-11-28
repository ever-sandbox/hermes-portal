import { SearchX } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { plural } from "@/lib/format";
import { applyFilters, facetCounts, toggleHref, type MonorepoFilters as Filters } from "./filters";
import { loadSummaries } from "./load";
import { MonorepoFilters } from "./MonorepoFilters";
import { MonorepoRows } from "./MonorepoRows";
import { MonorepoTiles } from "./MonorepoTiles";
import { ViewToggle } from "./ViewToggle";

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

/** Lista de monorepos (os "Applications" do Argo CD): blocos ou lista, com filtros laterais. */
export async function MonoreposView({ filters }: { filters: Filters }) {
  const { teams, summaries } = await loadSummaries();
  const visible = applyFilters(summaries, filters);
  const now = Date.now();
  return (
    <>
      <PageHeader title="Monorepos">
        Cada monorepo agrupa vários targets (apps, libs, services) e pertence a um time.
      </PageHeader>
      <div className="monorepos-layout">
        <MonorepoFilters
          filters={filters}
          counts={facetCounts(summaries, filters.q)}
          teams={teams}
        />
        <div>
          <div className="monorepos-toolbar">
            <p className="muted num" aria-live="polite">
              {plural(visible.length, "monorepo", "monorepos")} de {summaries.length}
              {filters.q && ` para “${filters.q}”`}
            </p>
            <ViewToggle filters={filters} />
          </div>
          {visible.length === 0 ? (
            <NoResults filters={filters} total={summaries.length} />
          ) : filters.view === "list" ? (
            <MonorepoRows summaries={visible} now={now} />
          ) : (
            <MonorepoTiles summaries={visible} now={now} />
          )}
        </div>
      </div>
    </>
  );
}
