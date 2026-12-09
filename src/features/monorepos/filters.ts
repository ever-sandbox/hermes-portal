import { teamSlug } from "@/features/teams/derive";
import type { Health, Sync } from "./health";
import type { MonorepoSummary } from "./summary";

export type MonorepoViewMode = "tiles" | "list";

export interface MonorepoFilters {
  q: string;
  health: Health[];
  sync: Sync[];
  /** Slugs de time (`sem-time` para monorepos sem dono declarado). */
  team: string[];
  view: MonorepoViewMode;
  /** `?escopo=todos`: todos os repositórios, não só os dos times de quem está vendo. */
  all: boolean;
}

type Params = Record<string, string | string[] | undefined>;

export const HEALTHS: readonly Health[] = ["healthy", "degraded", "unknown"];
export const SYNCS: readonly Sync[] = ["synced", "pending", "unknown"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,40}$/;

function values(value: string | string[] | undefined): string[] {
  return (Array.isArray(value) ? value : [value ?? ""])
    .flatMap((v) => v.split(","))
    .filter(Boolean);
}

function list<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T[] {
  const raw = values(value);
  return allowed.filter((item) => raw.includes(item));
}

export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 80) ?? "";
}

export function parseFilters(params: Params): MonorepoFilters {
  return {
    q: firstParam(params.q),
    health: list(params.saude, HEALTHS),
    sync: list(params.sync, SYNCS),
    team: [...new Set(values(params.time).filter((slug) => SLUG.test(slug)))],
    view: params.ver === "lista" ? "list" : "tiles",
    all: firstParam(params.escopo) === "todos",
  };
}

function matchesText(summary: MonorepoSummary, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  const { name, repo, description } = summary.monorepo;
  return [name, repo, description ?? "", summary.team?.name ?? ""].some((text) =>
    text.toLowerCase().includes(needle),
  );
}

export function applyFilters(summaries: MonorepoSummary[], filters: MonorepoFilters) {
  return summaries.filter(
    (s) =>
      matchesText(s, filters.q) &&
      (filters.health.length === 0 || filters.health.includes(s.health)) &&
      (filters.sync.length === 0 || filters.sync.includes(s.sync)) &&
      (filters.team.length === 0 || filters.team.includes(teamSlug(s.team))),
  );
}

/** Contagem por faceta (sobre a busca de texto), como os filtros laterais do Argo CD. */
export function facetCounts(summaries: MonorepoSummary[], q: string) {
  const base = summaries.filter((s) => matchesText(s, q));
  const count = <K extends "health" | "sync">(key: K, value: MonorepoSummary[K]) =>
    base.filter((s) => s[key] === value).length;
  const team: Record<string, number> = {};
  for (const s of base) team[teamSlug(s.team)] = (team[teamSlug(s.team)] ?? 0) + 1;
  return {
    health: Object.fromEntries(HEALTHS.map((h) => [h, count("health", h)])) as Record<
      Health,
      number
    >,
    sync: Object.fromEntries(SYNCS.map((s) => [s, count("sync", s)])) as Record<Sync, number>,
    team,
  };
}

export const MONOREPOS_PATH = "/monorepos";

/** URL da listagem com uma faceta ligada/desligada, preservando o resto. */
export function toggleHref(filters: MonorepoFilters, patch: Partial<MonorepoFilters>): string {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.team.length) params.set("time", next.team.join(","));
  if (next.health.length) params.set("saude", next.health.join(","));
  if (next.sync.length) params.set("sync", next.sync.join(","));
  if (next.view === "list") params.set("ver", "lista");
  if (next.all) params.set("escopo", "todos");
  const query = params.toString();
  return query ? `${MONOREPOS_PATH}?${query}` : MONOREPOS_PATH;
}

export function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}
