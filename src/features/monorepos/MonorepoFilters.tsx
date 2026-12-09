import { Facet, FilterPanel } from "@/components/ui/Facet";
import { NO_TEAM_LABEL, NO_TEAM_SLUG } from "@/features/teams/derive";
import type { Team } from "@/lib/data/types";
import {
  facetCounts,
  HEALTHS,
  SYNCS,
  toggle,
  toggleHref,
  type MonorepoFilters as Filters,
} from "./filters";
import { HEALTH_LABEL, HEALTH_TONE, SYNC_LABEL, SYNC_TONE } from "./health";

/** Filtros laterais por time, saúde e sincronia. */
export function MonorepoFilters({
  filters,
  counts,
  teams,
}: {
  filters: Filters;
  counts: ReturnType<typeof facetCounts>;
  teams: Team[];
}) {
  const active = filters.health.length + filters.sync.length + filters.team.length > 0 || filters.q;
  const teamOptions = [
    ...teams.map((t) => ({ slug: t.slug, name: t.name })),
    { slug: NO_TEAM_SLUG, name: NO_TEAM_LABEL },
  ]
    .filter(
      (t) =>
        (counts.team[t.slug] ?? 0) > 0 || filters.team.includes(t.slug) || t.slug !== NO_TEAM_SLUG,
    )
    .map((t) => ({
      key: t.slug,
      label: t.name,
      count: counts.team[t.slug] ?? 0,
      active: filters.team.includes(t.slug),
      href: toggleHref(filters, { team: toggle(filters.team, t.slug) }),
    }));
  return (
    <FilterPanel
      clearHref={active ? toggleHref(filters, { q: "", health: [], sync: [], team: [] }) : null}
      active={filters.health.length + filters.sync.length + filters.team.length}
    >
      <Facet title="Time" options={teamOptions} />
      <Facet
        title="Saúde"
        options={HEALTHS.map((h) => ({
          key: h,
          label: HEALTH_LABEL[h],
          tone: HEALTH_TONE[h],
          count: counts.health[h],
          active: filters.health.includes(h),
          href: toggleHref(filters, { health: toggle(filters.health, h) }),
        }))}
      />
      <Facet
        title="Sincronia"
        options={SYNCS.map((s) => ({
          key: s,
          label: SYNC_LABEL[s],
          tone: SYNC_TONE[s],
          count: counts.sync[s],
          active: filters.sync.includes(s),
          href: toggleHref(filters, { sync: toggle(filters.sync, s) }),
        }))}
      />
    </FilterPanel>
  );
}
