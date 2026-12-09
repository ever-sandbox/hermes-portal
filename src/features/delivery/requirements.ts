import type { Approval, EnvironmentConfig, PromotionPullRequest } from "@/lib/data/types";
import type { Tone } from "@/lib/labels";

/**
 * Regras de aprovação do engine (services/approvals.py), em leitura: produção precisa de
 * APPROVED de um aprovador permitido, exceto quem abriu o PR; no modo dev, a etiqueta
 * `hermes:aprovado` também vale e o autor pode aprovar a própria promoção.
 */
export function validApprovals(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  devMode: boolean,
): Approval[] {
  const allowed = pr.kind === "candidate" ? acceptorsOf(env) : (env?.approvers ?? []);
  // Aprovadores com "*" (time da org) não são verificáveis aqui: qualquer revisor serve.
  const named = allowed.filter((a) => !a.includes("*"));
  const restricted = named.length > 0 && named.length === allowed.length;
  return pr.approvals.filter((approval) => {
    if (approval.via === "label" && !devMode) return false;
    const isAuthor = approval.user === pr.author;
    if (isAuthor && !devMode) return false;
    return !restricted || named.includes(approval.user) || (devMode && isAuthor);
  });
}

/** Quem aceita a candidata: `aceite` do ambiente; vazio usa `aprovadores` (ADR 0012). */
export function acceptorsOf(env: EnvironmentConfig | null): string[] {
  if (!env) return [];
  return env.acceptors.length > 0 ? env.acceptors : env.approvers;
}

export function describeApproval(approval: Approval): string {
  return approval.via === "label"
    ? `${approval.user} (etiqueta hermes:aprovado, modo dev)`
    : `${approval.user} (revisão)`;
}

export type RequirementId =
  "ci" | "approval" | "acceptance" | "frozen" | "conflict" | "draft" | "merge";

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
    detail:
      "veja o check no PR; costuma faltar o aceite (ACE001 · aceite pendente) ou a aprovação de produção (PRD001 · aprovação de produção pendente)",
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
  const hint = devMode
    ? " ou a etiqueta hermes:aprovado (modo dev)"
    : "; vale qualquer aprovador, exceto quem abriu o PR";
  return {
    id: "approval",
    tone: "bad",
    label: "Falta aprovação",
    detail: `produção: revisão APPROVED de ${who}${hint}`,
  };
}

/** Aceite (UAT) do PR de candidata: ACE001 bloqueia até haver APPROVED de quem aceita. */
function acceptanceRequirement(
  pr: PromotionPullRequest,
  env: EnvironmentConfig | null,
  devMode: boolean,
): Requirement {
  const valid = validApprovals(pr, env, devMode);
  if (valid.length > 0) {
    const detail = valid.map(describeApproval).join(", ");
    return { id: "acceptance", tone: "ok", label: "Aceita", detail };
  }
  const allowed = acceptorsOf(env);
  const who = allowed.length > 0 ? allowed.join(", ") : "um revisor";
  const hint = devMode
    ? " ou a etiqueta hermes:aprovado (modo dev)"
    : "; vale qualquer aprovador, exceto quem abriu o PR";
  return {
    id: "acceptance",
    tone: "bad",
    label: "Falta o aceite",
    detail: `valide no ambiente anterior e peça APPROVED de ${who}${hint}; fechar o PR reprova`,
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
  const detail = pr.kind === "candidate" ? "o merge abre o PR de produção" : "merge manual promove";
  return { id: "merge", tone: "warn", label: "Falta o merge", detail };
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
  if (pr.kind === "candidate") list.push(acceptanceRequirement(pr, env, devMode));
  else if (env?.production) list.push(approvalRequirement(pr, env, devMode));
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
