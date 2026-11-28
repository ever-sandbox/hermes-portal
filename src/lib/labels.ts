import type { CacheStatus, CheckStatus, Enforcement, Event, Severity } from "@/lib/contracts";

export type Tone = "ok" | "bad" | "warn" | "neutral";

export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = {
  passed: "aprovado",
  failed: "reprovado",
  error: "erro",
  "skipped:not-applicable": "pulado (não se aplica)",
  "skipped:not-selected": "pulado (não selecionado)",
  "skipped:inert": "pulado (inerte)",
  blocked: "bloqueado",
  waived: "dispensado",
};

export function checkStatusTone(status: CheckStatus): Tone {
  if (status === "passed") return "ok";
  if (status === "waived") return "warn";
  if (status.startsWith("skipped:")) return "neutral";
  return "bad";
}

export const CACHE_LABEL: Record<CacheStatus, string> = {
  reused: "reaproveitado do cache",
  executed: "executado",
  unknown: "sem informação de cache",
};

export const ENFORCEMENT_LABEL: Record<Enforcement, string> = {
  off: "desligado",
  observe: "só observa",
  warn: "avisa",
  block: "bloqueia",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  info: "info",
  warn: "aviso",
  block: "bloqueia",
};

export function severityTone(severity: Severity): Tone {
  if (severity === "block") return "bad";
  return severity === "warn" ? "warn" : "neutral";
}

export const EVENT_LABEL: Record<Event, string> = {
  pull_request: "pull request",
  merge_group: "merge queue",
  push: "push",
  schedule: "agendado",
  dispatch: "disparo manual",
  local: "local",
};

/** Rótulo de cada tom, para quem não distingue as cores (leitores de tela, legendas). */
export const TONE_LABEL: Record<Tone, string> = {
  ok: "saudável",
  warn: "pendente",
  bad: "degradado",
  neutral: "sem dados",
};

/** Versão curta para tabelas e nós (o rótulo completo vai no title). */
export const CACHE_SHORT: Record<CacheStatus, string> = {
  reused: "cache",
  executed: "executado",
  unknown: "sem info",
};
