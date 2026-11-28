import type { Product, RunRecord } from "@/lib/data/types";

export interface ProductSummary {
  product: Product;
  latest: RunRecord | null;
  runCount: number;
  openPullRequests: number;
}

/** `runs` vem do mais recente para o mais antigo. */
export function summarizeProduct(product: Product, runs: RunRecord[]): ProductSummary {
  const prs = new Set(runs.flatMap((run) => (run.prNumber === null ? [] : [run.prNumber])));
  return { product, latest: runs[0] ?? null, runCount: runs.length, openPullRequests: prs.size };
}
