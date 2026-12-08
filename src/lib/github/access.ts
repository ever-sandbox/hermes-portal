import "server-only";
import type { Octokit } from "@octokit/rest";
import type { AccessEntry } from "@/lib/data/access-entries";
import { mapLimit } from "./cache";
import { githubClient } from "./client";
import { readTeamMembership } from "./teams";

/** O GitHub recusou o token da pessoa (revogado ou vencido): a sessão acabou. */
export class SessionRefusedError extends Error {}

const status = (error: unknown) => (error as { status?: number }).status;

const CONCURRENCY = 6;

/** Cota estourada também chega como 403: não é falta de acesso, é indisponibilidade. */
function rateLimited(error: unknown): boolean {
  if (status(error) === 429) return true;
  const headers = (error as { response?: { headers?: Record<string, unknown> } }).response?.headers;
  return headers?.["x-ratelimit-remaining"] === "0" || headers?.["retry-after"] !== undefined;
}

async function canRead(octokit: Octokit, full: string): Promise<boolean> {
  const [owner = "", repo = ""] = full.split("/");
  try {
    await octokit.rest.repos.get({ owner, repo });
    return true;
  } catch (error) {
    const code = status(error);
    if (code === 401) throw new SessionRefusedError("token da sessão recusado pelo GitHub");
    if (code === 404 || code === 451 || (code === 403 && !rateLimited(error))) return false;
    throw error;
  }
}

/** Dos repositórios configurados, os que a pessoa lê no GitHub (com o token dela). */
export async function readableRepos(token: string, repos: readonly string[]): Promise<Set<string>> {
  const octokit = githubClient(token, "user");
  const allowed = await mapLimit(repos, CONCURRENCY, (repo) => canRead(octokit, repo));
  return new Set(repos.filter((_, index) => allowed[index]).map((repo) => repo.toLowerCase()));
}

async function orgMember(octokit: Octokit, org: string, login: string): Promise<boolean> {
  // Dono de conta pessoal: o GitHub não deixa usuário e org terem o mesmo nome.
  if (org.toLowerCase() === login.toLowerCase()) return true;
  try {
    const { data } = await octokit.rest.orgs.getMembershipForUser({ org, username: login });
    return data.state === "active";
  } catch (error) {
    if (status(error) === 404) return false;
    throw error;
  }
}

/**
 * `login` é membro ativo de alguma org ou time da lista? Confere com o token do servidor
 * (Members: read). Uma entrada que falha não abre a porta: só vale outra que confirme.
 */
export async function isMemberOfAny(
  octokit: Octokit,
  entries: readonly AccessEntry[],
  login: string,
): Promise<boolean> {
  let failure: unknown = null;
  for (const entry of entries) {
    try {
      const member = entry.team
        ? await readTeamMembership(octokit, entry.org, entry.team, login)
        : await orgMember(octokit, entry.org, login);
      if (member) return true;
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return false;
}

/** A pessoa escreve (push) no repositório? Com o token dela; dúvida = não. */
export async function canWrite(token: string, full: string): Promise<boolean> {
  const [owner = "", repo = ""] = full.split("/");
  try {
    const { data } = await githubClient(token, "user").rest.repos.get({ owner, repo });
    return data.permissions?.push === true;
  } catch (error) {
    if (status(error) === 401)
      throw new SessionRefusedError("token da sessão recusado pelo GitHub");
    return false;
  }
}
