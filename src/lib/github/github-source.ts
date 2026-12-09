import "server-only";
import type { Octokit } from "@octokit/rest";
import { sortRuns } from "@/lib/data/sort";
import type { WorkflowState } from "@/lib/data/promotion";
import type {
  DeliveryData,
  Governance,
  Monorepo,
  PoliciesData,
  TeamDirectory,
  Release,
  ReportSource,
  RunRecord,
} from "@/lib/data/types";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import type { MainHealth } from "@/lib/data/main-state";
import type { MetricsState } from "@/lib/data/metrics";
import type { Trail } from "@/lib/data/trail";
import { readPoliciesDir } from "@/lib/data/policies-dir";
import {
  parseAdmins,
  parseDevMode,
  parseOrgRepositories,
  parseRepoDevModeAllowed,
} from "@/lib/data/parse-delivery";
import type { RepoRequestDetail, RepoRequests } from "@/lib/data/repo-requests";
import { errorFields, log } from "@/lib/log";
import { REPORT_ARTIFACT_NAME, SBOM_ARTIFACT_NAME } from "./artifact";
import { TtlCache, mapLimit } from "./cache";
import { githubClient } from "./client";
import type { GitHubConfig } from "./config";
import { readDelivery, readFile } from "./delivery";
import type { Repo } from "./repo-files";
import { MetricsReader, readMainHealth, readTrail } from "./insights";
import { readPromoteWorkflow } from "./promote";
import { readTeamMembership, readTeams } from "./teams";
import { artifactRefs, artifactUrls, toReleases, type ArtifactRef } from "./mappers";
import { monorepoNames } from "./names";
import { readRepoRequest, readRepoRequests } from "./new-repo";
import { ReportCache } from "./reports";

const PAGE_SIZE = 30;
/** Overlays e PRs mudam a cada promoção: cache curto. */
const DELIVERY_TTL_MS = 60_000;
/** Execuções novas aparecem em segundos, sem repetir a listagem a cada página. */
const RUNS_TTL_MS = 20_000;
const GOVERNANCE_TTL_MS = 5 * 60_000;
const DOWNLOADS = 6;
/** Pedidos mudam de estado a cada aceite: cache curto. */
const REQUESTS_TTL_MS = 15_000;

/** Sem repetição (o GitHub não diferencia caixa); a primeira grafia vale. */
function uniqueRepos(repos: string[]): string[] {
  const seen = new Map<string, string>();
  for (const repo of repos) if (!seen.has(repo.toLowerCase())) seen.set(repo.toLowerCase(), repo);
  return [...seen.values()];
}

/**
 * Lê relatórios dos artefatos `hermes-report` e releases/implantações do GitHub.
 * Somente leitura: nenhuma chamada altera nada (o disparo da promoção fica em promote.ts, com
 * outro token). Roda apenas no servidor.
 */
export class GitHubSource implements ReportSource {
  readonly kind = "github" as const;
  readonly governanceRepo: string;
  private readonly octokit: Octokit;
  /** Repositórios do `governanca.repositorios` (hermes-org.yml) mais os de HERMES_PORTAL_REPOS. */
  private readonly monorepos = new TtlCache<Monorepo[]>(GOVERNANCE_TTL_MS);
  private readonly orgFile = new TtlCache<string | null>(GOVERNANCE_TTL_MS);
  private readonly requests = new TtlCache<RepoRequests>(REQUESTS_TTL_MS);
  private readonly reports: ReportCache;
  private readonly runs = new TtlCache<RunRecord[]>(RUNS_TTL_MS);
  private readonly delivery = new TtlCache<DeliveryData>(DELIVERY_TTL_MS);
  private readonly governance = new TtlCache<Governance>(GOVERNANCE_TTL_MS);
  private readonly teams = new TtlCache<TeamDirectory>(GOVERNANCE_TTL_MS);
  /** Quem é admin muda pouco: participação em time fica 5 min em cache. */
  private readonly memberships = new TtlCache<boolean>(GOVERNANCE_TTL_MS);
  private readonly workflows = new TtlCache<WorkflowState>(DELIVERY_TTL_MS);
  /** A aba "Releases" mostra a contagem em toda seção: cache curto para não repetir a chamada. */
  private readonly releases = new TtlCache<Release[]>(DELIVERY_TTL_MS);
  /** Branch padrão quase nunca muda. */
  private readonly branches = new TtlCache<string>(GOVERNANCE_TTL_MS);
  /** Métricas mudam a cada push no branch padrão. */
  private readonly metrics = new TtlCache<MetricsState>(GOVERNANCE_TTL_MS);
  private readonly metricsReader: MetricsReader;
  private readonly mains = new TtlCache<MainHealth | null>(DELIVERY_TTL_MS);
  private readonly trails = new TtlCache<Trail | null>(DELIVERY_TTL_MS);

