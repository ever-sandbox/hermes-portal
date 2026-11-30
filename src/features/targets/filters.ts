import { HEALTHS, firstParam } from "@/features/monorepos/filters";
import type { Health } from "@/features/monorepos/health";
import type { TargetSummary } from "./derive";

type Params = Record<string, string | string[] | undefined>;

export interface TargetFilters {
  q: string;
  stack: string[];
  health: Health[];
}

const SAFE = /^[A-Za-z0-9._-]{1,60}$/;

function values(value: string | string[] | undefined): string[] {
  const raw = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  return [...new Set(raw.filter((v) => SAFE.test(v)))];
}

export function parseTargetFilters(params: Params): TargetFilters {
  const health = values(params.saude);
  return {
    q: firstParam(params.q),
    stack: values(params.stack),
    health: HEALTHS.filter((h) => health.includes(h)),
  };
}

/** Facetas dos targets de um monorepo (time e monorepo já estão fixos pela URL). */
type Facet = "stack" | "health";

function keyOf(target: TargetSummary, facet: Facet): string {
  return facet === "stack" ? target.plan.stack : target.health;
}

function matches(target: TargetSummary, filters: TargetFilters, skip?: Facet): boolean {
  const needle = filters.q.toLowerCase();
  if (needle && ![target.id, target.plan.path].some((t) => t.toLowerCase().includes(needle))) {
    return false;
  }
  const facets: Facet[] = ["stack", "health"];
  return facets.every((facet) => {
    const selected = filters[facet] as string[];
    return facet === skip || selected.length === 0 || selected.includes(keyOf(target, facet));
  });
}

export function filterTargets(targets: TargetSummary[], filters: TargetFilters): TargetSummary[] {
  return targets.filter((t) => matches(t, filters));
}

/** Contagem de cada valor de uma faceta, respeitando os outros filtros (como o Argo CD). */
export function targetFacet(targets: TargetSummary[], filters: TargetFilters, facet: Facet) {
  const counts = new Map<string, number>();
  for (const t of targets) {
    if (matches(t, filters, facet))
      counts.set(keyOf(t, facet), (counts.get(keyOf(t, facet)) ?? 0) + 1);
  }
  return counts;
}

/** URL da seção de targets (`base`) com uma faceta ligada/desligada, preservando o resto. */
export function targetFilterHref(
  base: string,
  filters: TargetFilters,
  patch: Partial<TargetFilters>,
): string {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.stack.length) params.set("stack", next.stack.join(","));
  if (next.health.length) params.set("saude", next.health.join(","));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
