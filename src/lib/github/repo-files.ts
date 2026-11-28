import "server-only";
import type { Octokit } from "@octokit/rest";
import type { OverlayChange } from "@/lib/data/delivery";
import { prNumberFromMessage } from "@/lib/data/parse-delivery";

export interface Repo {
  owner: string;
  repo: string;
}

export const CONCURRENCY = 6;

function status(error: unknown): number | null {
  const value = (error as { status?: unknown } | null)?.status;
  return typeof value === "number" ? value : null;
}

/** Conteúdo de um arquivo pela Contents API (branch padrão ou `ref`); `null` se não existir. */
export async function readFile(
  octokit: Octokit,
  repo: Repo,
  path: string,
  ref?: string,
): Promise<string | null> {
  try {
    const { data } = await octokit.rest.repos.getContent({
      ...repo,
      path,
      ...(ref ? { ref } : {}),
      mediaType: { format: "raw" },
    });
    return typeof data === "string" ? data : null;
  } catch (error) {
    if (status(error) === 404) return null;
    throw error;
  }
}

/** Todos os arquivos do branch padrão (uma chamada; repo vazio = lista vazia). */
export async function repoFiles(octokit: Octokit, repo: Repo): Promise<string[]> {
  try {
    const { data } = await octokit.rest.git.getTree({ ...repo, tree_sha: "HEAD", recursive: "1" });
    return data.tree.flatMap((entry) => (entry.type === "blob" && entry.path ? [entry.path] : []));
  } catch (error) {
    if (status(error) === 404 || status(error) === 409) return []; // repo vazio
    throw error;
  }
}

/** Último commit que mexeu no arquivo e o PR de onde veio. */
export async function lastChange(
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
