import type { RunRecord } from "./types";

/** Mais recente primeiro, pelo início da execução. */
export function sortRuns(runs: RunRecord[]): RunRecord[] {
  return [...runs].sort((a, b) => b.report.run.started_at.localeCompare(a.report.run.started_at));
}
