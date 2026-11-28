import "server-only";
import type { Octokit } from "@octokit/rest";
import type { DeliveryData, Overlay, PromotionPullRequest } from "@/lib/data/delivery";
import {
  originFile,
  parseOverlay,
  parseOverlayFile,
  parseRepoConfig,
} from "@/lib/data/parse-delivery";
import { parseOrigin } from "@/lib/data/releases";
import { mapLimit } from "./cache";
import {
  hermesCiState,
  labelApprovals,
  reviewApprovals,
  toMergeState,
  toPromotion,
} from "./delivery-mappers";
import { readOpenCandidates, readReleases } from "./releases";
import { CONCURRENCY, lastChange, readFile, repoFiles, type Repo } from "./repo-files";

export { readFile, type Repo } from "./repo-files";

async function readOverlay(
  octokit: Octokit,
  repo: Repo,
  path: string,
  files: Set<string>,
): Promise<Overlay | null> {
  const where = parseOverlayFile(path);
  if (!where) return null;
  const origin = originFile(where.target, where.environment);
  const [source, change, originSource] = await Promise.all([
    readFile(octokit, repo, path),
    lastChange(octokit, repo, path),
    files.has(origin) ? readFile(octokit, repo, origin) : Promise.resolve(null),
  ]);
  const pinned = source ? parseOverlay(source) : { image: null, digest: null };
  return {
    ...where,
    path,
    ...pinned,
    change,
    origin: originSource ? parseOrigin(originSource) : null,
  };
}

async function listPromotions(octokit: Octokit, repo: Repo): Promise<PromotionPullRequest[]> {
  const { data } = await octokit.rest.pulls.list({
    ...repo,
    state: "all",
    sort: "created",
    direction: "desc",
    per_page: 100,
  });
  return data.flatMap((pull) => toPromotion(pull) ?? []);
}

/** Aprovações (revisões + etiqueta), quem fez merge e, se aberto, CI e estado de merge. */
async function enrich(
  octokit: Octokit,
  repo: Repo,
  pr: PromotionPullRequest,
): Promise<PromotionPullRequest> {
  const n = { ...repo, pull_number: pr.number };
  const [pull, reviews, events] = await Promise.all([
    octokit.rest.pulls.get(n),
    octokit.rest.pulls.listReviews({ ...n, per_page: 100 }),
    octokit.rest.issues.listEvents({ ...repo, issue_number: pr.number, per_page: 100 }),
  ]);
  const approvals = [...reviewApprovals(reviews.data), ...labelApprovals(events.data)];
  const enriched = { ...pr, approvals, mergedBy: pull.data.merged_by?.login ?? null };
  if (pr.state !== "open") return enriched;
  const ref = { ...repo, ref: pull.data.head.sha };
  const [statuses, checks, files] = await Promise.all([
    octokit.rest.repos.getCombinedStatusForRef({ ...ref, per_page: 100 }),
    octokit.rest.checks.listForRef({ ...ref, per_page: 100 }),
    octokit.rest.pulls.listFiles({ ...n, per_page: 100 }),
  ]);
  const targets = files.data.flatMap((f) => parseOverlayFile(f.filename)?.target ?? []);
  return {
    ...enriched,
    targets: [...new Set(targets)].sort(),
    hermesCi: hermesCiState(statuses.data.statuses, checks.data.check_runs),
    mergeState: toMergeState(pull.data.mergeable_state),
  };
}

/** Último PR mergeado de cada ambiente e os rollbacks recentes, para explicar o histórico. */
function latestMergedPerEnvironment(promotions: PromotionPullRequest[]): number[] {
  const seen = new Map<string, number>();
  for (const pr of promotions) {
    const key = `${pr.kind}:${pr.environment ?? ""}`;
    if (pr.state === "merged" && !seen.has(key)) seen.set(key, pr.number);
  }
  const rollbacks = promotions.filter((p) => p.kind === "rollback" && p.state === "merged");
  return [...seen.values(), ...rollbacks.slice(0, 10).map((p) => p.number)];
}

/**
 * Lê o `hermes.yml`, o digest de cada overlay (Contents API), o commit e o PR que o
 * colocaram lá, e os PRs do Hermes. Detalhes só para PRs abertos e os que explicam overlays.
 */
export async function readDelivery(octokit: Octokit, repo: Repo): Promise<DeliveryData> {
  const [configSource, files, promotions] = await Promise.all([
    readFile(octokit, repo, "hermes.yml"),
    repoFiles(octokit, repo),
    listPromotions(octokit, repo),
  ]);
  const fileSet = new Set(files);
  const paths = files.filter((path) => parseOverlayFile(path) !== null);
  let config = null;
  let configError: string | null = configSource === null ? "hermes.yml não encontrado." : null;
  try {
    if (configSource !== null) config = parseRepoConfig(configSource);
  } catch (error) {
    configError = `hermes.yml inválido: ${(error as Error).message}`;
  }
  const overlays = (
    await mapLimit(paths, CONCURRENCY, (p) => readOverlay(octokit, repo, p, fileSet))
  ).filter((overlay): overlay is Overlay => overlay !== null);
  const [releases, openCandidates] = await Promise.all([
    readReleases(octokit, repo, files),
    readOpenCandidates(octokit, repo, promotions),
  ]);
  const wanted = new Set([
    ...overlays.flatMap((o) => (o.change?.prNumber ? [o.change.prNumber] : [])),
    ...latestMergedPerEnvironment(promotions),
    ...releases.candidates.flatMap((c) => c.prNumber ?? []),
    ...releases.acceptances.flatMap((a) => [a.pr, a.prodPrNumber].filter((n) => n !== null)),
  ]);
  const detailed = await mapLimit(promotions, CONCURRENCY, (pr) =>
    pr.state === "open" || wanted.has(pr.number) ? enrich(octokit, repo, pr) : Promise.resolve(pr),
  );
  return {
    config,
    configError,
    overlays,
    promotions: detailed,
    candidates: [...openCandidates, ...releases.candidates],
    acceptances: releases.acceptances,
  };
}
