import type {
  DeliveryData,
  EnvironmentConfig,
  Overlay,
  OverlayChange,
  PromotionPullRequest,
  RepoConfig,
  RunRecord,
} from "@/lib/data/types";
import { overlayFile } from "@/lib/data/parse-delivery";

/** Ordem padrão do ciclo do Hermes, usada quando não há `hermes.yml`. */
export const DEFAULT_ENVIRONMENTS = ["dev", "homolog", "prod"] as const;

/** O que está num ambiente para um target, e por quê. */
export interface DeliveryCell {
  target: string;
  environment: string;
  overlay: string;
  image: string | null;
  digest: string | null;
  /** Execução de push cujo relatório publicou este digest. */
  build: RunRecord | null;
  /** Imagem assinada (cosign keyless) segundo o relatório do build; `null` sem build. */
  signed: boolean | null;
  change: OverlayChange | null;
  /** PR que levou o digest ao ambiente (promoção ou rollback). */
  pullRequest: PromotionPullRequest | null;
  rollback: boolean;
  /** PR aberto que vai trocar este digest (altera o overlay deste target neste ambiente). */
  incoming: PromotionPullRequest | null;
  /** Mesmo digest do ambiente anterior; `null` no primeiro ambiente ou sem digest. */
  matchesPrevious: boolean | null;
  /** Smoke roda neste ambiente para este target (`smoke: true` + `alvos.smoke`). */
  smoke: boolean;
}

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

/** Execução de push que publicou o digest do target (a mais antiga, se houver várias). */
export function buildFor(runs: RunRecord[], target: string, digest: string | null) {
  if (!digest) return null;
  const matches = runs.filter(
    (run) =>
      run.report.run.event === "push" &&
      (run.report.artifacts ?? []).some((a) => a.target === target && a.digest === digest),
  );
  return matches.at(-1) ?? null;
}

/** Targets com imagem: os que têm overlay ou publicaram imagem em alguma execução. */
function deliveryTargets(runs: RunRecord[], overlays: Overlay[]): string[] {
  const fromRuns = runs.flatMap((run) => (run.report.artifacts ?? []).map((a) => a.target));
  return [...new Set([...overlays.map((o) => o.target), ...fromRuns])].sort();
}

const ROLLBACK_SUBJECT = /^(hermes|chore\(hermes\)): rollback/;

function isRollback(pr: PromotionPullRequest | null, change: OverlayChange | null): boolean {
  return pr ? pr.kind === "rollback" : ROLLBACK_SUBJECT.test(change?.message ?? "");
}

function sameDigest(previous: DeliveryCell | null, digest: string | null): boolean | null {
  return previous?.digest && digest ? previous.digest === digest : null;
}

function overlayFor(data: DeliveryData, target: string, env: string): Overlay {
  const found = data.overlays.find((o) => o.target === target && o.environment === env);
  return (
    found ?? {
      target,
      environment: env,
      path: overlayFile(target, env),
      image: null,
      digest: null,
      change: null,
      origin: null,
    }
  );
}

function signedIn(run: RunRecord, target: string, digest: string | null): boolean {
  const artifact = (run.report.artifacts ?? []).find(
    (a) => a.target === target && a.digest === digest,
  );
  return artifact?.signed === true;
}

function isIncoming(pr: PromotionPullRequest, target: string, env: string): boolean {
  return pr.state === "open" && pr.environment === env && pr.targets.includes(target);
}

function cellFor(
  target: string,
  env: EnvironmentConfig,
  previous: DeliveryCell | null,
  data: DeliveryData,
  runs: RunRecord[],
): DeliveryCell {
  const { path, image, digest, change } = overlayFor(data, target, env.name);
  const pullRequest = data.promotions.find((p) => p.number === change?.prNumber) ?? null;
  const build = buildFor(runs, target, digest);
  return {
    target,
    environment: env.name,
    overlay: path,
    image,
    digest,
    build,
    signed: build ? signedIn(build, target, digest) : null,
    change,
    pullRequest,
    rollback: isRollback(pullRequest, change),
    incoming: data.promotions.find((p) => isIncoming(p, target, env.name)) ?? null,
    matchesPrevious: sameDigest(previous, digest),
    smoke: env.smoke && Boolean(data.config?.smokeTargets.includes(target)),
  };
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
  return {
    config: data.config,
    configError: data.configError,
    targets,
    environments,
    pending: data.promotions.filter((p) => p.state === "open"),
    rollbacks: data.promotions.filter((p) => p.kind === "rollback" && p.state === "merged"),
  };
}
