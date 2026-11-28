import { listTargets, type TargetSummary } from "@/features/targets/derive";
import { teamFor } from "@/features/teams/derive";
import { getReportSource } from "@/lib/data";
import type { Deployment, Monorepo, RunRecord, Team } from "@/lib/data/types";
import { summarizeMonorepo, type MonorepoSummary } from "./summary";

export interface MonorepoData {
  monorepo: Monorepo;
  team: Team | null;
  runs: RunRecord[];
  deployments: Deployment[];
  summary: MonorepoSummary;
  targets: TargetSummary[];
}

export interface PortalData {
  teams: Team[];
  monorepos: MonorepoData[];
}

/** Carrega um monorepo com execuções, implantações, resumo e targets. */
export async function loadMonorepo(monorepo: Monorepo, teams: Team[]): Promise<MonorepoData> {
  const source = getReportSource();
  const [runs, deployments] = await Promise.all([
    source.listRuns(monorepo.name),
    source.listDeployments(monorepo.name),
  ]);
  const team = teamFor(monorepo, teams);
  return {
    monorepo,
    team,
    runs,
    deployments,
    summary: summarizeMonorepo(monorepo, runs, deployments, team),
    targets: listTargets(monorepo.name, team, runs, deployments),
  };
}

/** Tudo o que as visões gerais precisam (times, monorepos e targets), em paralelo. */
export async function loadPortal(): Promise<PortalData> {
  const source = getReportSource();
  const [monorepos, teams] = await Promise.all([source.listMonorepos(), source.listTeams()]);
  return { teams, monorepos: await Promise.all(monorepos.map((m) => loadMonorepo(m, teams))) };
}

/** Resumo de todos os monorepos. */
export async function loadSummaries(): Promise<{ teams: Team[]; summaries: MonorepoSummary[] }> {
  const { teams, monorepos } = await loadPortal();
  return { teams, summaries: monorepos.map((m) => m.summary) };
}
