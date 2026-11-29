"use server";

import { redirect } from "next/navigation";
import { loadMonorepo } from "@/features/monorepos/load";
import { getReportSource } from "@/lib/data";
import { checkCsrf, endSession } from "@/lib/data/auth";
import { requestPromotion } from "@/lib/data/dispatch";
import { parseDispatchInput, type DispatchResult } from "@/lib/data/promotion";
import { safeBack } from "@/lib/auth/session";
import { isAllowed, promotionPlans } from "./eligibility";
import { resultHref, withoutPromotion } from "./query";

/**
 * Server Actions da promoção. A única ação do portal que sai dele: pede ao Hermes que abra o
 * PR. Confere CSRF, valida as entradas e recalcula no servidor se o destino pode receber.
 */

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
};

/** Só voltar para páginas de monorepo do portal. */
function backOf(form: FormData): string {
  const back = safeBack(field(form, "voltar"));
  return back.startsWith("/monorepos/") ? back : "/monorepos";
}

async function promote(form: FormData): Promise<DispatchResult> {
  if (!(await checkCsrf(form))) return { ok: false, code: "csrf" };
  const input = parseDispatchInput({
    ambiente: form.get("ambiente"),
    target: form.get("target"),
    motivo: form.get("motivo"),
  });
  const name = field(form, "monorepo");
  const monorepo = (await getReportSource().listMonorepos()).find((m) => m.name === name);
  if (!input || !monorepo) return { ok: false, code: "invalid" };
  const data = await loadMonorepo(monorepo, []);
  if (!isAllowed(promotionPlans(data.delivery), input.ambiente, input.target)) {
    return { ok: false, code: "not-allowed" };
  }
  return requestPromotion(monorepo, input);
}

export async function promoteAction(form: FormData): Promise<void> {
  const back = backOf(form);
  const result = await promote(form);
  redirect(resultHref(back, field(form, "ambiente") ?? "", result));
}

export async function logoutAction(form: FormData): Promise<void> {
  const back = withoutPromotion(backOf(form));
  if (await checkCsrf(form)) await endSession();
  redirect(back);
}
