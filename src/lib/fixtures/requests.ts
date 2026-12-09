import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  REQUEST_LABEL,
  toRepoRequest,
  toRequestEvents,
  type RawIssue,
  type RawIssueEvent,
  type RepoRequestDetail,
  type RepoRequests,
} from "@/lib/data/repo-requests";

/**
 * `pedidos.json`: issues de pedido como a API do GitHub devolve, cada uma com os `events` dela.
 * `{ "repo": "acme/.github", "issues": [...] }`.
 */
interface FixtureRequests {
  repo: string;
  issues: Array<RawIssue & { events?: RawIssueEvent[] }>;
}

async function readRequests(root: string): Promise<FixtureRequests | null> {
  try {
    return JSON.parse(await readFile(join(root, "pedidos.json"), "utf-8")) as FixtureRequests;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

const isRequest = (issue: RawIssue) =>
  (issue.labels ?? []).some((l) => (typeof l === "string" ? l : l.name) === REQUEST_LABEL);

export async function fixtureRequests(root: string): Promise<RepoRequests> {
  const data = await readRequests(root);
  if (!data) return { owner: null, repo: null, requests: [], error: null };
  const requests = data.issues
    .filter(isRequest)
    .map(toRepoRequest)
    .sort((a, b) => b.number - a.number);
  return { owner: data.repo.split("/")[0] ?? null, repo: data.repo, requests, error: null };
}

export async function fixtureRequest(
  root: string,
  number: number,
): Promise<RepoRequestDetail | null> {
  const issue = (await readRequests(root))?.issues.find((i) => i.number === number);
  if (!issue || !isRequest(issue)) return null;
  return { ...toRepoRequest(issue), events: toRequestEvents(issue.events ?? []) };
}
