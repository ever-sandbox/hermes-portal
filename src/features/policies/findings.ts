import { POLICY_LEVELS, type PolicyLevel } from "@/lib/data/policies";
import { countByStatus, type PolicyRow } from "./merge";

/**
 * Achados da auditoria vistos por alvo. O `alvo` vem como `"<tipo> <nome>"` (`repo loja`,
 * `time vendas`, `org acme`, `pacote x`); o que não segue o formato vira `outro`.
 */

export const TARGET_KINDS = ["org", "time", "pacote", "repo", "outro"] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

export interface ParsedTarget {
  kind: TargetKind;
  name: string;
}

export function parseTarget(target: string): ParsedTarget {
  const match = /^(\S+)\s+(.+)$/.exec(target.trim());
  const kind = TARGET_KINDS.find((k) => k !== "outro" && k === match?.[1]?.toLowerCase());
  return kind && match?.[2] ? { kind, name: match[2].trim() } : { kind: "outro", name: target };
}

/** Uma regra violada por um alvo, com as mensagens dos achados. */
export interface RuleHit {
  rule: PolicyRow;
  messages: string[];
}

export interface TargetGroup extends ParsedTarget {
  /** Texto original do alvo (`repo loja`). */
  target: string;
  hits: RuleHit[];
  findings: number;
}

const LEVEL_ORDER = (level: PolicyLevel | null) =>
  level ? POLICY_LEVELS.indexOf(level) : POLICY_LEVELS.length;

function byLevel(a: RuleHit, b: RuleHit): number {
  return (
    LEVEL_ORDER(a.rule.level) - LEVEL_ORDER(b.rule.level) || a.rule.id.localeCompare(b.rule.id)
  );
}

/** Achados que são violação; os que só faltou dado para conferir ficam de fora. */
export function violations(rule: Pick<PolicyRow, "findings">): PolicyRow["findings"] {
  return rule.findings.filter((finding) => !finding.pending);
}

/** Achados agrupados por alvo; dentro do alvo, uma linha por regra (DEVE primeiro). */
export function groupByTarget(rows: PolicyRow[], withPending = false): TargetGroup[] {
  const groups = new Map<string, TargetGroup>();
  for (const rule of rows) {
    for (const finding of withPending ? rule.findings : violations(rule)) {
      const group = groups.get(finding.target) ?? {
        ...parseTarget(finding.target),
        target: finding.target,
        hits: [],
        findings: 0,
      };
      groups.set(finding.target, group);
      let hit = group.hits.find((h) => h.rule.id === rule.id);
      if (!hit) group.hits.push((hit = { rule, messages: [] }));
      const note = finding.pending ? "A verificar: " : "";
      if (finding.message) hit.messages.push(note + finding.message);
      group.findings += 1;
    }
  }
  for (const group of groups.values()) group.hits.sort(byLevel);
  return [...groups.values()];
}

/** Violações de alvos que não são repositório (org, times, pacotes), por tipo e nome. */
export function orgTargets(rows: PolicyRow[]): TargetGroup[] {
  const order = (g: TargetGroup) => TARGET_KINDS.indexOf(g.kind);
  return groupByTarget(rows)
    .filter((group) => group.kind !== "repo")
    .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export interface RepoViolations extends TargetGroup {
  /** Regras violadas por nível (`DEVE`, `DEVERIA`, `PODE`). */
  levels: Record<PolicyLevel, number>;
}

function levels(hits: RuleHit[]): Record<PolicyLevel, number> {
  const counts = { DEVE: 0, DEVERIA: 0, PODE: 0 };
  for (const hit of hits) if (hit.rule.level) counts[hit.rule.level] += 1;
  return counts;
}

/** Repositórios com violação, os piores primeiro (mais regras, mais DEVE, mais achados). */
export function repoViolations(rows: PolicyRow[]): RepoViolations[] {
  return groupByTarget(rows)
    .filter((group) => group.kind === "repo")
    .map((group) => ({ ...group, levels: levels(group.hits) }))
    .sort(
      (a, b) =>
        b.hits.length - a.hits.length ||
        b.levels.DEVE - a.levels.DEVE ||
        b.findings - a.findings ||
        a.name.localeCompare(b.name),
    );
}

/** Violações de um repositório (sem diferenciar caixa); `null` = nenhuma. */
export function violationsOf(rows: PolicyRow[], repo: string): RepoViolations | null {
  const wanted = repo.toLowerCase();
  return repoViolations(rows).find((group) => group.name.toLowerCase() === wanted) ?? null;
}

export interface OrgSummary {
  counts: ReturnType<typeof countByStatus>;
  /** Total de achados (violações) na auditoria. */
  findings: number;
  /** Repositórios com ao menos um achado. */
  repos: number;
}

export function summarizeOrg(rows: PolicyRow[]): OrgSummary {
  return {
    counts: countByStatus(rows),
    findings: rows.reduce((total, row) => total + violations(row).length, 0),
    repos: repoViolations(rows).length,
  };
}
