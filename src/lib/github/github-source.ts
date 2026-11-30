import "server-only";
import { Octokit } from "@octokit/rest";
import { validateReport } from "@/lib/contracts/validate";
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
import { readPoliciesDir } from "@/lib/data/policies-dir";
import { parseAdmins, parseDevMode, parseRepoDevModeAllowed } from "@/lib/data/parse-delivery";
import { extractReportJson, REPORT_ARTIFACT_NAME, SBOM_ARTIFACT_NAME } from "./artifact";
import { TtlCache } from "./cache";
import type { GitHubConfig } from "./config";
import { readDelivery, readFile } from "./delivery";
import { readPromoteWorkflow } from "./promote";
import { readTeamMembership, readTeams } from "./teams";
import { artifactUrls, toReleases } from "./mappers";

const PAGE_SIZE = 30;
/** Overlays e PRs mudam a cada promoção: cache curto. */
const DELIVERY_TTL_MS = 60_000;
const GOVERNANCE_TTL_MS = 5 * 60_000;

interface Repo {
  owner: string;
  repo: string;
}

interface ArtifactRef {
  artifactId: number;
  runId: number;
}

/**
 * Lê relatórios dos artefatos `hermes-report` e releases/implantações do GitHub.
 * Somente leitura: nenhuma chamada altera nada (o disparo da promoção fica em promote.ts, com
 * outro token). Roda apenas no servidor.
 */
export class GitHubSource implements ReportSource {
  readonly kind = "github" as const;
  private readonly octokit: Octokit;
  /** Artefatos são imutáveis: o relatório de um artefato pode ficar em cache. */
  private readonly reports = new Map<number, Promise<RunRecord | null>>();
  private readonly delivery = new TtlCache<DeliveryData>(DELIVERY_TTL_MS);
  private readonly governance = new TtlCache<Governance>(GOVERNANCE_TTL_MS);
  private readonly teams = new TtlCache<TeamDirectory>(GOVERNANCE_TTL_MS);
  /** Quem é admin muda pouco: participação em time fica 5 min em cache. */
  private readonly memberships = new TtlCache<boolean>(GOVERNANCE_TTL_MS);
  private readonly workflows = new TtlCache<WorkflowState>(DELIVERY_TTL_MS);
  /** A aba "Releases" mostra a contagem em toda seção: cache curto para não repetir a chamada. */
  private readonly releases = new TtlCache<Release[]>(DELIVERY_TTL_MS);

  constructor(private readonly config: GitHubConfig) {
    this.octokit = new Octokit({ auth: config.token, userAgent: "hermes-portal" });
  }

  async listMonorepos(): Promise<Monorepo[]> {
    return this.config.repos.map((repo) => ({
      name: repo.split("/")[1] ?? repo,
      repo,
      description: null,
    }));
  }

  /** Times da org (API de times), com reserva em arquivo; cache de 5 min. */
  async listTeams(): Promise<TeamDirectory> {
    return this.teams.get("teams", () =>
      readTeams(this.octokit, this.config.repos, this.config.teamsFile),
    );
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    const target = this.resolve(monorepo);
    if (!target) return [];
    const list = (name: string) =>
      this.octokit.rest.actions.listArtifactsForRepo({ ...target, name, per_page: PAGE_SIZE });
    const [{ data }, sbom] = await Promise.all([
      list(REPORT_ARTIFACT_NAME),
      list(SBOM_ARTIFACT_NAME).catch(() => null),
    ]);
    const refs = data.artifacts.flatMap((artifact): ArtifactRef[] => {
      const runId = artifact.workflow_run?.id;
      return !artifact.expired && runId ? [{ artifactId: artifact.id, runId }] : [];
    });
    const sbomUrls = artifactUrls(`${target.owner}/${target.repo}`, sbom?.data.artifacts ?? []);
    const runs = await Promise.all(
      refs.map((ref) =>
        // Uma falha passageira da API (5xx) num artefato não derruba a lista inteira.
        this.cachedRun(monorepo, target, ref).catch((error: unknown) => {
          console.warn(`hermes-portal: execução ${ref.runId} de ${monorepo} indisponível`, error);
          return null;
        }),
      ),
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
    const target = this.resolve(monorepo);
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
    const target = this.resolve(monorepo);
    if (!target) return EMPTY_DELIVERY;
    return this.delivery.get(monorepo, () => readDelivery(this.octokit, target));
  }

  async getGovernance(): Promise<Governance> {
    const source = `${this.config.orgRepo}/hermes-org.yml`;
    return this.governance.get("org", async () => {
      const [owner = "", repo = ""] = this.config.orgRepo.split("/");
      try {
        const text = await readFile(this.octokit, { owner, repo }, "hermes-org.yml");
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
    const target = this.resolve(monorepo);
    if (!target) return "unknown";
    return this.workflows.get(monorepo, () => readPromoteWorkflow(this.octokit, target));
  }

  async isTeamMember(org: string, team: string, login: string): Promise<boolean> {
    const key = `${org}*${team}*${login}`.toLowerCase();
    return this.memberships.get(key, () => readTeamMembership(this.octokit, org, team, login));
  }

  /** Catálogo e relatório reais ficam fora do GitHub: só de `HERMES_PORTAL_POLICIES_DIR`. */
  async getPolicies(): Promise<PoliciesData> {
    return readPoliciesDir(this.config.policiesDir);
  }

  /** Só repositórios configurados são consultados (o nome vem da URL). */
  private resolve(monorepo: string): Repo | null {
    const full = this.config.repos.find((repo) => repo.split("/")[1] === monorepo);
    const [owner, repo] = full?.split("/") ?? [];
    return owner && repo ? { owner, repo } : null;
  }

  private cachedRun(monorepo: string, target: Repo, ref: ArtifactRef): Promise<RunRecord | null> {
    let pending = this.reports.get(ref.artifactId);
    if (!pending) {
      pending = this.loadRun(monorepo, target, ref);
      this.reports.set(ref.artifactId, pending);
      pending.catch(() => this.reports.delete(ref.artifactId));
    }
    return pending;
  }

  private async loadRun(
    monorepo: string,
    target: Repo,
    { artifactId, runId }: ArtifactRef,
  ): Promise<RunRecord | null> {
    const zip = await this.octokit.rest.actions.downloadArtifact({
      ...target,
      artifact_id: artifactId,
      archive_format: "zip",
    });
    const text = extractReportJson(new Uint8Array(zip.data as ArrayBuffer));
    const result = text ? validateReport(JSON.parse(text)) : null;
    if (!result?.ok) {
      console.warn(
        `hermes-portal: artefato ${artifactId} de ${monorepo} ignorado (relatório inválido)`,
      );
      return null;
    }
    const run = await this.octokit.rest.actions.getWorkflowRun({ ...target, run_id: runId });
    return {
      id: String(runId),
      monorepo,
      prNumber: run.data.pull_requests?.[0]?.number ?? null,
      branch: run.data.head_branch ?? null,
      report: result.report,
      sbomUrl: null,
    };
  }
}
