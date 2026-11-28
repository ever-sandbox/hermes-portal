import type { Deployment, RunRecord } from "./types";

/** Mais recente primeiro, pelo início da execução. */
export function sortRuns(runs: RunRecord[]): RunRecord[] {
  return [...runs].sort((a, b) => b.report.run.started_at.localeCompare(a.report.run.started_at));
}

/** Mais recente primeiro, pela criação da implantação. */
export function sortDeployments(deployments: Deployment[]): Deployment[] {
  return [...deployments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
