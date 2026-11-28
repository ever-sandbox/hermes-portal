import type { Approval, EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import type { Tone } from "@/lib/labels";

/**
 * Regras de aprovação do engine (services/approvals.py), em leitura: produção precisa de
 * APPROVED de um aprovador permitido que não seja o autor; no modo dev, a etiqueta
 * `hermes:aprovado` também vale e o autor pode aprovar a própria promoção.
 */
export function validApprovals(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  devMode: boolean,
): Approval[] {
  // Aprovadores com "*" (time da org) não são verificáveis aqui: qualquer revisor serve.
  const named = env?.approvers.filter((a) => !a.includes("*")) ?? [];
  const restricted = named.length > 0 && named.length === env?.approvers.length;
  return pr.approvals.filter((approval) => {
    if (approval.via === "label" && !devMode) return false;
    const isAuthor = approval.user === pr.author;
    if (isAuthor && !devMode) return false;
    return !restricted || named.includes(approval.user) || (devMode && isAuthor);
  });
}

export function describeApproval(approval: Approval): string {
  return approval.via === "label"
    ? `${approval.user} (etiqueta hermes:aprovado, modo dev)`
    : `${approval.user} (revisão)`;
}

export type RequirementId = "ci" | "approval" | "frozen" | "conflict" | "draft" | "merge";

export interface Requirement {
  id: RequirementId;
  tone: Tone;
  label: string;
  detail: string;
}

const CI: Record<PromotionPullRequest["hermesCi"], Omit<Requirement, "id">> = {
  success: { tone: "ok", label: "Hermes CI verde", detail: "plano e gates aprovados" },
  pending: { tone: "warn", label: "Hermes CI rodando", detail: "aguarde o resultado" },
  failure: {
    tone: "bad",
    label: "Hermes CI vermelho",
    detail: "veja o check no PR; em produção, costuma ser a aprovação que falta (PRD001)",
  },
  missing: { tone: "warn", label: "Hermes CI ainda não rodou", detail: "sem status no commit" },
};

function approvalRequirement(
  pr: PromotionPullRequest,
  env: EnvironmentConfig,
  devMode: boolean,
): Requirement {
  const valid = validApprovals(pr, env, devMode);
  if (valid.length > 0) {
    return {
      id: "approval",
      tone: "ok",
      label: "Aprovado",
      detail: valid.map(describeApproval).join(", "),
    };
  }
  const who = env.approvers.length > 0 ? env.approvers.join(", ") : "um revisor";
  const hint = devMode ? " ou a etiqueta hermes:aprovado (modo dev)" : "; o autor não conta";
  return {
    id: "approval",
    tone: "bad",
    label: "Falta aprovação",
    detail: `produção: revisão APPROVED de ${who}${hint}`,
  };
}

function mergeRequirement(pr: PromotionPullRequest, env: EnvironmentConfig | null): Requirement {
  if (pr.autoMerge || env?.automatic) {
    return {
      id: "merge",
      tone: "ok",
      label: "Auto-merge",
      detail: "entra sozinho quando o Hermes CI passar",
    };
  }
  return { id: "merge", tone: "warn", label: "Falta o merge", detail: "merge manual promove" };
}

/** O que falta para um PR de promoção aberto entrar, na ordem em que costuma ser resolvido. */
export function pendingRequirements(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  devMode: boolean,
): Requirement[] {
  const list: Requirement[] = [{ id: "ci", ...CI[pr.hermesCi] }];
  if (pr.draft) {
    list.push({ id: "draft", tone: "warn", label: "Rascunho", detail: "marque como pronto" });
  }
  if (env?.production) list.push(approvalRequirement(pr, env, devMode));
  if (env?.frozen) {
    list.push({
      id: "frozen",
      tone: "bad",
      label: "Ambiente congelado",
      detail: "listado em ciclo.entrega.pausar do hermes.yml",
    });
  }
  if (pr.mergeState === "conflict") {
    list.push({ id: "conflict", tone: "bad", label: "Conflito", detail: "resolva no PR" });
  } else if (pr.mergeState === "behind") {
    list.push({
      id: "conflict",
      tone: "warn",
      label: "Desatualizado",
      detail: "atualize a branch",
    });
  }
  list.push(mergeRequirement(pr, env));
  return list;
}

/** Pronto quando nada além do merge falta. */
export function isReady(requirements: Requirement[]): boolean {
  return requirements.every((r) => r.id === "merge" || r.tone === "ok");
}
