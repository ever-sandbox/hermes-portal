import { deriveEnvironmentFlow } from "@/features/environments/derive";
import type { Deployment, Monorepo, RunRecord, Team } from "@/lib/data/types";
import {
  environmentSync,
  healthFromVerdict,
  overallSync,
  type EnvironmentSync,
  type Health,
  type Sync,
} from "./health";

export interface MonorepoSummary {
  monorepo: Monorepo;
  team: Team | null;
  latest: RunRecord | null;
  runCount: number;
  openPullRequests: number;
  /** Targets conhecidos (união dos planos das execuções). */
  targetCount: number;
  health: Health;
  sync: Sync;
  environments: EnvironmentSync[];
}

function countTargets(runs: RunRecord[]): number {
  return new Set(runs.flatMap((run) => run.report.plan.targets.map((t) => t.id))).size;
}

/** `runs` e `deployments` vêm do mais recente para o mais antigo. */
export function summarizeMonorepo(
  monorepo: Monorepo,
  runs: RunRecord[],
  deployments: Deployment[] = [],
  team: Team | null = null,
): MonorepoSummary {
  const prs = new Set(runs.flatMap((run) => (run.prNumber === null ? [] : [run.prNumber])));
  const latest = runs[0] ?? null;
  const environments = environmentSync(deriveEnvironmentFlow(runs, deployments));
  return {
    monorepo,
    team,
    latest,
    runCount: runs.length,
    openPullRequests: prs.size,
    targetCount: countTargets(runs),
    health: healthFromVerdict(latest?.report.verdict),
    sync: overallSync(environments),
    environments,
  };
}
