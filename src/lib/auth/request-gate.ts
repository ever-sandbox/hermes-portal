import type { AuthConfig } from "./config";
import { PUBLIC_PATHS } from "./paths";
import { openSession } from "./session";

/**
 * Primeira barreira (middleware): decide antes de qualquer página, RSC, Server Action ou rota.
 * A segunda barreira fica na camada de dados (`lib/data/viewer.ts`) e não depende desta.
 */
export type GateDecision =
  | "pass"
  /** Sem sessão: GET/HEAD vai para a tela de login. */
  | "login"
  /** Sem sessão em qualquer outro método (Server Action, formulário): 401 sem corpo. */
  | "unauthorized"
  /** Configuração inválida: fecha tudo. */
  | "unavailable";

const SAFE_METHODS = new Set(["GET", "HEAD"]);

export function gateRequest(
  request: { method: string; path: string; cookie: string | undefined },
  config: AuthConfig,
): GateDecision {
  const safe = SAFE_METHODS.has(request.method);
  if (config.errors.length > 0) return "unavailable";
  if (config.oauth ? openSession(request.cookie, config.oauth) : config.open) return "pass";
  if (!config.oauth) return "unavailable";
  if (!safe) return "unauthorized";
  return PUBLIC_PATHS.has(request.path) ? "pass" : "login";
}
