import "server-only";
import { Octokit } from "@octokit/rest";
import { validateReport } from "@/lib/contracts/validate";
import { sortDeployments, sortRuns } from "@/lib/data/sort";
import type {
  DeliveryData,
  Deployment,
  Governance,
  Monorepo,
  Team,
  Release,
  ReportSource,
  RunRecord,
} from "@/lib/data/types";
import { EMPTY_DELIVERY } from "@/lib/data/delivery";
import { parseDevMode } from "@/lib/data/parse-delivery";
import { extractReportJson, REPORT_ARTIFACT_NAME } from "./artifact";
import { TtlCache } from "./cache";
import type { GitHubConfig } from "./config";
import { readDelivery, readFile } from "./delivery";
import { toDeployment, toReleases } from "./mappers";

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
 * Somente leitura: nenhuma chamada altera nada. Roda apenas no servidor.
 */
export class GitHubSource implements ReportSource {
  readonly kind = "github" as const;
  private readonly octokit: Octokit;
  /** Artefatos são imutáveis: o relatório de um artefato pode ficar em cache. */
  private readonly reports = new Map<number, Promise<RunRecord | null>>();
  private readonly delivery = new TtlCache<DeliveryData>(DELIVERY_TTL_MS);
  private readonly governance = new TtlCache<Governance>(GOVERNANCE_TTL_MS);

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

  /**
   * TODO(times): derivar de times do GitHub (`GET /orgs/{org}/teams/{team}/repos`) ou do
   * CODEOWNERS de cada monorepo. Até lá, todos aparecem como "sem time".
   */
  async listTeams(): Promise<Team[]> {
    return [];
  }

  async listRuns(monorepo: string): Promise<RunRecord[]> {
    const target = this.resolve(monorepo);
    if (!target) return [];
    const { data } = await this.octokit.rest.actions.listArtifactsForRepo({
      ...target,
      name: REPORT_ARTIFACT_NAME,
      per_page: PAGE_SIZE,
    });
    const refs = data.artifacts.flatMap((artifact): ArtifactRef[] => {
      const runId = artifact.workflow_run?.id;
      return !artifact.expired && runId ? [{ artifactId: artifact.id, runId }] : [];
    });
    const runs = await Promise.all(refs.map((ref) => this.cachedRun(monorepo, target, ref)));
    return sortRuns(runs.filter((run): run is RunRecord => run !== null));
  }

  async getRun(monorepo: string, id: string): Promise<RunRecord | null> {
    const runs = await this.listRuns(monorepo);
    return runs.find((run) => run.id === id) ?? null;
  }

  async listReleases(monorepo: string): Promise<Release[]> {
    const target = this.resolve(monorepo);
    if (!target) return [];
    const { data } = await this.octokit.rest.repos.listReleases({ ...target, per_page: PAGE_SIZE });
    return toReleases(data);
  }

  async listDeployments(monorepo: string): Promise<Deployment[]> {
    const target = this.resolve(monorepo);
    if (!target) return [];
    const { data } = await this.octokit.rest.repos.listDeployments({
      ...target,
      per_page: PAGE_SIZE,
    });
    const deployments = await Promise.all(
      data.map(async (deployment) => {
        const statuses = await this.octokit.rest.repos.listDeploymentStatuses({
          ...target,
          deployment_id: deployment.id,
          per_page: 1,
        });
        return toDeployment(deployment, statuses.data[0]);
      }),
    );
    return sortDeployments(deployments);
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
          return { devMode: null, source, error: "hermes-org.yml não encontrado." };
        return { devMode: parseDevMode(text), source, error: null };
      } catch (error) {
        return {
          devMode: null,
          source,
          error: `não foi possível ler: ${(error as Error).message}`,
        };
      }
    });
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
    };
  }
}
