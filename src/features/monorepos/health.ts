import type { CheckStatus } from "@/lib/contracts";
import type { Tone } from "@/lib/labels";
import type { DeliveryEnvironment, DeliveryView } from "@/features/delivery/derive";

/** Saúde do monorepo, no espírito do Argo CD, derivada do veredito da última execução. */
export type Health = "healthy" | "degraded" | "unknown";

export const HEALTH_LABEL: Record<Health, string> = {
  healthy: "Saudável",
  degraded: "Degradado",
  unknown: "Sem execuções",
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

/** Sincronia de um ambiente: igual ao anterior, com promoção pendente ou sem dados. */
export type Sync = "synced" | "pending" | "unknown";

export const SYNC_LABEL: Record<Sync, string> = {
  synced: "Sincronizado",
  pending: "Promoção pendente",
  unknown: "Sem dados",
};

/** O que "Sincronia" quer dizer, para o balão ao lado do rótulo (VOC-09). */
export const SYNC_HELP =
  "Se cada ambiente já tem a versão que está no anterior do caminho (dev → homolog → prod). " +
  "Promoção pendente: há versão nova esperando ou um PR de promoção aberto. " +
  "Sem dados: nenhum ambiente tem versão registrada no repositório de implantação.";

export const SYNC_TONE: Record<Sync, Tone> = {
  synced: "ok",
  pending: "warn",
  unknown: "neutral",
};

export interface EnvironmentSync {
  name: string;
  sync: Sync;
}

function syncOf(env: DeliveryEnvironment): Sync {
  if (!env.cells.some((cell) => cell.digest)) return env.pending.length > 0 ? "pending" : "unknown";
  if (env.pending.length > 0) return "pending";
  // Ambiente seguinte com digest diferente (ou ainda sem digest) = algo a promover.
  return env.cells.some((cell) => cell.matchesPrevious === false) ? "pending" : "synced";
}

/** Sincronia de cada ambiente a partir dos overlays e dos PRs abertos. */
export function environmentSync(view: DeliveryView): EnvironmentSync[] {
  return view.environments.map((env) => ({ name: env.config.name, sync: syncOf(env) }));
}

/** Resumo: pendente vence; sincronizado só se algum ambiente tem dados e nenhum pende. */
export function overallSync(envs: EnvironmentSync[]): Sync {
  if (envs.some((env) => env.sync === "pending")) return "pending";
  return envs.some((env) => env.sync === "synced") ? "synced" : "unknown";
}
