import "server-only";
import type { Octokit } from "@octokit/rest";
import { firstParentChain, MAIN_LOOKBACK, walkMain, type MainHealth } from "@/lib/data/main-state";
import {
  MAX_METRICS_BYTES,
  METRICS_ARTIFACT_NAME,
  METRICS_FILE_NAME,
  parseMetrics,
  type MetricsState,
} from "@/lib/data/metrics";
import { pickTrail, type Trail } from "@/lib/data/trail";
import { LruMap } from "@/lib/lru";
import { MAX_ZIP_BYTES, readZipJson } from "./artifact";
import { HERMES_CI } from "./delivery-mappers";
import type { Repo } from "./repo-files";

/**
 * Leituras da Fase C e do ADR 0035: métricas (artefato `hermes-metricas`), estado da main
 * (status `Hermes CI` dos últimos commits) e o caminho até produção (comentário no PR). Todas
 * somente leitura e com número de chamadas limitado.
 */

const status = (error: unknown) => (error as { status?: number } | null)?.status;
const absent = (error: unknown) => status(error) === 404 || status(error) === 409;

interface RawArtifact {
  id: number;
  expired: boolean;
  size_in_bytes?: number;
  created_at?: string | null;
  workflow_run?: { id?: number | null; head_branch?: string | null } | null;
}

/** O artefato de métricas mais novo do branch padrão (não expirado). */
export function latestMetricsArtifact(raw: RawArtifact[], branch: string): RawArtifact | null {
  let best: RawArtifact | null = null;
  for (const artifact of raw) {
    if (artifact.expired || artifact.workflow_run?.head_branch !== branch) continue;
    if (!best || artifact.id > best.id) best = artifact;
  }
  return best;
}

/** Métricas por artefato: artefatos são imutáveis, o cache só tem tamanho máximo. */
const MAX_METRICS = 100;

export class MetricsReader {
  private readonly byArtifact = new LruMap<Promise<MetricsState>>(MAX_METRICS);

  constructor(private readonly octokit: Octokit) {}

  async read(repo: Repo, branch: string): Promise<MetricsState> {
    let list;
    try {
      list = await this.octokit.rest.actions.listArtifactsForRepo({
        ...repo,
        name: METRICS_ARTIFACT_NAME,
        per_page: 30,
      });
    } catch (error) {
      if (absent(error)) return { kind: "missing" };
      throw error;
    }
    const artifact = latestMetricsArtifact(list.data.artifacts, branch);
    if (!artifact) return { kind: "missing" };
    const key = `${repo.owner}/${repo.repo}:${artifact.id}`.toLowerCase();
    const hit = this.byArtifact.get(key);
    if (hit) return hit;
    const pending = this.download(repo, artifact);
    this.byArtifact.set(key, pending);
    pending.catch(() => this.byArtifact.delete(key));
    return pending;
  }

  private async download(repo: Repo, artifact: RawArtifact): Promise<MetricsState> {
    if ((artifact.size_in_bytes ?? 0) > MAX_ZIP_BYTES) {
      return { kind: "invalid", reason: "artefato grande demais" };
    }
    const zip = await this.octokit.rest.actions.downloadArtifact({
      ...repo,
      artifact_id: artifact.id,
      archive_format: "zip",
    });
    const read = readZipJson(
      new Uint8Array(zip.data as ArrayBuffer),
      METRICS_FILE_NAME,
      MAX_METRICS_BYTES,
    );
    if (!read.ok) return { kind: "invalid", reason: read.reason };
    const parsed = parseMetrics(read.data);
    if (!parsed.ok) return { kind: "invalid", reason: parsed.reason };
    const runId = artifact.workflow_run?.id;
    const runUrl = runId
      ? `https://github.com/${repo.owner}/${repo.repo}/actions/runs/${runId}`
      : null;
    return { kind: "ok", metrics: parsed.metrics, runUrl };
  }
}

/** Estado da main: 1 chamada para os commits e até 10 para os status (para no primeiro verde). */
export async function readMainHealth(octokit: Octokit, repo: Repo): Promise<MainHealth | null> {
  let commits;
  try {
    commits = await octokit.rest.repos.listCommits({ ...repo, per_page: MAIN_LOOKBACK });
  } catch (error) {
    if (absent(error)) return null; // repo vazio
    throw error;
  }
  const chain = firstParentChain(
    commits.data.map((c) => ({
      sha: c.sha,
      subject: c.commit.message.split("\n")[0] ?? "",
      parents: c.parents.map((p) => p.sha),
    })),
  );
  return walkMain(chain, async (sha) => {
    const { data } = await octokit.rest.repos.getCombinedStatusForRef({
      ...repo,
      ref: sha,
      per_page: 100,
    });
    const found = data.statuses.find((s) => s.context === HERMES_CI);
    return { state: found?.state ?? null, at: found?.updated_at ?? found?.created_at ?? null };
  });
}

/** Comentário do caminho no PR de código (uma chamada; o Hermes comenta cedo no PR). */
export async function readTrail(octokit: Octokit, repo: Repo, pr: number): Promise<Trail | null> {
  try {
    const { data } = await octokit.rest.issues.listComments({
      ...repo,
      issue_number: pr,
      per_page: 100,
    });
    return pickTrail(data);
  } catch (error) {
    if (absent(error)) return null;
    throw error;
  }
}