  constructor(private readonly config: GitHubConfig) {
    this.octokit = githubClient(config.token, "read");
    this.governanceRepo = config.orgRepo;
    this.reports = new ReportCache(this.octokit);
    this.metricsReader = new MetricsReader(this.octokit);
  }

  /** Lista da org (cache de 5 min) mais os extras da env; sem o arquivo, só os extras. */
  async listMonorepos(): Promise<Monorepo[]> {
    return this.monorepos.get("repos", async () => {
      const repos = uniqueRepos([...(await this.orgRepositories()), ...this.config.repos]);
      const names = monorepoNames(repos);
      return repos.map((repo) => ({ name: names.get(repo) ?? repo, repo, description: null }));
    });
  }

  private async orgRepositories(): Promise<string[]> {
    try {
      const text = await this.readOrgFile();
      return text === null ? [] : parseOrgRepositories(text, this.orgRepo().owner);
    } catch (error) {
      log("warn", "github.org_repos_unreadable", { ...errorFields(error) });
      return [];
    }
  }

  private orgRepo(): Repo {
    const [owner = "", repo = ""] = this.config.orgRepo.split("/");
    return { owner, repo };
  }

  private readOrgFile(): Promise<string | null> {
    return this.orgFile.get("org", () => readFile(this.octokit, this.orgRepo(), "hermes-org.yml"));
  }

  /** Times da org (API de times), com reserva em arquivo; cache de 5 min. */
  async listTeams(): Promise<TeamDirectory> {
    return this.teams.get("teams", async () => {
      const repos = (await this.listMonorepos()).map((m) => m.repo);
      return readTeams(this.octokit, repos, this.config.teamsFile);
    });
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    const target = await this.resolve(monorepo);
    return target ? this.runs.get(monorepo, () => this.readRuns(monorepo, target)) : [];
  }

  private async readRuns(monorepo: string, target: Repo): Promise<RunRecord[]> {
    const list = (name: string) =>
      this.octokit.rest.actions.listArtifactsForRepo({ ...target, name, per_page: PAGE_SIZE });
    const [{ data }, sbom] = await Promise.all([
      list(REPORT_ARTIFACT_NAME),
      list(SBOM_ARTIFACT_NAME).catch(() => null),
    ]);
    const sbomUrls = artifactUrls(`${target.owner}/${target.repo}`, sbom?.data.artifacts ?? []);
    const runs = await mapLimit(artifactRefs(data.artifacts), DOWNLOADS, (ref) =>
      this.safeRun(monorepo, target, ref),
    );
    return sortRuns(
      runs.flatMap((run) => (run ? [{ ...run, sbomUrl: sbomUrls.get(run.id) ?? null }] : [])),
    );
  }

  async getRun(monorepo: string, id: string): Promise<RunRecord | null> {
    const runs = await this.listRuns(monorepo);
    return runs.find((run) => run.id === id) ?? null;
  }

  async listReleases(monorepo: string): Promise<Release[]> {
    const target = await this.resolve(monorepo);
    if (!target) return [];
    return this.releases.get(monorepo, async () => {
      const { data } = await this.octokit.rest.repos.listReleases({
        ...target,
        per_page: PAGE_SIZE,
      });
      return toReleases(data);
    });
  }

  async getDelivery(monorepo: string): Promise<DeliveryData> {
    const target = await this.resolve(monorepo);
    if (!target) return EMPTY_DELIVERY;
    return this.delivery.get(monorepo, () => readDelivery(this.octokit, target));
  }

