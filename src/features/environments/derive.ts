import type { Artifact } from "@/lib/contracts";
import type { Deployment, RunRecord } from "@/lib/data/types";

/** Ordem padrão do ciclo de entrega do Hermes; ambientes extras vão ao fim. */
export const DEFAULT_ENVIRONMENTS = ["dev", "homolog", "prod"] as const;

export interface Stage {
  name: string;
  sha: string | null;
  /** Execução de push que produziu o que está aqui (se houver relatório). */
  run: RunRecord | null;
  artifacts: Artifact[];
  deployment: Deployment | null;
}

export interface PendingPromotion {
  from: string;
  to: string;
  sha: string;
  artifacts: Artifact[];
}

export interface EnvironmentFlow {
  /** Último build aprovado da main com imagens publicadas. */
  candidate: Stage | null;
  environments: Stage[];
  pending: PendingPromotion[];
}

export function environmentOrder(deployments: Deployment[]): string[] {
  const seen = new Set(deployments.map((d) => d.environment));
  const known: string[] = [...DEFAULT_ENVIRONMENTS];
  const extra = [...seen].filter((env) => !known.includes(env)).sort();
  return [...known, ...extra];
}

function buildRunFor(runs: RunRecord[], sha: string): RunRecord | null {
  return runs.find((run) => run.report.run.sha === sha && run.report.run.event === "push") ?? null;
}

function stageFor(name: string, deployment: Deployment | null, runs: RunRecord[]): Stage {
  const sha = deployment?.sha ?? null;
  const run = sha ? buildRunFor(runs, sha) : null;
  return { name, sha, run, artifacts: run?.report.artifacts ?? [], deployment };
}

function latestCandidate(runs: RunRecord[]): Stage | null {
  const run = runs.find(
    (r) =>
      r.report.run.event === "push" &&
      r.report.verdict === "passed" &&
      (r.report.artifacts?.length ?? 0) > 0,
  );
  if (!run) return null;
  const artifacts = run.report.artifacts ?? [];
  return { name: "main", sha: run.report.run.sha, run, artifacts, deployment: null };
}

/**
 * Deriva o que está em cada ambiente a partir das implantações do GitHub e dos relatórios.
 * `runs` e `deployments` vêm do mais recente para o mais antigo. Promoção só anda para o
 * ambiente seguinte; se dois estágios vizinhos têm commits diferentes, há promoção pendente.
 */
export function deriveEnvironmentFlow(
  runs: RunRecord[],
  deployments: Deployment[],
): EnvironmentFlow {
  const environments = environmentOrder(deployments).map((name) => {
    const current = deployments.find((d) => d.environment === name && d.state === "success");
    return stageFor(name, current ?? null, runs);
  });
  const candidate = latestCandidate(runs);
  const chain = [candidate, ...environments];
  const pending: PendingPromotion[] = [];
  for (let i = 1; i < chain.length; i += 1) {
    const from = chain[i - 1];
    const to = chain[i];
    if (from?.sha && to && from.sha !== to.sha) {
      pending.push({ from: from.name, to: to.name, sha: from.sha, artifacts: from.artifacts });
    }
  }
  return { candidate, environments, pending };
}
