import "server-only";
import type { Release } from "@/lib/data/types";

interface RawRelease {
  tag_name: string;
  name: string | null;
  published_at: string | null;
  prerelease: boolean;
  draft: boolean;
  html_url: string;
  body?: string | null;
}

/** Rascunhos não são publicados; não aparecem no portal. */
export function toReleases(raw: RawRelease[]): Release[] {
  return raw
    .filter((release) => !release.draft)
    .map((release) => ({
      tag: release.tag_name,
      name: release.name || release.tag_name,
      publishedAt: release.published_at,
      prerelease: release.prerelease,
      url: release.html_url,
      body: release.body ?? "",
    }));
}

interface RawArtifact {
  id: number;
  expired: boolean;
  size_in_bytes?: number;
  workflow_run?: { id?: number | null } | null;
}

/** Link de download de cada artefato não expirado, por ID da execução. */
export function artifactUrls(repo: string, artifacts: RawArtifact[]): Map<string, string> {
  const urls = new Map<string, string>();
  for (const artifact of artifacts) {
    const runId = artifact.workflow_run?.id;
    if (artifact.expired || !runId || urls.has(String(runId))) continue;
    urls.set(
      String(runId),
      `https://github.com/${repo}/actions/runs/${runId}/artifacts/${artifact.id}`,
    );
  }
  return urls;
}

export interface ArtifactRef {
  artifactId: number;
  runId: number;
  bytes: number;
}

/** Um artefato por execução: o mais novo (o engine regrava o relatório ao longo dos jobs). */
export function artifactRefs(raw: RawArtifact[]): ArtifactRef[] {
  const newest = new Map<number, ArtifactRef>();
  for (const artifact of raw) {
    const runId = artifact.workflow_run?.id;
    if (artifact.expired || !runId) continue;
    const seen = newest.get(runId);
    if (seen && seen.artifactId > artifact.id) continue;
    newest.set(runId, { artifactId: artifact.id, runId, bytes: artifact.size_in_bytes ?? 0 });
  }
  return [...newest.values()];
}
