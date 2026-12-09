import "server-only";
import type { Octokit } from "@octokit/rest";
import {
  PROMOTE_WORKFLOW,
  dispatchBody,
  dispatchErrorCode,
  type DispatchInput,
  type DispatchResult,
  type WorkflowState,
} from "@/lib/data/promotion";
import { errorFields, log } from "@/lib/log";
import { githubClient } from "./client";
import { findRun } from "./find-run";
import type { Repo } from "./repo-files";

/**
 * Uma das duas escritas do portal (a outra é pedir repositório, em new-repo.ts): pedir ao Hermes (workflow `hermes-promover.yml`) que abra o PR
 * de promoção. Usa o token de quem clicou ou o token de disparo; nunca o token de leitura.
 */

const status = (error: unknown) => (error as { status?: number }).status;

/** O workflow existe (e está ativo) no repositório? Leitura, com o token somente leitura. */
export async function readPromoteWorkflow(octokit: Octokit, repo: Repo): Promise<WorkflowState> {
  try {
    const { data } = await octokit.rest.actions.getWorkflow({
      ...repo,
      workflow_id: PROMOTE_WORKFLOW,
    });
    return data.state === "active" ? "present" : "disabled";
  } catch (error) {
    if (status(error) === 404) return "missing";
    log("warn", "github.workflow_unreadable", {
      repo: `${repo.owner}/${repo.repo}`,
      ...errorFields(error),
    });
    return "unknown";
  }
}

/** Dispara o workflow no branch padrão; erros do GitHub viram códigos amigáveis. */
export async function dispatchPromotion(
  token: string,
  repo: Repo,
  input: DispatchInput,
  actor: string | null,
): Promise<DispatchResult> {
  const octokit = githubClient(token, "user");
  const since = new Date();
  try {
    const { data } = await octokit.rest.repos.get({ ...repo });
    await octokit.request("POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches", {
      ...repo,
      workflow_id: PROMOTE_WORKFLOW,
      ...dispatchBody(data.default_branch, input),
    });
  } catch (error) {
    return { ok: false, code: dispatchErrorCode(status(error)), status: status(error) };
  }
  const runId = await findRun(octokit, repo, PROMOTE_WORKFLOW, since, actor).catch(() => null);
  return { ok: true, runId, simulated: false };
}
