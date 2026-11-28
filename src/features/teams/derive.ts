import type { Monorepo, Team } from "@/lib/data/types";

export const NO_TEAM_SLUG = "sem-time";
export const NO_TEAM_LABEL = "Sem time";

/** Time dono do monorepo (pelo `<owner>/<nome>`), ou `null` se nenhum time o declara. */
export function teamFor(monorepo: Monorepo, teams: Team[]): Team | null {
  const repo = monorepo.repo.toLowerCase();
  return teams.find((team) => team.monorepos.some((r) => r.toLowerCase() === repo)) ?? null;
}

export function teamSlug(team: Team | null): string {
  return team?.slug ?? NO_TEAM_SLUG;
}

export function teamName(team: Team | null): string {
  return team?.name ?? NO_TEAM_LABEL;
}

export interface TeamGroup<T> {
  team: Team | null;
  items: T[];
}

/**
 * Agrupa itens por time, na ordem dos times declarados; "sem time" por último. Times sem
 * itens também aparecem (um time recém-criado ainda sem relatórios não some da tela).
 */
export function groupByTeam<T extends { team: Team | null }>(
  items: T[],
  teams: Team[],
): TeamGroup<T>[] {
  const groups: TeamGroup<T>[] = teams.map((team) => ({
    team,
    items: items.filter((item) => item.team?.slug === team.slug),
  }));
  const orphans = items.filter((item) => item.team === null);
  return orphans.length > 0 ? [...groups, { team: null, items: orphans }] : groups;
}
