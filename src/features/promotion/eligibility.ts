import type { DeliveryEnvironment, DeliveryView } from "@/features/delivery/derive";
import type { EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import { versionOf, type VersionInfo } from "./versions";

/**
 * "Pode receber": para cada ambiente com `promove_de`, os targets cujo digest na origem
 * difere do destino, e se dá para pedir a promoção agora.
 */

export interface PromotionItem {
  target: string;
  /** O que está no destino hoje (sai). */
  current: VersionInfo;
  /** O que está na origem (entra). */
  next: VersionInfo;
}

/**
 * - `frozen`: destino em `ciclo.entrega.pausar` (sem botão);
 * - `open-pr`: já existe PR de promoção/candidata aberto para o destino (mostra o PR);
 * - `up-to-date`: nada diferente na origem;
 * - `ready`: pode pedir a promoção;
 * - `no-source`: `promove_de` aponta para um ambiente que não existe.
 */
export type PlanStatus = "frozen" | "open-pr" | "up-to-date" | "ready" | "no-source";

export interface PromotionPlan {
  env: EnvironmentConfig;
  source: string;
  /** Destino de produção: a promoção gera uma candidata (aceite antes de entrar). */
  production: boolean;
  status: PlanStatus;
  items: PromotionItem[];
  openPr: PromotionPullRequest | null;
}

/** PR aberto que já leva algo para o destino (promoção ou candidata). */
export function openPromotionFor(env: DeliveryEnvironment): PromotionPullRequest | null {
  return env.pending.find((p) => p.kind === "promotion" || p.kind === "candidate") ?? null;
}

/** Targets com digest na origem diferente do destino (origem sem imagem não conta). */
export function eligibleItems(
  source: DeliveryEnvironment,
  dest: DeliveryEnvironment,
  view: Pick<DeliveryView, "targets" | "candidates">,
): PromotionItem[] {
  return view.targets.flatMap((target) => {
    const from = source.cells.find((c) => c.target === target);
    const to = dest.cells.find((c) => c.target === target);
    if (!from?.digest || from.digest === to?.digest) return [];
    return [
      {
        target,
        current: versionOf(to, dest.config.production, view.candidates),
        next: versionOf(from, source.config.production, view.candidates),
      },
    ];
  });
}

function statusOf(
  env: EnvironmentConfig,
  hasSource: boolean,
  openPr: PromotionPullRequest | null,
  items: PromotionItem[],
): PlanStatus {
  if (!hasSource) return "no-source";
  if (env.frozen) return "frozen";
  if (openPr) return "open-pr";
  return items.length === 0 ? "up-to-date" : "ready";
}

/** Um plano por ambiente com `promove_de`, na ordem do ciclo; `only` filtra um target. */
export function promotionPlans(view: DeliveryView, only?: string): PromotionPlan[] {
  return view.environments.flatMap((dest): PromotionPlan[] => {
    const from = dest.config.promotesFrom;
    if (!from) return [];
    const source = view.environments.find((e) => e.config.name === from);
    const all = source ? eligibleItems(source, dest, view) : [];
    const items = only ? all.filter((i) => i.target === only) : all;
    const openPr = openPromotionFor(dest);
    return [
      {
        env: dest.config,
        source: from,
        production: dest.config.production,
        status: statusOf(dest.config, Boolean(source), openPr, items),
        items,
        openPr,
      },
    ];
  });
}

/** O pedido (ambiente + target ou todos) ainda é permitido? Conferido de novo no servidor. */
export function isAllowed(plans: PromotionPlan[], ambiente: string, target: string): boolean {
  const plan = plans.find((p) => p.env.name === ambiente);
  if (!plan || plan.status !== "ready") return false;
  return target === "" || plan.items.some((i) => i.target === target);
}

/** Acabou de ser pedido daqui e o PR ainda não aparece: esperar (sem botão, com atualização). */
export function awaitingPr(plan: PromotionPlan, requestedEnv: string | null): boolean {
  return plan.status === "ready" && plan.env.name === requestedEnv;
}
