import type { CheckStatus, Finding, GateResult, HermesReport } from "@/lib/contracts";
import { gateLabel } from "@/lib/rules";

/** Um motivo de reprovação: onde (gate e target) e, quando o engine registrou, o achado. */
export interface FailureReason {
  /** `Vulnerabilidades · rastreio-api`, ou `Geral` para achados do relatório. */
  where: string;
  target: string | null;
  finding: Finding | null;
}

const FAILING: ReadonlySet<CheckStatus> = new Set(["failed", "error", "blocked"]);

/** A execução não passou (reprovada, erro ou bloqueada)? */
export function runFailed(report: HermesReport): boolean {
  return FAILING.has(report.verdict);
}

function whereOf(gate: GateResult): string {
  return gate.target ? `${gateLabel(gate.gate)} · ${gate.target}` : gateLabel(gate.gate);
}

/** Achados bloqueantes de um gate que não passou; sem achado, o próprio gate é o motivo. */
function gateReasons(gate: GateResult): FailureReason[] {
  const where = whereOf(gate);
  const target = gate.target ?? null;
  const blocking = (gate.findings ?? []).filter((f) => f.severity === "block");
  if (blocking.length === 0) return [{ where, target, finding: null }];
  return blocking.map((finding) => ({ where, target, finding }));
}

/**
 * Por que a execução reprovou: um item por achado bloqueante dos gates que não passaram, mais os
 * achados bloqueantes gerais do relatório. Vazio quando a execução passou.
 */
export function failureReasons(report: HermesReport): FailureReason[] {
  if (!runFailed(report)) return [];
  const fromGates = report.gates.filter((g) => FAILING.has(g.status)).flatMap(gateReasons);
  const general = (report.findings ?? [])
    .filter((f) => f.severity === "block")
    .map((finding) => ({ where: "Geral", target: null, finding }));
  return [...fromGates, ...general];
}
