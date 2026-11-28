import "server-only";
import type { Octokit } from "@octokit/rest";
import type {
  DeliveryData,
  Overlay,
  OverlayChange,
  PromotionPullRequest,
} from "@/lib/data/delivery";
import {
  parseOverlay,
  parseOverlayFile,
  parseRepoConfig,
  prNumberFromMessage,
} from "@/lib/data/parse-delivery";
import { mapLimit } from "./cache";
import {
  hermesCiState,
  labelApprovals,
  reviewApprovals,
  toMergeState,
  toPromotion,
} from "./delivery-mappers";

export interface Repo {
  owner: string;
  repo: string;
}

const CONCURRENCY = 6;

function status(error: unknown): number | null {
  const value = (error as { status?: unknown } | null)?.status;
  return typeof value === "number" ? value : null;
}

/** Conteúdo de um arquivo do branch padrão pela Contents API; `null` se não existir. */
export async function readFile(octokit: Octokit, repo: Repo, path: string): Promise<string | null> {
  try {
    const { data } = await octokit.rest.repos.getContent({
      ...repo,
      path,
      mediaType: { format: "raw" },
    });
    return typeof data === "string" ? data : null;
  } catch (error) {
    if (status(error) === 404) return null;
    throw error;
  }
}

async function overlayPaths(octokit: Octokit, repo: Repo): Promise<string[]> {
  try {
    const { data } = await octokit.rest.git.getTree({ ...repo, tree_sha: "HEAD", recursive: "1" });
    return data.tree.flatMap((entry) =>
      entry.type === "blob" && entry.path && parseOverlayFile(entry.path) ? [entry.path] : [],
    );
  } catch (error) {
    if (status(error) === 404 || status(error) === 409) return []; // repo vazio
    throw error;
  }
}

async function lastChange(
  octokit: Octokit,
  repo: Repo,
  path: string,
): Promise<OverlayChange | null> {
  const { data } = await octokit.rest.repos.listCommits({ ...repo, path, per_page: 1 });
  const commit = data[0];
  if (!commit) return null;
  let prNumber = prNumberFromMessage(commit.commit.message);
  if (prNumber === null) {
    const pulls = await octokit.rest.repos.listPullRequestsAssociatedWithCommit({
      ...repo,
      commit_sha: commit.sha,
    });
    prNumber = pulls.data.find((pull) => pull.merged_at)?.number ?? null;
  }
  return {
    sha: commit.sha,
    message: commit.commit.message.split("\n")[0] ?? "",
    committedAt: commit.commit.committer?.date ?? commit.commit.author?.date ?? null,
    prNumber,
  };
}

async function readOverlay(octokit: Octokit, repo: Repo, path: string): Promise<Overlay | null> {
  const where = parseOverlayFile(path);
  if (!where) return null;
  const [source, change] = await Promise.all([
    readFile(octokit, repo, path),
    lastChange(octokit, repo, path),
  ]);
  const pinned = source ? parseOverlay(source) : { image: null, digest: null };
  return { ...where, path, ...pinned, change };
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
  const [configSource, paths, promotions] = await Promise.all([
    readFile(octokit, repo, "hermes.yml"),
    overlayPaths(octokit, repo),
    listPromotions(octokit, repo),
  ]);
  let config = null;
  let configError: string | null = configSource === null ? "hermes.yml não encontrado." : null;
  try {
    if (configSource !== null) config = parseRepoConfig(configSource);
  } catch (error) {
    configError = `hermes.yml inválido: ${(error as Error).message}`;
  }
  const overlays = (
    await mapLimit(paths, CONCURRENCY, (p) => readOverlay(octokit, repo, p))
  ).filter((overlay): overlay is Overlay => overlay !== null);
  const wanted = new Set([
    ...overlays.flatMap((o) => (o.change?.prNumber ? [o.change.prNumber] : [])),
    ...latestMergedPerEnvironment(promotions),
  ]);
  const detailed = await mapLimit(promotions, CONCURRENCY, (pr) =>
    pr.state === "open" || wanted.has(pr.number) ? enrich(octokit, repo, pr) : Promise.resolve(pr),
  );
  return { config, configError, overlays, promotions: detailed };
}
