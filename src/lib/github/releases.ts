import "server-only";
import type { Octokit } from "@octokit/rest";
import type { PromotionPullRequest } from "@/lib/data/delivery";
import {
  parseAcceptance,
  parseAcceptanceFile,
  parseCandidate,
  parseCandidateFile,
  type CandidateAcceptance,
  type CandidateManifest,
} from "@/lib/data/releases";
import { mapLimit } from "./cache";
import { CONCURRENCY, lastChange, readFile, type Repo } from "./repo-files";

/** Só as candidatas mais recentes (por número) são lidas. */
const MAX_RELEASES = 20;

const newest = (paths: string[], parse: (p: string) => number | null) =>
  paths
    .flatMap((path) => {
      const n = parse(path);
      return n === null ? [] : [{ n, path }];
    })
    .sort((a, b) => b.n - a.n)
    .slice(0, MAX_RELEASES);

/** Manifestos e registros de aceite do branch padrão, com o PR de onde cada um veio. */
export async function readReleases(
  octokit: Octokit,
  repo: Repo,
  files: string[],
): Promise<{ candidates: CandidateManifest[]; acceptances: CandidateAcceptance[] }> {
  const read = async (path: string) => {
    const [source, change] = await Promise.all([
      readFile(octokit, repo, path),
      lastChange(octokit, repo, path),
    ]);
    return { source, prNumber: change?.prNumber ?? null };
  };
  const [candidates, acceptances] = await Promise.all([
    mapLimit(newest(files, parseCandidateFile), CONCURRENCY, async ({ path }) => {
      const { source, prNumber } = await read(path);
      return source ? parseCandidate(source, { merged: true, prNumber }) : null;
    }),
    mapLimit(newest(files, parseAcceptanceFile), CONCURRENCY, async ({ path }) => {
      const { source, prNumber } = await read(path);
      return source ? parseAcceptance(source, prNumber) : null;
    }),
  ]);
  return {
    candidates: candidates.filter((c): c is CandidateManifest => c !== null),
    acceptances: acceptances.filter((a): a is CandidateAcceptance => a !== null),
  };
}

/** Manifesto de cada PR de candidata aberto, lido da branch do PR (ainda não está na main). */
export async function readOpenCandidates(
  octokit: Octokit,
  repo: Repo,
  promotions: PromotionPullRequest[],
): Promise<CandidateManifest[]> {
  const open = promotions.filter((p) => p.kind === "candidate" && p.state === "open");
  const found = await mapLimit(open, CONCURRENCY, async (pr) => {
    const [{ data: pull }, { data: changed }] = await Promise.all([
      octokit.rest.pulls.get({ ...repo, pull_number: pr.number }),
      octokit.rest.pulls.listFiles({ ...repo, pull_number: pr.number, per_page: 100 }),
    ]);
    const path = changed.map((f) => f.filename).find((f) => parseCandidateFile(f) !== null);
    const source = path ? await readFile(octokit, repo, path, pull.head.sha) : null;
    return source ? parseCandidate(source, { merged: false, prNumber: pr.number }) : null;
  });
  return found.filter((c): c is CandidateManifest => c !== null);
}
