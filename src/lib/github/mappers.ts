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
