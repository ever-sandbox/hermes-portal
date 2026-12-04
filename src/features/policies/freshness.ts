import type { ComplianceReport } from "@/lib/data/policies";
import { formatDateTime } from "@/lib/format";

export interface Freshness {
  /** Texto curto para a lista de orgs (`vencida`, `coleta parcial`); vazio = tudo certo. */
  labels: string[];
  /** Avisos completos para o cabeçalho da org. */
  warnings: string[];
}

type Warning = readonly [label: string, text: string];

function expiry(validUntil: string | null, now: Date): Warning | null {
  if (validUntil === null) {
    return ["sem validade", "Auditoria sem validade (engine ou regras antigas): confira a data."];
  }
  const limit = Date.parse(validUntil);
  if (limit >= now.getTime()) return null;
  const when = Number.isNaN(limit)
    ? "A validade desta auditoria não pôde ser lida."
    : `Esta auditoria venceu em ${formatDateTime(validUntil)}.`;
  return ["vencida", `${when} O estado da org pode ter mudado: rode hermes politicas auditar.`];
}

function partial(report: ComplianceReport): Warning | null {
  if (!report.collection || report.collection.complete) return null;
  const { collected, total, reason } = report.collection;
  const seen = collected !== null && total !== null ? ` (${collected} de ${total} repos)` : "";
  return ["coleta parcial", `A coleta foi parcial${seen}.${reason ? ` ${reason}` : ""}`];
}

/** Relatório vencido, sem validade legível ou com coleta parcial. */
export function reportFreshness(report: ComplianceReport | null, now: Date): Freshness {
  const found = report ? [expiry(report.validUntil, now), partial(report)] : [];
  const warnings = found.filter((item): item is Warning => item !== null);
  return { labels: warnings.map(([label]) => label), warnings: warnings.map(([, text]) => text) };
}

/** Uma linha com a origem do relatório, para quem audita a auditoria. */
export function originLine(report: ComplianceReport | null): string | null {
  const origin = report?.origin;
  if (!origin) return null;
  const parts = [
    origin.engine && `engine v${origin.engine}`,
    origin.rulesCommit
      ? `regras ${origin.rulesCommit.slice(0, 7)}`
      : "regras editadas (sem commit)",
    origin.catalog && `catálogo ${origin.catalog.slice(0, 7)}`,
  ].filter(Boolean);
  return `Feita com ${parts.join(", ")}.`;
}
