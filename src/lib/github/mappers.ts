import "server-only";
import type { Deployment, DeploymentState, Release } from "@/lib/data/types";

const STATES: readonly DeploymentState[] = [
  "success",
  "failure",
  "error",
  "in_progress",
  "queued",
  "pending",
  "inactive",
];

export function toDeploymentState(state: string | undefined): DeploymentState {
  return STATES.find((known) => known === state) ?? "unknown";
}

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

interface RawDeployment {
  id: number;
  environment: string;
  sha: string;
  ref: string;
  created_at: string;
}

export function toDeployment(
  raw: RawDeployment,
  status: { state?: string; environment_url?: string } | undefined,
): Deployment {
  return {
    id: String(raw.id),
    environment: raw.environment,
    sha: raw.sha,
    ref: raw.ref,
    createdAt: raw.created_at,
    state: toDeploymentState(status?.state),
    url: status?.environment_url || null,
  };
}
