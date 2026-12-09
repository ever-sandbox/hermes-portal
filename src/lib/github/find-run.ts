import "server-only";
import type { Octokit } from "@octokit/rest";
import type { Repo } from "./repo-files";

/** Execução recém-criada por um `workflow_dispatch` (promoção ou pedido de repositório). */

const RUN_LOOKUP_TRIES = 5;
const RUN_LOOKUP_DELAY_MS = 1500;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Execução do mesmo autor, criada depois do pedido, se aparecer logo (senão `null`). */
export async function findRun(
  octokit: Octokit,
  repo: Repo,
  workflow: string,
  since: Date,
  actor: string | null,
): Promise<string | null> {
  for (let attempt = 0; attempt < RUN_LOOKUP_TRIES; attempt += 1) {
    await wait(RUN_LOOKUP_DELAY_MS);
    const { data } = await octokit.rest.actions.listWorkflowRuns({
      ...repo,
      workflow_id: workflow,
      event: "workflow_dispatch",
      created: `>=${new Date(since.getTime() - 5000).toISOString()}`,
      per_page: 5,
    });
    const run = data.workflow_runs.find((r) => !actor || r.actor?.login === actor);
    if (run) return String(run.id);
  }
  return null;
}
