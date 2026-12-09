import { Facet, FilterPanel, type FacetOption } from "@/components/ui/Facet";
import { Panel } from "@/components/ui/Panel";
import type { MonorepoData } from "@/features/monorepos/load";
import { HEALTH_LABEL, HEALTH_TONE } from "@/features/monorepos/health";
import { HEALTHS } from "@/features/monorepos/filters";
import { plural } from "@/lib/format";
import type { Tone } from "@/lib/labels";
import { targetsHref } from "@/lib/routes";
import { filterTargets, targetFacet, targetFilterHref, type TargetFilters } from "./filters";
import { TargetTable } from "./TargetTable";

type Key = "stack" | "health";

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Seção "Targets" do monorepo: as unidades (apps, libs, services), com filtros por stack e saúde. */
export function TargetsView({ data, filters }: { data: MonorepoData; filters: TargetFilters }) {
  const all = data.targets;
  const base = targetsHref(data.monorepo.name);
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
      href: targetFilterHref(base, filters, { [key]: toggle(selected, v.key) }),
    }));
  };
  const stacks = [...new Set(all.map((t) => t.plan.stack))].sort();
  const active = filters.q || filters.stack.length + filters.health.length > 0;
  return (
    <div className="monorepos-layout">
      <FilterPanel
        clearHref={active ? base : null}
        active={filters.stack.length + filters.health.length}
      >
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
      <Panel
        title={`${plural(visible.length, "target", "targets")} de ${all.length}`}
        hint="Unidades do monorepo (apps, libs, services) e a imagem de cada uma por ambiente."
        flush
      >
        <TargetTable targets={visible} />
      </Panel>
    </div>
  );
}
