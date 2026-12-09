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

/**
 * Começa a ler o estado da main junto com os dados da página. A faixa da main vermelha é
 * renderizada sem Suspense (nada "salta" depois de pintar a página, UX-P1-12); com a leitura
 * disparada cedo, a espera é a maior das leituras, não a soma.
 */
export function preloadMainHealth(monorepo: string): void {
  void loadMainHealth(monorepo);
}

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
