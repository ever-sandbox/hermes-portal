import "server-only";
import { validateNewRepoSpec } from "@/lib/contracts/validate-novo";
import { limitDispatch } from "@/lib/auth/rate-limit";
import { openNewRepoIssue } from "@/lib/github/new-repo";
import { log } from "@/lib/log";
import { authConfig, csrfToken, currentSession } from "./auth";
import { dispatchCredentials } from "./dispatch";
import type { NewRepoResult, NewRepoSpec } from "./new-repo-result";
import type { DispatchMode } from "./promotion";
import { newRepoIssue } from "./repo-requests";
import { viewerSource } from "./viewer";

/**
 * Pedido de repositório novo: a segunda escrita do portal (a outra é a promoção) é abrir a issue
 * de pedido no repositório da org. Mesmas proteções: token de quem clicou (nunca o de leitura),
 * limite por pessoa e registro do pedido.
 */

/** Quem pede sem login com GitHub (só desenvolvimento, com o token de disparo). */
export const SERVICE_LOGIN = "token-de-servico";
/** Limite do corpo da issue (o GitHub aceita até 65 536 caracteres). */
export const SPEC_MAX_BYTES = 60_000;

export type NewRepoSpecInput = Omit<NewRepoSpec, "pedido_por">;

export interface NewRepoCapability {
  mode: DispatchMode;
  login: string | null;
  csrf: string;
  simulated: boolean;
  /** `<owner>/<nome>` do repositório da org que recebe o pedido. */
  orgRepo: string | null;
}

export async function getNewRepoCapability(): Promise<NewRepoCapability> {
  const source = await viewerSource();
  const config = authConfig();
  const [session, csrf] = await Promise.all([currentSession(), csrfToken()]);
  return {
    mode: config.oauth ? "oauth" : config.dispatchToken ? "service-token" : "link",
    login: session?.login ?? null,
    csrf,
    simulated: source.kind === "fixtures",
    orgRepo: source.governanceRepo,
  };
}

/** Título e corpo da issue, ou o motivo de recusa (fora do contrato ou grande demais). */
function issuePayload(
  full: NewRepoSpec,
): { title: string; body: string } | { code: "invalid" | "too-large" } {
  const checked = validateNewRepoSpec(full);
  if (!checked.ok) {
    log("warn", "repo.spec_invalid", { errors: checked.errors.slice(0, 5).join("; ") });
    return { code: "invalid" };
  }
  const issue = newRepoIssue(full);
  return Buffer.byteLength(issue.body, "utf-8") > SPEC_MAX_BYTES ? { code: "too-large" } : issue;
}

/** `<owner>/<nome>` do repositório da org como `{ owner, repo }`, se configurado. */
function orgRepoOf(governanceRepo: string | null): { owner: string; repo: string } | null {
  const [owner, repo] = governanceRepo?.split("/") ?? [];
  return owner && repo ? { owner, repo } : null;
}

async function dispatch(spec: NewRepoSpecInput): Promise<NewRepoResult> {
  const source = await viewerSource();
  const { token, login } = await dispatchCredentials();
  if (!token) return { ok: false, code: "no-auth" };
  // Quem pediu vem da sessão, nunca do formulário.
  const requester = login ?? SERVICE_LOGIN;
  const payload = issuePayload({ ...spec, pedido_por: requester });
  if ("code" in payload) return { ok: false, code: payload.code };
  if (limitDispatch(requester) > 0) return { ok: false, code: "too-many" };
  if (source.kind === "fixtures") return { ok: true, issue: null, simulated: true };
  const orgRepo = orgRepoOf(source.governanceRepo);
  if (!orgRepo) return { ok: false, code: "no-org" };
  return openNewRepoIssue(token, orgRepo, payload);
}

/** Pede ao Hermes o repositório novo e registra quem pediu o quê (sem token). */
export async function requestNewRepo(spec: NewRepoSpecInput): Promise<NewRepoResult> {
  const result = await dispatch(spec);
  log(result.ok ? "info" : "warn", "repo.requested", {
    login: (await currentSession())?.login ?? null,
    nome: spec.nome,
    tipo: spec.tipo,
    alvos: spec.alvos.length,
    ok: result.ok,
    result: result.ok ? (result.simulated ? "simulated" : "opened") : result.code,
    issue: result.ok ? result.issue : null,
  });
  return result;
}
