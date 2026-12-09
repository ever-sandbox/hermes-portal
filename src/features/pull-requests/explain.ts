import type { Finding, GateResult, HermesReport, TargetPlan } from "@/lib/contracts";
import { checkStatusTone, type Tone } from "@/lib/labels";
import type { RunRecord } from "@/lib/data/types";
import { gateLabel } from "@/lib/rules";

export function runsForPullRequest(runs: RunRecord[], prNumber: number): RunRecord[] {
  return runs.filter((run) => run.prNumber === prNumber);
}

export interface PullRequestSummary {
  number: number;
  branch: string | null;
  latest: RunRecord;
  runCount: number;
}

/** PRs com relatório, do mais recente para o mais antigo (`runs` já vem ordenado). */
export function listPullRequests(runs: RunRecord[]): PullRequestSummary[] {
  const byNumber = new Map<number, PullRequestSummary>();
  for (const run of runs) {
    if (run.prNumber === null) continue;
    const current = byNumber.get(run.prNumber);
    if (current) {
      current.runCount += 1;
    } else {
      byNumber.set(run.prNumber, {
        number: run.prNumber,
        branch: run.branch,
        latest: run,
        runCount: 1,
      });
    }
  }
  return [...byNumber.values()];
}

export function splitTargets(report: HermesReport): {
  selected: TargetPlan[];
  skipped: TargetPlan[];
} {
  return {
    selected: report.plan.targets.filter((t) => t.selected),
    skipped: report.plan.targets.filter((t) => !t.selected),
  };
}

const TONE_ORDER: Record<Tone, number> = { bad: 0, warn: 1, ok: 2, neutral: 3 };

/** Gates com problema primeiro, para quem abre o PR ver logo o que corrigir. */
export function sortGates(gates: GateResult[]): GateResult[] {
  return [...gates].sort(
    (a, b) => TONE_ORDER[checkStatusTone(a.status)] - TONE_ORDER[checkStatusTone(b.status)],
  );
}

export interface GateGroup {
  target: string | null;
  gates: GateResult[];
}

/** Gates agrupados por target (repositório primeiro, depois na ordem do relatório). */
export function groupGates(gates: GateResult[]): GateGroup[] {
  const groups = new Map<string | null, GateResult[]>();
  for (const gate of gates) {
    const key = gate.target ?? null;
    groups.set(key, [...(groups.get(key) ?? []), gate]);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => (a === null ? -1 : b === null ? 1 : 0));
  return ordered.map(([target, list]) => ({ target, gates: sortGates(list) }));
}

export interface FixItem {
  where: string;
  finding: Finding;
}

/** Todos os achados com "como corrigir": os dos gates e os gerais do relatório. */
export function collectFixes(report: HermesReport): FixItem[] {
  const fromGates = report.gates.flatMap((gate) =>
    (gate.findings ?? []).map((finding) => ({
      where: gate.target ? `${gateLabel(gate.gate)} · ${gate.target}` : gateLabel(gate.gate),
      finding,
    })),
  );
  const general = (report.findings ?? []).map((finding) => ({ where: "geral", finding }));
  return [...fromGates, ...general];
}
