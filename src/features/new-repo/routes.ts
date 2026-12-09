/** URLs da área "Novo repositório" (pedidos e o resultado do envio). */

import { NEW_REPO_HOME } from "@/lib/routes";

export { NEW_REPO_HOME };
export const REQUESTS_HOME = `${NEW_REPO_HOME}/pedidos`;
export const requestHref = (n: number) => `${REQUESTS_HOME}/${n}`;

/**
 * Depois do envio: o próprio pedido (a issue aberta); sem o número (exemplo), a lista de pedidos
 * com o aviso "pedido enviado".
 */
export function pedidoEnviadoHref(
  nome: string,
  result: { issue: number | null; simulated: boolean },
): string {
  if (result.issue) return requestHref(result.issue);
  const params = new URLSearchParams({ enviado: nome });
  if (result.simulated) params.set("simulado", "1");
  return `${REQUESTS_HOME}?${params.toString()}`;
}

export interface SentQuery {
  nome: string;
  simulated: boolean;
}

type Param = string | string[] | undefined;
const one = (value: Param) => (typeof value === "string" ? value : null);

/** `?enviado=<nome>&simulado=1` → aviso (valores conferidos). */
export function parseSent(query: Record<string, Param>): SentQuery | null {
  const nome = one(query.enviado);
  if (!nome || !/^[a-z][a-z0-9-]{1,62}$/.test(nome)) return null;
  return { nome, simulated: one(query.simulado) === "1" };
}
