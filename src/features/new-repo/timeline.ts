/**
 * Linha do tempo de um pedido (pura): pedido → aguardando aceite → criando → pronto, ou recusado.
 * Os momentos vêm das etiquetas da issue (`aprovado`, `criando`, `pronto`, `recusado`).
 */
import type { RepoRequest, RequestEvent, RequestState } from "@/lib/data/repo-requests";

export type MilestoneStatus = "done" | "current" | "todo" | "failed";

export interface Milestone {
  key: RequestState;
  label: string;
  text: string;
  status: MilestoneStatus;
  at: string | null;
  actor: string | null;
}

const ORDER: RequestState[] = ["pedido", "aguardando", "criando", "pronto"];

const first = (events: readonly RequestEvent[], kinds: RequestEvent["kind"][]) =>
  events.find((e) => kinds.includes(e.kind)) ?? null;
const last = (events: readonly RequestEvent[], kinds: RequestEvent["kind"][]) =>
  [...events].reverse().find((e) => kinds.includes(e.kind)) ?? null;

function statusOf(key: RequestState, state: RequestState): MilestoneStatus {
  const at = ORDER.indexOf(key);
  const now = ORDER.indexOf(state);
  if (state === "pronto" || at < now) return "done";
  return at === now ? "current" : "todo";
}

function opening(request: RepoRequest): Milestone[] {
  return [
    request.state === "invalido"
      ? {
          key: "invalido",
          label: "Pedido inválido",
          text: "O pedido não segue o contrato; o erro está na issue. Corrija o corpo da issue ou peça de novo.",
          status: "failed",
          at: request.createdAt,
          actor: request.spec?.pedidoPor ?? request.author,
        }
      : {
          key: "pedido",
          label: "Pedido",
          text: "Feito pelo portal; o Hermes conferiu o pedido e publicou o plano na issue.",
          status: "done",
          at: request.createdAt,
          actor: request.spec?.pedidoPor ?? request.author,
        },
    {
      key: "aguardando",
      label: "Aguardando aceite",
      text: "Um admin da plataforma comenta /aprovar na issue (ou /recusar <motivo>). Quem pediu não aprova.",
      status: request.state === "recusado" ? "done" : statusOf("aguardando", request.state),
      at: request.createdAt,
      actor: null,
    },
  ];
}

function refused(request: RepoRequest, events: readonly RequestEvent[]): Milestone {
  const event = last(events, ["recusado", "fechado"]);
  return {
    key: "recusado",
    label: "Recusado",
    text: "O pedido foi recusado. O motivo está na issue.",
    status: "failed",
    at: event?.at ?? request.closedAt,
    actor: event?.actor ?? null,
  };
}

function creating(request: RepoRequest, events: readonly RequestEvent[]): Milestone {
  const approved = first(events, ["aprovado", "criando"]);
  const by = approved?.actor ?? null;
  return {
    key: "criando",
    label: "Criando",
    text: by
      ? `Aceito por ${by}. O Hermes cria o repositório e liga as proteções.`
      : "O Hermes cria o repositório, faz o primeiro commit e liga as proteções.",
    status: statusOf("criando", request.state),
    at: approved?.at ?? null,
    // Quem aceitou já está no texto.
    actor: null,
  };
}

/** Momentos do pedido, com data e quem agiu quando a issue conta. */
export function requestTimeline(
  request: RepoRequest,
  events: readonly RequestEvent[],
): Milestone[] {
  if (request.state === "recusado") return [...opening(request), refused(request, events)];
  const ready: Milestone = {
    key: "pronto",
    label: "Pronto",
    text: "Repositório criado e protegido; o primeiro PR já roda o Hermes CI.",
    status: statusOf("pronto", request.state),
    at: first(events, ["pronto"])?.at ?? null,
    actor: null,
  };
  return [...opening(request), creating(request, events), ready];
}

/** Logo depois do envio, antes de a issue existir. */
export function sentTimeline(now: string): Milestone[] {
  return [
    {
      key: "pedido",
      label: "Pedido enviado",
      text: "Issue aberta; o Hermes confere o pedido e publica o plano nela.",
      status: "current",
      at: now,
      actor: null,
    },
    {
      key: "aguardando",
      label: "Aguardando aceite",
      text: "Um admin da plataforma comenta /aprovar na issue.",
      status: "todo",
      at: null,
      actor: null,
    },
    {
      key: "criando",
      label: "Criando",
      text: "O Hermes cria o repositório e liga as proteções.",
      status: "todo",
      at: null,
      actor: null,
    },
    {
      key: "pronto",
      label: "Pronto",
      text: "Repositório no ar.",
      status: "todo",
      at: null,
      actor: null,
    },
  ];
}
