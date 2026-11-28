import type {
  DeliveryData,
  EnvironmentConfig,
  Overlay,
  PromotionPullRequest,
  RepoConfig,
  RunRecord,
} from "@/lib/data/types";
import { candidateFor, deriveCandidates, type CandidateView } from "@/features/releases/candidates";
import { cellFor, type DeliveryCell } from "./cell";

export type { DeliveryCell } from "./cell";
export { buildFor } from "./cell";

/** Ordem padrão do ciclo do Hermes, usada quando não há `hermes.yml`. */
export const DEFAULT_ENVIRONMENTS = ["dev", "homolog", "prod"] as const;

export interface DeliveryEnvironment {
  config: EnvironmentConfig;
  /** `false` quando o ambiente não vem do `hermes.yml` (inferido dos overlays). */
  declared: boolean;
  cells: DeliveryCell[];
  /** PRs abertos para este ambiente. */
  pending: PromotionPullRequest[];
  lastPromotion: PromotionPullRequest | null;
  lastRollback: PromotionPullRequest | null;
}

export interface DeliveryView {
  config: RepoConfig | null;
  configError: string | null;
  targets: string[];
  environments: DeliveryEnvironment[];
  /** Todos os PRs abertos do Hermes, mais recente primeiro. */
  pending: PromotionPullRequest[];
  /** Rollbacks mergeados, mais recente primeiro. */
  rollbacks: PromotionPullRequest[];
  /** Candidatas (UAT), mais recente primeiro. */
  candidates: CandidateView[];
}

function inferredEnvironment(name: string, previous: string | null): EnvironmentConfig {
  return {
    name,
    promotesFrom: previous,
    automatic: false,
    production: name === "prod",
    smoke: false,
    approvers: [],
    acceptors: [],
    frozen: false,
  };
}

/** Ambientes do `hermes.yml`; sem ele, os padrão e os que aparecem nos overlays. */
export function environmentList(
  config: RepoConfig | null,
  overlays: Overlay[],
): Array<{ config: EnvironmentConfig; declared: boolean }> {
  if (config && config.environments.length > 0) {
    return config.environments.map((env) => ({ config: env, declared: true }));
  }
  const extra = [...new Set(overlays.map((o) => o.environment))]
    .filter((name) => !(DEFAULT_ENVIRONMENTS as readonly string[]).includes(name))
    .sort();
  const names = [...DEFAULT_ENVIRONMENTS, ...extra];
  return names.map((name, i) => ({
    config: inferredEnvironment(name, names[i - 1] ?? null),
    declared: false,
  }));
}

/** Targets com imagem: os que têm overlay ou publicaram imagem em alguma execução. */
function deliveryTargets(runs: RunRecord[], overlays: Overlay[]): string[] {
  const fromRuns = runs.flatMap((run) => (run.report.artifacts ?? []).map((a) => a.target));
  return [...new Set([...overlays.map((o) => o.target), ...fromRuns])].sort();
}

const latest = (prs: PromotionPullRequest[], kind: string, env: string) =>
  prs.find((p) => p.state === "merged" && p.kind === kind && p.environment === env) ?? null;

/** Junta overlays, PRs e relatórios: o que está em cada ambiente e por quê. */
export function deriveDelivery(runs: RunRecord[], data: DeliveryData): DeliveryView {
  const targets = deliveryTargets(runs, data.overlays);
  const envs = environmentList(data.config, data.overlays);
  let previous: DeliveryCell[] = [];
  const environments = envs.map(({ config, declared }) => {
    const cells = targets.map((target) =>
      cellFor(target, config, previous.find((c) => c.target === target) ?? null, data, runs),
    );
    previous = cells;
    const forEnv = data.promotions.filter((p) => p.environment === config.name);
    return {
      config,
      declared,
      cells,
      pending: forEnv.filter((p) => p.state === "open"),
      lastPromotion: latest(forEnv, "promotion", config.name),
      lastRollback: latest(forEnv, "rollback", config.name),
    };
  });
  const digestIn = (env: string, target: string) =>
    environments.find((e) => e.config.name === env)?.cells.find((c) => c.target === target)
      ?.digest ?? null;
  const candidates = deriveCandidates(data, digestIn);
  for (const env of environments) {
    for (const cell of env.cells) {
      const recorded = cell.origin?.candidate ?? null;
      cell.candidate = candidateFor(
        candidates,
        env.config.name,
        cell.target,
        cell.digest,
        recorded,
      );
    }
  }
  return {
    config: data.config,
    configError: data.configError,
    targets,
    environments,
    candidates,
    pending: data.promotions.filter((p) => p.state === "open"),
    rollbacks: data.promotions.filter((p) => p.kind === "rollback" && p.state === "merged"),
  };
}
