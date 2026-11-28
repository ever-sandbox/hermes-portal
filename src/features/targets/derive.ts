import type { CacheStatus, GateResult, TargetPlan } from "@/lib/contracts";
import type { RunRecord, Team } from "@/lib/data/types";
import type { DeliveryCell, DeliveryView } from "@/features/delivery/derive";
import { healthFromVerdict, type Health } from "@/features/monorepos/health";
import { worstTone } from "@/features/tree/layout";

/** Saúde do target numa execução: pelos gates dele; sem gates próprios, pelo veredito. */
export function targetHealth(run: RunRecord, target: string): Health {
  const gates = run.report.gates.filter((g) => g.target === target);
  if (gates.length === 0) return healthFromVerdict(run.report.verdict);
  const tone = worstTone(gates);
  if (tone === "bad") return "degraded";
  return tone === "neutral" ? "unknown" : "healthy";
}

export interface TargetSummary {
  id: string;
  monorepo: string;
  team: Team | null;
  plan: TargetPlan;
  /** Última execução em que o target entrou no plano. */
  lastRun: RunRecord | null;
  health: Health;
  cache: CacheStatus;
  /** Digest e origem em cada ambiente (vazio se o target não publica imagem). */
  environments: DeliveryCell[];
}

export interface TargetHistoryEntry {
  run: RunRecord;
  selected: boolean;
  cache: CacheStatus;
  gates: GateResult[];
  health: Health;
}

/** Execuções que citam o target, da mais recente para a mais antiga. */
export function targetHistory(runs: RunRecord[], target: string): TargetHistoryEntry[] {
  return runs.flatMap((run) => {
    const plan = run.report.plan.targets.find((t) => t.id === target);
    if (!plan) return [];
    return [
      {
        run,
        selected: plan.selected,
        cache: plan.cache ?? "unknown",
        gates: run.report.gates.filter((g) => g.target === target),
        health: plan.selected ? targetHealth(run, target) : "unknown",
      },
    ];
  });
}

/** Células do target em cada ambiente (vazio se o target não publica imagem). */
export function targetEnvironments(view: DeliveryView, target: string): DeliveryCell[] {
  return view.environments.flatMap((env) => env.cells.filter((cell) => cell.target === target));
}

/** Todos os targets conhecidos do monorepo (definição mais recente de cada um). */
export function listTargets(
  monorepo: string,
  team: Team | null,
  runs: RunRecord[],
  view: DeliveryView,
): TargetSummary[] {
  const seen = new Map<string, TargetPlan>();
  for (const run of runs) {
    for (const plan of run.report.plan.targets) if (!seen.has(plan.id)) seen.set(plan.id, plan);
  }
  return [...seen.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((plan) => {
      const last = targetHistory(runs, plan.id).find((entry) => entry.selected) ?? null;
      return {
        id: plan.id,
        monorepo,
        team,
        plan,
        lastRun: last?.run ?? null,
        health: last?.health ?? "unknown",
        cache: last?.cache ?? "unknown",
        environments: targetEnvironments(view, plan.id),
      };
    });
}
