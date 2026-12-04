import type { CheckStatus, Enforcement, Finding, Gate, HermesReport } from "@/lib/contracts";
import { SECURITY_LEVELS, type SecurityLevel } from "@/lib/data/delivery";

const B: Enforcement = "block";
const O: Enforcement = "observe";
const X: Enforcement = "off";

/**
 * Matriz do engine (`domain/levels.py`): o que cada nível faz com cada gate. Cada nível é um
 * superconjunto do anterior. Colunas: wood, bronze, silver, gold.
 */
export const SECURITY_MATRIX: Record<Gate, [Enforcement, Enforcement, Enforcement, Enforcement]> = {
  compliance: [B, B, B, B],
  secrets: [B, B, B, B],
  sast: [X, B, B, B],
  test: [X, B, B, B],
  build: [B, B, B, B],
  vulnerability: [X, X, B, B],
  signature: [X, X, B, B],
  sca: [X, O, B, B],
  sbom: [X, O, O, B],
  dast: [X, X, O, B],
};

export function expectedEnforcement(gate: Gate, level: SecurityLevel): Enforcement {
  return SECURITY_MATRIX[gate][SECURITY_LEVELS.indexOf(level)] ?? X;
}

export const SECURITY_LEVEL_LABEL: Record<SecurityLevel, string> = {
  wood: "wood",
  bronze: "bronze",
  silver: "silver",
  gold: "gold",
};

/** Gates de segurança da cadeia de suprimentos destacados na execução. */
export const SUPPLY_CHAIN_GATES = ["vulnerability", "sca", "sbom", "signature"] as const;

export const GATE_DESCRIPTION: Record<Gate, string> = {
  compliance: "convenções e governança do repositório",
  secrets: "segredos no código",
  sast: "análise estática de segurança",
  test: "testes do target",
  build: "construção da imagem sem publicar",
  vulnerability: "vulnerabilidades conhecidas (CVE) nas imagens e dependências",
  signature: "assinatura das imagens (cosign keyless)",
  sca: "composição de software: dependências e licenças",
  sbom: "inventário de componentes (CycloneDX)",
  dast: "análise dinâmica do serviço em execução",
};

/** Avisos do modo desenvolvimento emitidos pelo engine em toda execução. */
export const DEV_MODE_RULES = ["DEV001", "DEV002", "DEV003", "DEV004"] as const;

const SEVERITY_ORDER: CheckStatus[] = [
  "error",
  "failed",
  "blocked",
  "waived",
  "passed",
  "skipped:inert",
  "skipped:not-selected",
  "skipped:not-applicable",
];

export interface GateSummary {
  gate: Gate;
  /** Pior resultado entre repositório e targets; `null` se o gate não rodou nesta execução. */
  status: CheckStatus | null;
  enforcement: Enforcement | null;
  findings: Finding[];
  /** Targets com resultado próprio (gates por target). */
  targets: string[];
}

/** Resume um gate na execução (vários resultados por target viram um só, o pior). */
export function summarizeGate(report: HermesReport, gate: Gate): GateSummary {
  const results = report.gates.filter((g) => g.gate === gate);
  const status =
    SEVERITY_ORDER.find((s) => results.some((r) => r.status === s)) ?? results[0]?.status ?? null;
  return {
    gate,
    status,
    enforcement: results[0]?.enforcement ?? null,
    findings: results.flatMap((r) => r.findings ?? []),
    targets: results.flatMap((r) => (r.target ? [r.target] : [])),
  };
}

/** Avisos DEV001–DEV004 da execução (no relatório ou em algum gate). */
export function devModeFindings(report: HermesReport): Finding[] {
  const all = [...(report.findings ?? []), ...report.gates.flatMap((g) => g.findings ?? [])];
  return all.filter((f) => (DEV_MODE_RULES as readonly string[]).includes(f.rule_id));
}
