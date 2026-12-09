import { deriveDelivery } from "@/features/delivery/derive";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import type { MainHealth } from "@/lib/data/main-state";
import type { DeliveryData, Monorepo, RunRecord, Team } from "@/lib/data/types";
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
  /** Última execução na main (sem PR): é dela que sai a saúde. */
  latestMain: RunRecord | null;
  /** A main está vermelha (status `Hermes CI` da ponta); `null` = não se sabe. */
  mainRed: boolean | null;
  runCount: number;
  /** PRs com execução do Hermes (não necessariamente abertos). */
  openPullRequests: number;
  /** PRs cuja execução mais recente não passou. */
  failingPullRequests: number;
  /** Targets conhecidos (união dos planos das execuções). */
  targetCount: number;
  health: Health;
  sync: Sync;
  environments: EnvironmentSync[];
}

function countTargets(runs: RunRecord[]): number {
  return new Set(runs.flatMap((run) => run.report.plan.targets.map((t) => t.id))).size;
}

/** Execução da main: sem PR e fora da fila de merge. */
export function isMainRun(run: RunRecord): boolean {
  const event = run.report.run.event;
  return run.prNumber === null && event !== "pull_request" && event !== "merge_group";
}

/** PRs cuja execução mais recente (a primeira da lista) não passou. */
function countFailingPullRequests(runs: RunRecord[]): number {
  const seen = new Set<number>();
  let failing = 0;
  for (const run of runs) {
    if (run.prNumber === null || seen.has(run.prNumber)) continue;
    seen.add(run.prNumber);
    if (healthFromVerdict(run.report.verdict) === "degraded") failing += 1;
  }
  return failing;
}

/**
 * Saúde do repositório = saúde da main: main vermelha (status da ponta) é "Degradado"; senão,
 * vale o veredito da última execução na main. PR vermelho não muda a saúde do repositório.
 */
export function mainHealthOf(latestMain: RunRecord | null, main: MainHealth | null): Health {
  if (main?.red) return "degraded";
  const fromRun = healthFromVerdict(latestMain?.report.verdict);
  return fromRun === "unknown" && main?.red === false ? "healthy" : fromRun;
}

/** `runs` vêm do mais recente para o mais antigo. */
export function summarizeMonorepo(
  monorepo: Monorepo,
  runs: RunRecord[],
  delivery: DeliveryData = EMPTY_DELIVERY,
  team: Team | null = null,
  main: MainHealth | null = null,
): MonorepoSummary {
  const prs = new Set(runs.flatMap((run) => (run.prNumber === null ? [] : [run.prNumber])));
  const latest = runs[0] ?? null;
  const latestMain = runs.find(isMainRun) ?? null;
  const environments = environmentSync(deriveDelivery(runs, delivery));
  return {
    monorepo,
    team,
    latest,
    latestMain,
    mainRed: main ? main.red : null,
    runCount: runs.length,
    openPullRequests: prs.size,
    failingPullRequests: countFailingPullRequests(runs),
    targetCount: countTargets(runs),
    health: mainHealthOf(latestMain, main),
    sync: overallSync(environments),
    environments,
  };
}
