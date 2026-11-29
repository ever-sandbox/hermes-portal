import type { DispatchErrorCode } from "@/lib/data/promotion";
import { DISPATCH_ERROR_MESSAGE } from "@/lib/data/promotion";

/**
 * Estado da promoção na URL (funciona sem JavaScript, como abas e filtros):
 * `?promover=<amb>&alvo=<target>` abre a confirmação; depois do pedido,
 * `?promocao=ok|<erro>&promovido=<amb>&execucao=<id>`; `?login=erro` se o login falhou.
 */

type Param = string | string[] | undefined;

export interface PromotionQuery {
  /** Confirmação aberta: destino e target (`""` = todos os que diferem). */
  open: { env: string; target: string } | null;
  result:
    | { ok: true; env: string; runId: string | null; simulated: boolean }
    | { ok: false; env: string; code: DispatchErrorCode }
    | null;
  loginError: boolean;
}

const one = (value: Param) => (typeof value === "string" ? value : null);

function resultOf(raw: Record<string, Param>): PromotionQuery["result"] {
  const status = one(raw.promocao);
  const env = one(raw.promovido) ?? "";
  if (!status) return null;
  if (status === "ok" || status === "simulado") {
    const runId = one(raw.execucao);
    return {
      ok: true,
      env,
      runId: runId && /^\d+$/.test(runId) ? runId : null,
      simulated: status === "simulado",
    };
  }
  return status in DISPATCH_ERROR_MESSAGE
    ? { ok: false, env, code: status as DispatchErrorCode }
    : null;
}

export function parsePromotionQuery(raw: Record<string, Param>): PromotionQuery {
  const env = one(raw.promover);
  return {
    open: env ? { env, target: one(raw.alvo) ?? "" } : null,
    result: resultOf(raw),
    loginError: one(raw.login) === "erro",
  };
}

export const EMPTY_PROMOTION_QUERY: PromotionQuery = {
  open: null,
  result: null,
  loginError: false,
};

const PROMOTION_PARAMS = ["promover", "alvo", "promocao", "promovido", "execucao", "login"];

/** Caminho sem os parâmetros da promoção (para fechar a confirmação ou voltar). */
export function withoutPromotion(path: string): string {
  const url = new URL(path, "http://portal.invalid");
  for (const key of PROMOTION_PARAMS) url.searchParams.delete(key);
  return `${url.pathname}${url.search}`;
}

/** Caminho que abre a confirmação para o destino (e o target). */
export function openHref(path: string, env: string, target: string): string {
  const url = new URL(withoutPromotion(path), "http://portal.invalid");
  url.searchParams.set("promover", env);
  if (target) url.searchParams.set("alvo", target);
  return `${url.pathname}${url.search}#promover-dialogo`;
}

/** Caminho de volta depois do pedido, com o resultado. */
export function resultHref(
  path: string,
  env: string,
  result: { ok: true; runId: string | null; simulated: boolean } | { ok: false; code: string },
): string {
  const url = new URL(withoutPromotion(path), "http://portal.invalid");
  url.searchParams.set("promovido", env);
  if (result.ok) {
    url.searchParams.set("promocao", result.simulated ? "simulado" : "ok");
    if (result.runId) url.searchParams.set("execucao", result.runId);
  } else {
    url.searchParams.set("promocao", result.code);
  }
  return `${url.pathname}${url.search}#promover`;
}
