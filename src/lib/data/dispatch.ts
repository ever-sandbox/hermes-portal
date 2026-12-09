import "server-only";
import { limitDispatch } from "@/lib/auth/rate-limit";
import { dispatchPromotion } from "@/lib/github/promote";
import { log } from "@/lib/log";
import { authConfig, csrfToken, currentSession } from "./auth";
import type { DispatchInput, DispatchResult, PromoteCapability } from "./promotion";
import type { Monorepo } from "./types";
import { viewerSource } from "./viewer";

/**
 * Capacidade de promover e o disparo em si. A escolha do token fica aqui: o de quem entrou com
 * GitHub ou o de disparo (desenvolvimento). O token de leitura (`HERMES_PORTAL_TOKEN`) nunca.
 */

export async function getPromoteCapability(monorepo: Monorepo): Promise<PromoteCapability> {
  const source = await viewerSource();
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
export async function dispatchCredentials(): Promise<{
  token: string | null;
  login: string | null;
}> {
  const config = authConfig();
  if (!config.oauth) return { token: config.dispatchToken, login: null };
  const session = await currentSession();
  return { token: session?.token ?? null, login: session?.login ?? null };
}

async function dispatch(monorepo: Monorepo, input: DispatchInput): Promise<DispatchResult> {
  // De novo aqui, não só na página: sessão, participação e leitura do repositório.
  const source = await viewerSource();
  const known = (await source.listMonorepos()).some((m) => m.repo === monorepo.repo);
  if (!known) return { ok: false, code: "invalid" };
  const { token, login } = await dispatchCredentials();
  if (!token) return { ok: false, code: "no-auth" };
  if (limitDispatch(login ?? "token-de-servico") > 0) return { ok: false, code: "too-many" };
  if (source.kind === "fixtures") return { ok: true, runId: null, simulated: true };
  const [owner = "", repo = ""] = monorepo.repo.split("/");
  return dispatchPromotion(token, { owner, repo }, input, login);
}

/** Pede ao Hermes que abra o PR de promoção e registra quem pediu o quê (sem token). */
export async function requestPromotion(
  monorepo: Monorepo,
  input: DispatchInput,
): Promise<DispatchResult> {
  const result = await dispatch(monorepo, input);
  log(result.ok ? "info" : "warn", "promotion.requested", {
    login: (await currentSession())?.login ?? null,
    repo: monorepo.repo,
    environment: input.ambiente,
    target: input.target || "*",
    ok: result.ok,
    result: result.ok ? (result.simulated ? "simulated" : "dispatched") : result.code,
    run: result.ok ? result.runId : null,
  });
  return result;
}
