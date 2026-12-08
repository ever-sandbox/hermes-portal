import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { viewerSource } from "@/lib/data";
import type { MainHealth } from "@/lib/data/main-state";
import type { MetricsState } from "@/lib/data/metrics";
import { errorFields, log } from "@/lib/log";

/** Estado da main uma vez por requisição; falha da API = "não se sabe" (sem faixa). */
export const loadMainHealth = cache(async (monorepo: string): Promise<MainHealth | null> => {
  try {
    return await (await viewerSource()).getMainHealth(monorepo);
  } catch (error) {
    unstable_rethrow(error);
    log("warn", "main.unavailable", { monorepo, ...errorFields(error) });
    return null;
  }
});

/** Métricas uma vez por requisição; falha da API vira um motivo mostrado na página. */
export const loadMetrics = cache(async (monorepo: string): Promise<MetricsState> => {
  try {
    return await (await viewerSource()).getMetrics(monorepo);
  } catch (error) {
    unstable_rethrow(error);
    log("warn", "metrics.unavailable", { monorepo, ...errorFields(error) });
    return { kind: "invalid", reason: `não foi possível ler: ${(error as Error).message}` };
  }
});

/** Modo da regra da main vermelha (TBD003) segundo as métricas: `block`, `warn` ou `null`. */
export async function mainRedMode(monorepo: string): Promise<string | null> {
  const state = await loadMetrics(monorepo);
  return state.kind === "ok" ? state.metrics.trunk.limites.main_vermelha : null;
}
