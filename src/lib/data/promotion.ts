/**
 * Disparo da promoção (uma das duas ações do portal; a outra é pedir repositório). O portal não escreve no Git nem aprova: só pede
 * ao Hermes, pelo workflow `hermes-promover.yml`, que abra o PR de promoção. Os gates continuam
 * no PR. Este módulo é puro (tipos, validação, corpo do disparo e mensagens de erro).
 */

/** Workflow do engine que abre o PR de promoção (`workflow_dispatch`). */
export const PROMOTE_WORKFLOW = "hermes-promover.yml";

/** O workflow existe no branch padrão do repositório? */
export type WorkflowState = "present" | "missing" | "disabled" | "unknown";

/**
 * Como o disparo acontece: em nome de quem clicou (login com GitHub), com o token de serviço
 * de desenvolvimento, ou só um link para o "Run workflow" do GitHub.
 */
export type DispatchMode = "oauth" | "service-token" | "link";

/** O que a interface precisa para decidir entre botão, login, link ou aviso. */
export interface PromoteCapability {
  /** `<owner>/<nome>`. */
  repo: string;
  workflow: WorkflowState;
  mode: DispatchMode;
  /** Quem entrou com GitHub (modo `oauth`). */
  login: string | null;
  /** Token anti-CSRF que vai escondido nos formulários. */
  csrf: string;
  /** Fonte `fixtures`: o disparo é simulado e nada sai do portal. */
  simulated: boolean;
  /** Configuração ignorada por segurança (mostrada na interface). */
  notice: string | null;
}

/** Entradas do `workflow_dispatch` (contrato com o engine). */
export interface DispatchInput {
  ambiente: string;
  /** ID do target, ou `""` para todos os que diferem. */
  target: string;
  motivo: string;
}

export type DispatchErrorCode =
  | "csrf"
  | "invalid"
  | "not-allowed"
  | "no-auth"
  | "session"
  | "forbidden"
  | "not-found"
  | "rejected"
  | "too-many"
  | "failed";

export type DispatchResult =
  | { ok: true; runId: string | null; simulated: boolean }
  | { ok: false; code: DispatchErrorCode; status?: number };

const ENV_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const TARGET_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
export const MOTIVO_MIN = 3;
export const MOTIVO_MAX = 300;

/** Valida e normaliza o que veio do formulário; `null` se algo não confere. */
export function parseDispatchInput(raw: {
  ambiente: unknown;
  target: unknown;
  motivo: unknown;
}): DispatchInput | null {
  const ambiente = typeof raw.ambiente === "string" ? raw.ambiente.trim() : "";
  const target = typeof raw.target === "string" ? raw.target.trim() : "";
  const motivo =
    typeof raw.motivo === "string"
      ? raw.motivo
          .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
          .trim()
          .replace(/\s+\n/g, "\n")
      : "";
  if (!ENV_PATTERN.test(ambiente)) return null;
  if (target !== "" && !TARGET_PATTERN.test(target)) return null;
  if (motivo.length < MOTIVO_MIN || motivo.length > MOTIVO_MAX) return null;
  return { ambiente, target, motivo };
}

/** Corpo de `POST /repos/{owner}/{repo}/actions/workflows/hermes-promover.yml/dispatches`. */
export function dispatchBody(ref: string, input: DispatchInput) {
  return {
    ref,
    inputs: { ambiente: input.ambiente, target: input.target, motivo: input.motivo },
  };
}

/** Resposta de erro do GitHub ao disparo → código mostrado na interface. */
export function dispatchErrorCode(status: number | undefined): DispatchErrorCode {
  if (status === 401) return "session";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 422) return "rejected";
  return "failed";
}

/** Mensagens amigáveis (pt-BR, para quem não é de DevOps). */
export const DISPATCH_ERROR_MESSAGE: Record<DispatchErrorCode, string> = {
  csrf: "A página ficou velha ou o pedido não veio do portal. Recarregue e tente de novo.",
  invalid: "Preencha o motivo (de 3 a 300 caracteres). Ambiente e target precisam ser os da lista.",
  "not-allowed":
    "Este ambiente não pode receber promoção agora (está congelado, já tem PR aberto ou já está igual à origem). Recarregue para ver o estado atual.",
  "no-auth": "Entre com o GitHub para promover (ou use o botão Run workflow no GitHub).",
  session: "Sua sessão do GitHub expirou. Entre de novo e repita o pedido.",
  forbidden:
    "O GitHub recusou: você não tem permissão de escrita neste repositório. Peça acesso de escrita (write) ao time dono do repositório.",
  "not-found":
    "O GitHub não encontrou o hermes-promover.yml no branch padrão, ou você não tem acesso ao repositório.",
  rejected:
    "O GitHub recusou os dados do pedido. O hermes-promover.yml deste repositório pode estar desatualizado: atualize o engine.",
  "too-many": "Muitos pedidos em sequência. Espere um minuto e tente de novo.",
  failed: "O GitHub não respondeu como esperado. Tente de novo em instantes.",
};

/** Página do workflow no GitHub (lista de execuções e o botão "Run workflow"). */
export function workflowUrl(repo: string): string {
  return `https://github.com/${repo}/actions/workflows/${PROMOTE_WORKFLOW}`;
}

/** Página de uma execução do workflow (o ID vem só de dígitos). */
export function runUrl(repo: string, runId: string): string | null {
  return /^\d{1,20}$/.test(runId) ? `https://github.com/${repo}/actions/runs/${runId}` : null;
}

/** Pode clicar e disparar daqui (sem cair no link do GitHub)? */
export function canDispatch(capability: PromoteCapability): boolean {
  if (capability.workflow !== "present") return false;
  if (capability.mode === "service-token") return true;
  return capability.mode === "oauth" && capability.login !== null;
}
