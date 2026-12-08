import { loadGovernance, repoDevModeFor } from "@/features/governance/load";
import type { MonorepoData } from "@/features/monorepos/load";
import { viewerRole, viewerSource } from "@/lib/data";
import { approverTeams, waitingFor, type WaitingOf, type WaitingViewer } from "./waiting";

export type { WaitingOf } from "./waiting";

const NOBODY: WaitingOf = () => null;

/**
 * Quem está no portal e o que cada PR aberto espera dela. Sem login com GitHub (ou sem PR
 * aberto) não destaca nada. Times citados como aprovadores são conferidos uma vez (cache).
 */
export async function loadWaiting(data: MonorepoData): Promise<WaitingOf> {
  const view = data.delivery;
  if (view.pending.length === 0) return NOBODY;
  const [role, governance, source] = await Promise.all([
    viewerRole(data.monorepo.repo),
    loadGovernance(),
    viewerSource(),
  ]);
  if (!role) return NOBODY;
  const configs = view.environments.map((e) => e.config);
  const teams = new Set<string>();
  for (const { org, team } of approverTeams(configs)) {
    const member = await source.isTeamMember(org, team, role.login).catch(() => false);
    if (member) teams.add(`${org}*${team}`.toLowerCase());
  }
  const viewer: WaitingViewer = { ...role, teams };
  const devMode = repoDevModeFor(governance, view.config).effective;
  return (pr) =>
    waitingFor(pr, configs.find((c) => c.name === pr.environment) ?? null, viewer, devMode);
}
