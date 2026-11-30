import "server-only";
import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import type { Octokit } from "@octokit/rest";
import type { Team, TeamDirectory } from "@/lib/data/types";
import { mapLimit } from "./cache";

export interface RawTeam {
  slug: string;
  name: string;
}

/** Times da org com os monorepos configurados de cada um (os demais repos são ignorados). */
export function buildTeams(
  org: string,
  teams: Array<{ team: RawTeam; repos: string[] }>,
  configured: string[],
  prefixOrg: boolean,
): Team[] {
  const wanted = new Map(configured.map((repo) => [repo.toLowerCase(), repo]));
  return teams
    .map(({ team, repos }) => ({
      slug: prefixOrg ? `${org.toLowerCase()}-${team.slug}` : team.slug,
      name: team.name,
      monorepos: repos.flatMap((r) => wanted.get(r.toLowerCase()) ?? []),
    }))
    .filter((team) => team.monorepos.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

class NoTeamsError extends Error {}

function status(error: unknown): number | null {
  const value = (error as { status?: unknown } | null)?.status;
  return typeof value === "number" ? value : null;
}

/** Motivo legível de não conseguir ler os times de uma org. */
export function teamsErrorReason(org: string, error: unknown): string {
  if (error instanceof NoTeamsError) return error.message;
  const code = status(error);
  if (code === 403 || code === 401) {
    return `o token não pode ler os times de ${org} (HTTP ${code}: precisa de "Members: read" ou read:org)`;
  }
  if (code === 404) return `${org} não é uma organização visível para o token (HTTP 404)`;
  return `falha ao ler os times de ${org}: ${(error as Error).message}`;
}

async function orgTeams(
  octokit: Octokit,
  org: string,
  configured: string[],
  prefixOrg: boolean,
): Promise<Team[]> {
  const raw = await octokit.paginate(octokit.rest.teams.list, { org, per_page: 100 });
  if (raw.length === 0) throw new NoTeamsError(`${org} não tem times no GitHub`);
  const withRepos = await mapLimit(raw, 4, async (team) => {
    const repos = await octokit.paginate(octokit.rest.teams.listReposInOrg, {
      org,
      team_slug: team.slug,
      per_page: 100,
    });
    return { team, repos: repos.map((r) => r.full_name) };
  });
  return buildTeams(org, withRepos, configured, prefixOrg);
}

async function fileTeams(path: string): Promise<Team[] | null> {
  try {
    return JSON.parse(await readFile(path, "utf-8")) as Team[];
  } catch {
    return null;
  }
}

/**
 * Times da(s) org(s) dos repositórios configurados (API de times). Sem permissão ou sem times
 * que cubram os repos, usa o arquivo `teamsFile` e diz por quê; nunca lança.
 */
export async function readTeams(
  octokit: Octokit,
  configured: string[],
  teamsFile: string,
): Promise<TeamDirectory> {
  const orgs = [...new Set(configured.map((repo) => repo.split("/")[0] ?? ""))];
  const problems: string[] = [];
  const teams: Team[] = [];
  for (const org of orgs) {
    try {
      teams.push(...(await orgTeams(octokit, org, configured, orgs.length > 1)));
    } catch (error) {
      problems.push(teamsErrorReason(org, error));
    }
  }
  if (teams.length > 0) {
    return { teams, origin: "github", notice: problems.length ? problems.join("; ") : null };
  }
  if (problems.length === 0) {
    problems.push(`nenhum time de ${orgs.join(", ")} tem acesso aos monorepos configurados`);
  }
  const fallback = await fileTeams(teamsFile);
  const reason = problems.join("; ");
  const shown = relative(process.cwd(), teamsFile) || teamsFile;
  if (fallback && fallback.length > 0) {
    return { teams: fallback, origin: "file", notice: `${reason}. Usando ${shown}.` };
  }
  return { teams: [], origin: "none", notice: `${reason}; ${shown} também não tem times.` };
}

/**
 * `login` é membro ativo de `org/team`? 404 = não é (ou o time não existe); outros erros
 * (permissão, rede) sobem para quem chamou decidir.
 */
export async function readTeamMembership(
  octokit: Octokit,
  org: string,
  team: string,
  login: string,
): Promise<boolean> {
  try {
    const { data } = await octokit.rest.teams.getMembershipForUserInOrg({
      org,
      team_slug: team,
      username: login,
    });
    return data.state === "active";
  } catch (error) {
    if (status(error) === 404) return false;
    throw error;
  }
}
