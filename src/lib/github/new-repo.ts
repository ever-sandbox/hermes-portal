import "server-only";
import type { Octokit } from "@octokit/rest";
import { dispatchErrorCode } from "@/lib/data/promotion";
import {
  NEW_REPO_WORKFLOW,
  REQUEST_LABEL,
  toRepoRequest,
  toRequestEvents,
  type RawIssue,
  type RawIssueEvent,
  type RepoRequest,
  type RepoRequestDetail,
} from "@/lib/data/repo-requests";
import type { NewRepoResult } from "@/lib/data/new-repo-result";
import { githubClient } from "./client";
import { findRun } from "./find-run";
import type { Repo } from "./repo-files";

/**
 * Pedido de repositório novo: o segundo (e último) disparo do portal. Pede ao
 * `hermes-criar-repo.yml` do repositório da org que valide o spec e abra a issue de aceite.
 * Usa o token de quem clicou (ou o de disparo, em desenvolvimento); nunca o de leitura.
 */

const status = (error: unknown) => (error as { status?: number }).status;

/** O spec vai como texto JSON no input `spec`, sempre da `main`. */
export function newRepoDispatchBody(specJson: string) {
  return { ref: "main", inputs: { spec: specJson } };
}

export async function dispatchNewRepo(
  token: string,
  repo: Repo,
  specJson: string,
  actor: string | null,
): Promise<NewRepoResult> {
  const octokit = githubClient(token, "user");
  const since = new Date();
  try {
    await octokit.request("POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches", {
      ...repo,
      workflow_id: NEW_REPO_WORKFLOW,
      ...newRepoDispatchBody(specJson),
    });
  } catch (error) {
    return { ok: false, code: dispatchErrorCode(status(error)), status: status(error) };
  }
  const runId = await findRun(octokit, repo, NEW_REPO_WORKFLOW, since, actor).catch(() => null);
  return { ok: true, runId, simulated: false };
}

const REQUESTS_PAGE = 50;

/** Pedidos (issues com a etiqueta), do mais novo para o mais antigo. Leitura. */
export async function readRepoRequests(octokit: Octokit, repo: Repo): Promise<RepoRequest[]> {
  const { data } = await octokit.rest.issues.listForRepo({
    ...repo,
    labels: REQUEST_LABEL,
    state: "all",
    sort: "created",
    direction: "desc",
    per_page: REQUESTS_PAGE,
  });
  return (data as RawIssue[]).filter((issue) => !issue.pull_request).map(toRepoRequest);
}

/** Um pedido com a história (eventos da issue); `null` se não é pedido ou não existe. */
export async function readRepoRequest(
  octokit: Octokit,
  repo: Repo,
  number: number,
): Promise<RepoRequestDetail | null> {
  try {
    const { data } = await octokit.rest.issues.get({ ...repo, issue_number: number });
    const request = toRepoRequest(data as RawIssue);
    if ((data as RawIssue).pull_request || !request.labels.includes(REQUEST_LABEL)) return null;
    const events = await octokit.rest.issues
      .listEvents({ ...repo, issue_number: number, per_page: 100 })
      .then(({ data: list }) => toRequestEvents(list as RawIssueEvent[]))
      .catch(() => []);
    return { ...request, events };
  } catch (error) {
    if (status(error) === 404 || status(error) === 410) return null;
    throw error;
  }
}
