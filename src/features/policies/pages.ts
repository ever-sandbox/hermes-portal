import "server-only";
import { notFound, unstable_rethrow } from "next/navigation";
import { viewerSource } from "@/lib/data";
import { monorepoHref } from "@/lib/routes";
import { canSeePolicies } from "./flag";
import { violationsOf, type RepoViolations } from "./findings";
import { requireAdmin } from "./guard";
import { findOrg, loadPolicies, type OrgState, type PoliciesState } from "./load";

/** Dependências trocáveis nos testes. */
export interface PageDeps {
  check?: () => Promise<boolean>;
  load?: () => Promise<PoliciesState>;
}

export function decodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export interface OrgPage {
  org: OrgState;
  source: string | null;
}

/** Páginas de uma org: 404 sem flag/admin (antes de ler qualquer dado) ou org não auditada. */
export async function requireOrg(raw: string, deps: PageDeps = {}): Promise<OrgPage> {
  await requireAdmin(deps.check ?? canSeePolicies);
  const state = await (deps.load ?? loadPolicies)();
  const org = findOrg(state, decodeParam(raw));
  if (!org) notFound();
  return { org, source: state.source };
}

/** Nome de repositório do GitHub (o que vem da URL). */
const REPO_NAME = /^[A-Za-z0-9._-]+$/;

export interface RepoPage extends OrgPage {
  repo: string;
  violations: RepoViolations | null;
  monorepoHref: string | null;
}

async function portalMonorepo(org: string, repo: string): Promise<string | null> {
  try {
    const wanted = `${org}/${repo}`.toLowerCase();
    const monorepos = await (await viewerSource()).listMonorepos();
    const found = monorepos.find((m) => m.repo.toLowerCase() === wanted);
    return found ? monorepoHref(found.name) : null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

/** `/politicas/<org>/repos/<repo>`: repositório sem violação mostra o estado vazio, não 404. */
export async function requireRepo(
  orgRaw: string,
  repoRaw: string,
  deps: PageDeps & { monorepo?: (org: string, repo: string) => Promise<string | null> } = {},
): Promise<RepoPage> {
  const page = await requireOrg(orgRaw, deps);
  const repo = decodeParam(repoRaw);
  if (!REPO_NAME.test(repo)) notFound();
  const violations = violationsOf(page.org.rows, repo);
  const href = await (deps.monorepo ?? portalMonorepo)(page.org.org, violations?.name ?? repo);
  return { ...page, repo: violations?.name ?? repo, violations, monorepoHref: href };
}

/** Painel "Políticas" na página do monorepo: `null` sem flag/admin (nem lê os dados). */
export interface MonorepoPolicies {
  org: string;
  repo: string;
  audited: boolean;
  violations: RepoViolations | null;
}

export async function monorepoPolicies(
  fullName: string,
  deps: PageDeps = {},
): Promise<MonorepoPolicies | null> {
  if (!(await (deps.check ?? canSeePolicies)())) return null;
  const [owner = "", repo = fullName] = fullName.split("/");
  const org = findOrg(await (deps.load ?? loadPolicies)(), owner);
  if (!org) return { org: owner, repo, audited: false, violations: null };
  return {
    org: org.org,
    repo,
    audited: org.compliance !== null,
    violations: violationsOf(org.rows, repo),
  };
}