  async getGovernance(): Promise<Governance> {
    const source = `${this.config.orgRepo}/hermes-org.yml`;
    return this.governance.get("org", async () => {
      try {
        const text = await this.readOrgFile();
        if (text === null)
          return {
            devMode: null,
            repoDevModeAllowed: false,
            admins: [],
            source,
            error: "hermes-org.yml não encontrado.",
          };
        return {
          devMode: parseDevMode(text),
          repoDevModeAllowed: parseRepoDevModeAllowed(text),
          admins: parseAdmins(text),
          source,
          error: null,
        };
      } catch (error) {
        return {
          devMode: null,
          repoDevModeAllowed: false,
          admins: [],
          source,
          error: `não foi possível ler: ${(error as Error).message}`,
        };
      }
    });
  }

  /** Leitura com o token somente leitura; cache curto (o engine pode chegar a qualquer hora). */
  async getPromoteWorkflow(monorepo: string): Promise<WorkflowState> {
    const target = await this.resolve(monorepo);
    if (!target) return "unknown";
    return this.workflows.get(monorepo, () => readPromoteWorkflow(this.octokit, target));
  }

  async isTeamMember(org: string, team: string, login: string): Promise<boolean> {
    const key = `${org}*${team}*${login}`.toLowerCase();
    return this.memberships.get(key, () => readTeamMembership(this.octokit, org, team, login));
  }

  async getMetrics(monorepo: string): Promise<MetricsState> {
    const target = await this.resolve(monorepo);
    if (!target) return { kind: "missing" };
    return this.metrics.get(monorepo, async () => {
      const branch = await this.branches.get(monorepo, async () => {
        const { data } = await this.octokit.rest.repos.get({ ...target });
        return data.default_branch;
      });
      return this.metricsReader.read(target, branch);
    });
  }

  async getMainHealth(monorepo: string): Promise<MainHealth | null> {
    const target = await this.resolve(monorepo);
    if (!target) return null;
    return this.mains.get(monorepo, () => readMainHealth(this.octokit, target));
  }

  async getTrail(monorepo: string, pr: number): Promise<Trail | null> {
    const target = await this.resolve(monorepo);
    if (!target) return null;
    return this.trails.get(`${monorepo}#${pr}`, () => readTrail(this.octokit, target, pr));
  }

  /** Catálogo e relatório reais ficam fora do GitHub: só de `HERMES_PORTAL_POLICIES_DIR`. */
  async getPolicies(): Promise<PoliciesData> {
    return readPoliciesDir(this.config.policiesDir);
  }

  /** Pedidos de repositório novo: issues do repositório da org (cache curto). */
  async listRepoRequests(): Promise<RepoRequests> {
    const { owner, repo } = this.orgRepo();
    return this.requests.get("list", async () => {
      try {
        const requests = await readRepoRequests(this.octokit, { owner, repo });
        return { owner, repo: this.config.orgRepo, requests, error: null };
      } catch (error) {
        log("warn", "github.requests_unreadable", { ...errorFields(error) });
        return { owner, repo: this.config.orgRepo, requests: [], error: "falha" };
      }
    });
  }

  async getRepoRequest(number: number): Promise<RepoRequestDetail | null> {
    return readRepoRequest(this.octokit, this.orgRepo(), number);
  }

  /** Só repositórios configurados são consultados (o nome vem da URL). */
  private async resolve(monorepo: string): Promise<Repo | null> {
    const found = (await this.listMonorepos()).find((m) => m.name === monorepo);
    const [owner, repo] = found?.repo.split("/") ?? [];
    return owner && repo ? { owner, repo } : null;
  }

  /** Uma falha passageira da API (5xx) num artefato não derruba a lista inteira. */
  private async safeRun(
    monorepo: string,
    target: Repo,
    ref: ArtifactRef,
  ): Promise<RunRecord | null> {
    try {
      return await this.reports.get(monorepo, target, ref);
    } catch (error) {
      log("warn", "report.unavailable", { monorepo, run: ref.runId, ...errorFields(error) });
      return null;
    }
  }
}
