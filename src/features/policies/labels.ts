import type { PolicyLevel, PolicyMode, PolicyScope, PolicyStatus } from "@/lib/data/policies";
import type { Tone } from "@/lib/labels";

export const POLICY_STATUS_LABEL: Record<PolicyStatus, string> = {
  conforme: "conforme",
  nao_conforme: "não conforme",
  parcial: "parcial",
  a_verificar: "a verificar",
  nao_aplicavel: "não se aplica",
};

export const POLICY_STATUS_TONE: Record<PolicyStatus, Tone> = {
  conforme: "ok",
  nao_conforme: "bad",
  parcial: "warn",
  a_verificar: "neutral",
  nao_aplicavel: "neutral",
};

export const POLICY_STATUS_HINT: Record<PolicyStatus, string> = {
  conforme: "a auditoria não achou nada fora da regra",
  nao_conforme: "a auditoria achou itens fora da regra",
  parcial: "parte cumpre a regra, parte não",
  a_verificar: "sem checagem automática ou sem auditoria: precisa de alguém olhar",
  nao_aplicavel: "a regra não vale para esta organização",
};

export const POLICY_LEVEL_HINT: Record<PolicyLevel, string> = {
  DEVE: "obrigatória",
  DEVERIA: "recomendada: exceções precisam de motivo",
  PODE: "opcional",
};

export const POLICY_MODE_LABEL: Record<PolicyMode, string> = {
  auditar: "auditar",
  impor: "impor",
};

export const POLICY_MODE_HINT =
  "auditar: só aponta o que está fora; impor: o GitHub bloqueia (ruleset ou configuração da org).";

export const POLICY_SCOPE_LABEL: Record<PolicyScope, string> = {
  enterprise: "enterprise",
  org: "organização",
  repo: "repositório",
  processo: "processo",
};
