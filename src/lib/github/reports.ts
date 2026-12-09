import "server-only";
import type { Octokit } from "@octokit/rest";
import type { RunRecord } from "@/lib/data/types";
import { log } from "@/lib/log";
import { LruMap } from "@/lib/lru";
import { MAX_ZIP_BYTES, readReport } from "./artifact";
import type { ArtifactRef } from "./mappers";
import type { Repo } from "./repo-files";

const MAX_REPORTS = 600;

/** Relatórios por artefato. Artefatos são imutáveis: o cache não vence, só tem tamanho máximo. */
export class ReportCache {
  private readonly entries = new LruMap<Promise<RunRecord | null>>(MAX_REPORTS);

  constructor(private readonly octokit: Octokit) {}

  get(monorepo: string, repo: Repo, ref: ArtifactRef): Promise<RunRecord | null> {
    const key = `${repo.owner}/${repo.repo}:${ref.artifactId}`.toLowerCase();
    const hit = this.entries.get(key);
    if (hit) return hit;
    const pending = this.load(monorepo, repo, ref);
    this.entries.set(key, pending);
    pending.catch(() => this.entries.delete(key));
    return pending;
  }

  private async load(monorepo: string, repo: Repo, ref: ArtifactRef): Promise<RunRecord | null> {
    const reject = (reason: string) => {
      const { artifactId, runId } = ref;
      log("warn", "report.invalid", { monorepo, artifact: artifactId, run: runId, reason });
      return null;
    };
    if (ref.bytes > MAX_ZIP_BYTES) return reject("artefato grande demais");
    const zip = await this.octokit.rest.actions.downloadArtifact({
      ...repo,
      artifact_id: ref.artifactId,
      archive_format: "zip",
    });
    const result = readReport(new Uint8Array(zip.data as ArrayBuffer));
    if (!result.ok) return reject(result.reason);
    const run = await this.octokit.rest.actions.getWorkflowRun({ ...repo, run_id: ref.runId });
    return {
      id: String(ref.runId),
      monorepo,
      prNumber: run.data.pull_requests?.[0]?.number ?? null,
      branch: run.data.head_branch ?? null,
      // Na execução de pull request, `display_title` é o título do PR (sem chamada extra).
      title: run.data.pull_requests?.length ? (run.data.display_title ?? null) : null,
      report: result.report,
      sbomUrl: null,
    };
  }
}
