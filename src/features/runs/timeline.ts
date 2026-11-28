import type { GateResult, HermesReport, TargetPlan } from "@/lib/contracts";
import { durationMs } from "@/lib/format";

export interface TimelineTarget {
  id: string;
  /** `null` quando a wave cita um target que não está em `plan.targets`. */
  plan: TargetPlan | null;
  gates: GateResult[];
}

export interface TimelineWave {
  index: number;
  targets: TimelineTarget[];
}

export interface Timeline {
  durationMs: number;
  waves: TimelineWave[];
  /** Gates que valem para o repositório inteiro (sem target). */
  repoGates: GateResult[];
  notSelected: TargetPlan[];
  cache: { reused: number; executed: number; unknown: number };
}

export function buildTimeline(report: HermesReport): Timeline {
  const byId = new Map(report.plan.targets.map((t) => [t.id, t]));
  const waves = report.plan.waves.map((ids, index) => ({
    index: index + 1,
    targets: ids.map((id) => ({
      id,
      plan: byId.get(id) ?? null,
      gates: report.gates.filter((g) => g.target === id),
    })),
  }));
  const selected = report.plan.targets.filter((t) => t.selected);
  const count = (status: string) =>
    selected.filter((t) => (t.cache ?? "unknown") === status).length;
  return {
    durationMs: durationMs(report.run.started_at, report.run.finished_at),
    waves,
    repoGates: report.gates.filter((g) => !g.target),
    notSelected: report.plan.targets.filter((t) => !t.selected),
    cache: { reused: count("reused"), executed: count("executed"), unknown: count("unknown") },
  };
}
