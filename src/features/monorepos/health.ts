import type { CheckStatus } from "@/lib/contracts";
import type { Tone } from "@/lib/labels";
import type { EnvironmentFlow } from "@/features/environments/derive";

/** Saúde do monorepo, no espírito do Argo CD, derivada do veredito da última execução. */
export type Health = "healthy" | "degraded" | "unknown";

export const HEALTH_LABEL: Record<Health, string> = {
  healthy: "Saudável",
  degraded: "Degradado",
  unknown: "Desconhecido",
};

export const HEALTH_TONE: Record<Health, Tone> = {
  healthy: "ok",
  degraded: "bad",
  unknown: "neutral",
};

export function healthFromVerdict(verdict: CheckStatus | null | undefined): Health {
  if (!verdict) return "unknown";
  if (verdict === "passed" || verdict === "waived") return "healthy";
  if (verdict.startsWith("skipped:")) return "unknown";
  return "degraded";
}

/** Sincronia de um ambiente: igual ao estágio anterior, com promoção pendente ou sem dados. */
export type Sync = "synced" | "pending" | "unknown";

export const SYNC_LABEL: Record<Sync, string> = {
  synced: "Sincronizado",
  pending: "Promoção pendente",
  unknown: "Sem dados",
};

export const SYNC_TONE: Record<Sync, Tone> = {
  synced: "ok",
  pending: "warn",
  unknown: "neutral",
};

export interface EnvironmentSync {
  name: string;
  sync: Sync;
  sha: string | null;
}

export function environmentSync(flow: EnvironmentFlow): EnvironmentSync[] {
  const pendingTargets = new Set(flow.pending.map((p) => p.to));
  return flow.environments.map((stage) => {
    let sync: Sync = "synced";
    if (!stage.sha) sync = "unknown";
    else if (pendingTargets.has(stage.name)) sync = "pending";
    return { name: stage.name, sync, sha: stage.sha };
  });
}

/** Resumo do monorepo: pendente vence; sincronizado só se todos os ambientes têm dados. */
export function overallSync(envs: EnvironmentSync[]): Sync {
  if (envs.some((env) => env.sync === "pending")) return "pending";
  if (envs.length > 0 && envs.every((env) => env.sync === "synced")) return "synced";
  return "unknown";
}
