import { PageHeader } from "@/components/PageHeader";
import { Facet, FilterPanel, type FacetOption } from "@/components/ui/Facet";
import { Panel } from "@/components/ui/Panel";
import { loadPortal } from "@/features/monorepos/load";
import { HEALTH_LABEL, HEALTH_TONE } from "@/features/monorepos/health";
import { HEALTHS } from "@/features/monorepos/filters";
import { NO_TEAM_LABEL, NO_TEAM_SLUG } from "@/features/teams/derive";
import { plural } from "@/lib/format";
import type { Tone } from "@/lib/labels";
import { filterTargets, targetFacet, targetsHref, type TargetFilters } from "./filters";
import { TargetTable } from "./TargetTable";

type Key = "stack" | "health" | "monorepo" | "team";

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Todos os targets de todos os monorepos, com filtros por time, monorepo, stack e saúde. */
export async function TargetsView({ filters }: { filters: TargetFilters }) {
  const { teams, monorepos } = await loadPortal();
  const all = monorepos.flatMap((m) => m.targets);
  const visible = filterTargets(all, filters);
  const options = (
    key: Key,
    values: Array<{ key: string; label: string; tone?: Tone }>,
  ): FacetOption[] => {
    const counts = targetFacet(all, filters, key);
    const selected = filters[key] as string[];
    return values.map((v) => ({
      ...v,
      count: counts.get(v.key) ?? 0,
      active: selected.includes(v.key),
      href: targetsHref(filters, { [key]: toggle(selected, v.key) }),
    }));
  };
  const stacks = [...new Set(all.map((t) => t.plan.stack))].sort();
  const hasOrphans = all.some((t) => t.team === null);
  const active =
    filters.q ||
    filters.stack.length + filters.health.length + filters.monorepo.length + filters.team.length >
      0;
  return (
    <>
      <PageHeader title="Targets">
        Unidades construíveis e implantáveis dentro de cada monorepo (apps, libs, services).
      </PageHeader>
      <div className="monorepos-layout">
        <FilterPanel clearHref={active ? "/targets" : null}>
          <Facet
            title="Time"
            options={options("team", [
              ...teams.map((t) => ({ key: t.slug, label: t.name })),
              ...(hasOrphans ? [{ key: NO_TEAM_SLUG, label: NO_TEAM_LABEL }] : []),
            ])}
          />
          <Facet
            title="Monorepo"
            options={options(
              "monorepo",
              monorepos.map((m) => ({ key: m.monorepo.name, label: m.monorepo.name })),
            )}
          />
          <Facet
            title="Stack"
            options={options(
              "stack",
              stacks.map((s) => ({ key: s, label: s })),
            )}
          />
          <Facet
            title="Saúde"
            options={options(
              "health",
              HEALTHS.map((h) => ({ key: h, label: HEALTH_LABEL[h], tone: HEALTH_TONE[h] })),
            )}
          />
        </FilterPanel>
        <Panel title={`${plural(visible.length, "target", "targets")} de ${all.length}`} flush>
          <TargetTable targets={visible} />
        </Panel>
      </div>
    </>
  );
}
