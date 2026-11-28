import "server-only";
import { Octokit } from "@octokit/rest";
import { validateReport } from "@/lib/contracts/validate";
import { sortDeployments, sortRuns } from "@/lib/data/sort";
import type { Deployment, Product, Release, ReportSource, RunRecord } from "@/lib/data/types";
import { extractReportJson, REPORT_ARTIFACT_NAME } from "./artifact";
import type { GitHubConfig } from "./config";
import { toDeployment, toReleases } from "./mappers";

const PAGE_SIZE = 30;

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

  constructor(private readonly config: GitHubConfig) {
    this.octokit = new Octokit({ auth: config.token, userAgent: "hermes-portal" });
  }

  async listProducts(): Promise<Product[]> {
    return this.config.repos.map((repo) => ({
      name: repo.split("/")[1] ?? repo,
      repo,
      description: null,
    }));
  }

  async listRuns(product: string): Promise<RunRecord[]> {
    const target = this.resolve(product);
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
    const runs = await Promise.all(refs.map((ref) => this.cachedRun(product, target, ref)));
    return sortRuns(runs.filter((run): run is RunRecord => run !== null));
  }

  async getRun(product: string, id: string): Promise<RunRecord | null> {
    const runs = await this.listRuns(product);
    return runs.find((run) => run.id === id) ?? null;
  }

  async listReleases(product: string): Promise<Release[]> {
    const target = this.resolve(product);
    if (!target) return [];
    const { data } = await this.octokit.rest.repos.listReleases({ ...target, per_page: PAGE_SIZE });
    return toReleases(data);
  }

  async listDeployments(product: string): Promise<Deployment[]> {
    const target = this.resolve(product);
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

  /** Só repositórios configurados são consultados (o nome vem da URL). */
  private resolve(product: string): Repo | null {
    const full = this.config.repos.find((repo) => repo.split("/")[1] === product);
    const [owner, repo] = full?.split("/") ?? [];
    return owner && repo ? { owner, repo } : null;
  }

  private cachedRun(product: string, target: Repo, ref: ArtifactRef): Promise<RunRecord | null> {
    let pending = this.reports.get(ref.artifactId);
    if (!pending) {
      pending = this.loadRun(product, target, ref);
      this.reports.set(ref.artifactId, pending);
      pending.catch(() => this.reports.delete(ref.artifactId));
    }
    return pending;
  }

  private async loadRun(
    product: string,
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
        `hermes-portal: artefato ${artifactId} de ${product} ignorado (relatório inválido)`,
      );
      return null;
    }
    const run = await this.octokit.rest.actions.getWorkflowRun({ ...target, run_id: runId });
    return {
      id: String(runId),
      product,
      prNumber: run.data.pull_requests?.[0]?.number ?? null,
      branch: run.data.head_branch ?? null,
      report: result.report,
    };
  }
}
