/** URLs da área "Novo repositório" (pedidos e o resultado do envio). */

import { NEW_REPO_HOME } from "@/lib/routes";

export { NEW_REPO_HOME };
export const REQUESTS_HOME = `${NEW_REPO_HOME}/pedidos`;
export const requestHref = (n: number) => `${REQUESTS_HOME}/${n}`;

/** Depois do envio: a lista de pedidos com o aviso "pedido enviado" (e a execução, se achou). */
export function pedidoEnviadoHref(
  nome: string,
  result: { runId: string | null; simulated: boolean },
): string {
  const params = new URLSearchParams({ enviado: nome });
  if (result.runId) params.set("execucao", result.runId);
  if (result.simulated) params.set("simulado", "1");
  return `${REQUESTS_HOME}?${params.toString()}`;
}

export interface SentQuery {
  nome: string;
  runId: string | null;
  simulated: boolean;
}

type Param = string | string[] | undefined;
const one = (value: Param) => (typeof value === "string" ? value : null);

/** `?enviado=<nome>&execucao=<id>&simulado=1` → aviso (valores conferidos). */
export function parseSent(query: Record<string, Param>): SentQuery | null {
  const nome = one(query.enviado);
  if (!nome || !/^[a-z][a-z0-9-]{1,62}$/.test(nome)) return null;
  const runId = one(query.execucao);
  return {
    nome,
    runId: runId && /^\d{1,20}$/.test(runId) ? runId : null,
    simulated: one(query.simulado) === "1",
  };
}
