import type { Distribution, Metrics, TrunkRule } from "@/lib/data/metrics";
import { TRUNK_RULES } from "@/lib/data/metrics";

/**
 * Números das métricas prontos para ler. `null` (o engine não soube, por exemplo sem token) vira
 * "—", nunca 0.
 */

export const UNKNOWN = "—";

const ONE_DECIMAL = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function decimal(value: number | null): string {
  return value === null ? UNKNOWN : ONE_DECIMAL.format(value);
}

/** Horas em minutos, horas ou dias, o que for mais fácil de ler. */
export function duration(hours: number | null): string {
  if (hours === null) return UNKNOWN;
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${decimal(hours)} h`;
  return `${decimal(hours / 24)} dias`;
}

export function percent(value: number | null): string {
  return value === null ? UNKNOWN : `${decimal(value)}%`;
}

/** Mediana de uma distribuição, na unidade dela (`horas` vira duração legível). */
export function median(dist: Distribution | null): string {
  if (!dist || dist.mediana === null) return UNKNOWN;
  if (dist.unidade === "horas") return duration(dist.mediana);
  const unit = dist.unidade === "dias" && dist.mediana === 1 ? "dia" : dist.unidade;
  return `${decimal(dist.mediana)}${unit ? ` ${unit}` : ""}`;
}

/** p90: 9 de cada 10 ficaram abaixo disso. */
export function p90(dist: Distribution | null): string {
  if (!dist || dist.p90 === null) return UNKNOWN;
  return median({ ...dist, mediana: dist.p90 });
}

export function perWeek(value: number | null): string {
  return value === null ? UNKNOWN : `${decimal(value)} por semana`;
}

/** "TBD001 0 · TBD002 0 · TBD003 2 (de 136 PRs)". */
export function wouldBlockLine(trunk: Metrics["trunk"]): string {
  const counts = TRUNK_RULES.map((rule) => `${rule} ${decimal(trunk.teriam_bloqueado[rule])}`);
  return `${counts.join(" · ")} (de ${trunk.prs === null ? UNKNOWN : trunk.prs} PRs)`;
}

/** Total de PRs que alguma regra teria barrado (soma; um PR pode contar em mais de uma). */
export function wouldBlockTotal(trunk: Metrics["trunk"]): number | null {
  const values = TRUNK_RULES.map((rule) => trunk.teriam_bloqueado[rule]);
  return values.some((v) => v === null) ? null : values.reduce<number>((a, v) => a + (v ?? 0), 0);
}

/** Explicação de uma linha para cada número (glossário). */
export const METRICS_GLOSSARY = {
  leadTime:
    "Lead time: do merge do PR na main até a mudança chegar a produção. Menor é melhor (mediana; p90 = 9 de cada 10 chegaram antes disso).",
  deploys: "Entregas: quantas vezes algo novo chegou a produção na janela, e a média por semana.",
  failure:
    "Taxa de falha: das entregas em produção, quantas precisaram de correção (rollback ou hotfix).",
  mttr: "MTTR (tempo para recuperar): da entrega com problema até a correção chegar a produção.",
  prSize:
    "Tamanho do PR: linhas acrescentadas + removidas. PR pequeno é revisado rápido e quebra menos.",
  branchAge:
    "Idade da branch: dias entre o primeiro commit do PR e o merge. Trunk-based pede branch curta.",
  mainGreen:
    "Main verde: % do tempo em que o Hermes CI da ponta da main estava verde (main pronta para entregar).",
  wouldBlock:
    "Teriam sido bloqueados: PRs que as regras trunk-based reprovariam se a org ligasse o modo block (hoje elas só avisam).",
} as const;

export const RULE_LABEL: Record<TrunkRule, string> = {
  TBD001: "TBD001: branch de vida longa (passou do limite de dias)",
  TBD002: "TBD002: PR grande (passou do limite de linhas)",
  TBD003: "TBD003: entrou com a main vermelha sem ser fix/revert",
};

export function ruleLabel(rule: string): string {
  return (RULE_LABEL as Record<string, string>)[rule] ?? rule;
}

export const EVENT_LABEL: Record<string, string> = {
  entrega: "entrega",
  rollback: "rollback",
  hotfix: "hotfix",
};
