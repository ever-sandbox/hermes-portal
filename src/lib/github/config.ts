import "server-only";
import { join } from "node:path";
import { parseAccess, type AccessEntry } from "@/lib/data/access-entries";

export interface GitHubConfig {
  token: string;
  /**
   * Repositórios `<owner>/<nome>` além dos de `governanca.repositorios` do `hermes-org.yml`
   * (`HERMES_PORTAL_REPOS`, opcional quando há `HERMES_PORTAL_ORG_REPO`).
   */
  repos: string[];
  /** Orgs e times que podem entrar (`HERMES_PORTAL_ACCESS`; padrão: donos dos repos). */
  access: AccessEntry[];
  /** Repositório com o `hermes-org.yml` (padrão: `<owner>/.github`). */
  orgRepo: string;
  /** Times de reserva quando a API de times não serve (padrão: `<fixtures>/teams.json`). */
  teamsFile: string;
  /** Pasta local com `catalogo.yml` e `conformidade.json` (nunca vem do GitHub). */
  policiesDir: string | null;
}

const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/;

/** Lê a configuração do ambiente; erros dizem o que falta e como corrigir. */
export function readGitHubConfig(env: NodeJS.ProcessEnv): GitHubConfig {
  const token = env.HERMES_PORTAL_TOKEN?.trim() ?? "";
  if (!token) {
    throw new Error("HERMES_PORTAL_TOKEN vazio: defina um token somente leitura do GitHub.");
  }
  const repos = readRepos(env);
  if (repos.length === 0 && !env.HERMES_PORTAL_ORG_REPO?.trim()) {
    throw new Error(
      "Defina HERMES_PORTAL_ORG_REPO (repositório com o hermes-org.yml, cuja lista governanca.repositorios o portal mostra) ou HERMES_PORTAL_REPOS (<owner>/<nome> separados por vírgula).",
    );
  }
  const orgRepo = readOrgRepo(env, repos);
  return {
    token,
    repos: uniqueRepos(repos),
    access: parseAccess(env.HERMES_PORTAL_ACCESS, [orgRepo, ...repos]),
    orgRepo,
    teamsFile: readTeamsFile(env),
    policiesDir: env.HERMES_PORTAL_POLICIES_DIR?.trim() || null,
  };
}

/** `HERMES_PORTAL_REPOS`: extras além da lista da org (opcional). */
function readRepos(env: NodeJS.ProcessEnv): string[] {
  const repos = (env.HERMES_PORTAL_REPOS ?? "")
    .split(/[,\n]/)
    .map((repo) => repo.trim())
    .filter(Boolean);
  const invalid = repos.filter((repo) => !REPO_PATTERN.test(repo));
  if (invalid.length > 0) {
    throw new Error(
      `HERMES_PORTAL_REPOS inválido (${invalid.join(", ")}): use <owner>/<nome> separados por vírgula.`,
    );
  }
  return repos;
}

/** Sem repetição (o GitHub não diferencia caixa). */
function uniqueRepos(repos: string[]): string[] {
  const seen = new Map<string, string>();
  for (const repo of repos) if (!seen.has(repo.toLowerCase())) seen.set(repo.toLowerCase(), repo);
  return [...seen.values()];
}

/** Repo do `hermes-org.yml`: `HERMES_PORTAL_ORG_REPO` ou `<owner do 1º repo>/.github`. */
function readOrgRepo(env: NodeJS.ProcessEnv, repos: string[]): string {
  const owner = repos[0]?.split("/")[0] ?? "";
  const orgRepo = env.HERMES_PORTAL_ORG_REPO?.trim() || `${owner}/.github`;
  if (!REPO_PATTERN.test(orgRepo)) {
    throw new Error(`HERMES_PORTAL_ORG_REPO inválido (${orgRepo}): use <owner>/<nome>.`);
  }
  return orgRepo;
}

function readTeamsFile(env: NodeJS.ProcessEnv): string {
  const fixtures = env.HERMES_PORTAL_FIXTURES_DIR || join(process.cwd(), "fixtures");
  return env.HERMES_PORTAL_TEAMS_FILE?.trim() || join(fixtures, "teams.json");
}
