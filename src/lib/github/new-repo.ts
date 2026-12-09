import "server-only";
import type { Octokit } from "@octokit/rest";
import { dispatchErrorCode } from "@/lib/data/promotion";
import {
  REQUEST_LABEL,
  isRequestIssue,
  toRepoRequest,
  toRequestEvents,
  type RawIssue,
  type RawIssueEvent,
  type RepoRequest,
  type RepoRequestDetail,
} from "@/lib/data/repo-requests";
import type { NewRepoResult } from "@/lib/data/new-repo-result";
import { githubClient } from "./client";
import type { Repo } from "./repo-files";

/**
 * Pedido de repositório novo: a segunda (e última) escrita do portal. Abre a issue
 * `hermes: criar <nome>` no repositório da org com o pedido; o workflow `hermes-novo-repo` do
 * engine publica o plano e espera o `/aprovar` de um admin. Qualquer membro da org abre issue
 * (disparar um workflow exigiria escrita). Usa o token de quem clicou (ou o de disparo, em
 * desenvolvimento); nunca o de leitura.
 */

const status = (error: unknown) => (error as { status?: number }).status;

export async function openNewRepoIssue(
  token: string,
  repo: Repo,
  issue: { title: string; body: string },
): Promise<NewRepoResult> {
  const octokit = githubClient(token, "user");
  const create = (labels: string[]) =>
    octokit.request("POST /repos/{owner}/{repo}/issues", { ...repo, ...issue, labels });
  try {
    const { data } = await create([REQUEST_LABEL]).catch((error: unknown) => {
      // Sem triagem, o GitHub costuma ignorar a etiqueta; se recusar, vai sem ela (o workflow a
      // põe pelo título).
      if (status(error) === 403 || status(error) === 422) return create([]);
      throw error;
    });
    return { ok: true, issue: data.number, simulated: false };
  } catch (error) {
    return { ok: false, code: dispatchErrorCode(status(error)), status: status(error) };
  }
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
    if (!isRequestIssue(data as RawIssue)) return null;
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
