import "server-only";
import { dispatchPromotion } from "@/lib/github/promote";
import { authConfig, csrfToken, currentSession } from "./auth";
import { getReportSource } from "./index";
import type { DispatchInput, DispatchResult, PromoteCapability } from "./promotion";
import type { Monorepo } from "./types";

/**
 * Capacidade de promover e o disparo em si. A escolha do token fica aqui: o de quem entrou com
 * GitHub ou o de disparo (desenvolvimento). O token de leitura (`HERMES_PORTAL_TOKEN`) nunca.
 */

export async function getPromoteCapability(monorepo: Monorepo): Promise<PromoteCapability> {
  const source = getReportSource();
  const config = authConfig();
  const [workflow, session, csrf] = await Promise.all([
    source.getPromoteWorkflow(monorepo.name).catch(() => "unknown" as const),
    currentSession(),
    csrfToken(),
  ]);
  const mode = config.oauth ? "oauth" : config.dispatchToken ? "service-token" : "link";
  return {
    repo: monorepo.repo,
    workflow,
    mode,
    login: session?.login ?? null,
    csrf,
    simulated: source.kind === "fixtures",
    notice: config.notice,
  };
}

/** Token de quem entrou com GitHub ou, sem OAuth, o de disparo. Nunca o de leitura. */
async function dispatchCredentials(): Promise<{ token: string | null; login: string | null }> {
  const config = authConfig();
  if (!config.oauth) return { token: config.dispatchToken, login: null };
  const session = await currentSession();
  return { token: session?.token ?? null, login: session?.login ?? null };
}

/** Pede ao Hermes que abra o PR de promoção. Com fixtures, simula (nada sai do portal). */
export async function requestPromotion(
  monorepo: Monorepo,
  input: DispatchInput,
): Promise<DispatchResult> {
  const { token, login } = await dispatchCredentials();
  if (!token) return { ok: false, code: "no-auth" };
  if (getReportSource().kind === "fixtures") {
    console.info(`hermes-portal: disparo simulado em ${monorepo.repo}`, input);
    return { ok: true, runId: null, simulated: true };
  }
  const [owner = "", repo = ""] = monorepo.repo.split("/");
  return dispatchPromotion(token, { owner, repo }, input, login);
}
