/**
 * Pedidos de repositório novo (puro). O portal abre a issue `hermes: criar <nome>` no repositório
 * da org, com o pedido num bloco ```json; o workflow `hermes-novo-repo` põe a etiqueta
 * `hermes-novo-repo` e publica o plano (ou o erro, com `invalido`), um admin comenta `/aprovar`
 * (`aprovado`), o Hermes cria (`criando` → `pronto`) ou o pedido é recusado (`recusado`).
 */

/** Etiqueta das issues de pedido. */
export const REQUEST_LABEL = "hermes-novo-repo";
/** Começo do título da issue de pedido (o workflow reconhece o pedido sem a etiqueta). */
export const REQUEST_TITLE_PREFIX = "hermes: criar ";

export type RequestState = "pedido" | "invalido" | "aguardando" | "criando" | "pronto" | "recusado";

export const REQUEST_STATE_LABEL: Record<RequestState, string> = {
  pedido: "Pedido enviado",
  invalido: "Pedido inválido",
  aguardando: "Aguardando aceite",
  criando: "Criando",
  pronto: "Pronto",
  recusado: "Recusado",
};

/** O que o portal mostra do spec que veio na issue (o resto fica na própria issue). */
export interface RequestSpec {
  tipo: string | null;
  nome: string | null;
  produto: string | null;
  descricao: string | null;
  pedidoPor: string | null;
  alvos: Array<{ id: string; stack: string; banco: boolean }>;
  nivel: string | null;
  modo: string | null;
}

export interface RequestEvent {
  kind: "aprovado" | "criando" | "pronto" | "recusado" | "fechado" | "reaberto";
  at: string;
  actor: string | null;
}

export interface RepoRequest {
  number: number;
  title: string;
  url: string | null;
  open: boolean;
  labels: string[];
  author: string | null;
  createdAt: string;
  closedAt: string | null;
  /** Nome do repositório pedido (do spec ou do título `hermes: criar <nome>`). */
  nome: string | null;
  spec: RequestSpec | null;
  state: RequestState;
}

export interface RepoRequestDetail extends RepoRequest {
  events: RequestEvent[];
}

export interface RepoRequests {
  /** Dono dos repositórios novos (a org do repositório de governança). */
  owner: string | null;
  /** `<owner>/<nome>` do repositório onde as issues moram. */
  repo: string | null;
  requests: RepoRequest[];
  /** Por que a lista não veio (sem leitura, erro da API). */
  error: string | null;
}

/** Issue como a API do GitHub devolve (só os campos usados). */
export interface RawIssue {
  number: number;
  title: string;
  state: string;
  html_url?: string | null;
  body?: string | null;
  user?: { login?: string | null } | null;
  labels?: Array<string | { name?: string | null }>;
  created_at: string;
  closed_at?: string | null;
  pull_request?: unknown;
}

export interface RawIssueEvent {
  event: string;
  created_at: string;
  actor?: { login?: string | null } | null;
  label?: { name?: string | null } | null;
}

const labelNames = (issue: RawIssue): string[] =>
  (issue.labels ?? [])
    .map((label) => (typeof label === "string" ? label : (label.name ?? "")))
    .filter(Boolean);

/** Estado a partir das etiquetas e de a issue estar aberta. */
export function requestState(open: boolean, labels: readonly string[]): RequestState {
  const has = (name: string) => labels.includes(name);
  if (has("recusado")) return "recusado";
  if (has("pronto")) return "pronto";
  if (!open) return "recusado";
  if (has("criando") || has("aprovado")) return "criando";
  if (has("invalido")) return "invalido";
  return "aguardando";
}

/** A issue é um pedido? A etiqueta, ou o título (antes de o workflow pôr a etiqueta). */
export function isRequestIssue(issue: RawIssue): boolean {
  if (issue.pull_request) return false;
  return labelNames(issue).includes(REQUEST_LABEL) || issue.title.startsWith(REQUEST_TITLE_PREFIX);
}

/** Título e corpo da issue de pedido: resumo para gente e o pedido no primeiro bloco ```json. */
export function newRepoIssue(spec: {
  tipo: string;
  nome: string;
  produto: string;
  descricao: string;
  pedido_por: string;
  alvos: ReadonlyArray<{
    categoria: string;
    nome: string;
    bc: string | null;
    stack: string;
    banco: boolean;
  }>;
  seguranca: { nivel: string; modo: string };
}): { title: string; body: string } {
  const tipo = spec.tipo === "single" ? "single repo" : "monorepo";
  const alvos = spec.alvos
    .map((a) => {
      const id = spec.tipo === "single" ? "root" : a.bc ? `${a.bc}-${a.nome}` : a.nome;
      return `- \`${id}\`: ${a.stack}${a.banco ? ", com banco" : ""}`;
    })
    .join("\n");
  const body = [
    `Pedido de ${tipo} feito pelo portal do Hermes por @${spec.pedido_por}.`,
    "",
    `- **Repositório:** \`${spec.nome}\``,
    `- **Produto:** \`${spec.produto}\`${spec.descricao ? `, ${spec.descricao}` : ""}`,
    `- **Segurança:** nível ${spec.seguranca.nivel}, modo ${spec.seguranca.modo}`,
    "",
    "**Targets**",
    "",
    alvos,
    "",
    "O Hermes confere o pedido e publica o plano aqui. Um admin da plataforma (que não seja quem " +
      "pediu) comenta `/aprovar` para criar, ou `/recusar <motivo>`.",
    "",
    "```json",
    JSON.stringify(spec, null, 2),
    "```",
    "",
  ].join("\n");
  return { title: `${REQUEST_TITLE_PREFIX}${spec.nome}`, body };
}

const str = (value: unknown) => (typeof value === "string" ? value : null);

function alvosOf(raw: unknown): RequestSpec["alvos"] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((alvo) => {
    if (typeof alvo !== "object" || alvo === null) return [];
    const a = alvo as Record<string, unknown>;
    const nome = str(a.nome) ?? "?";
    const id = str(a.bc) ? `${str(a.bc)}-${nome}` : nome;
    return [{ id, stack: str(a.stack) ?? "?", banco: a.banco === true }];
  });
}

function specFrom(data: Record<string, unknown>): RequestSpec {
  const seguranca = (data.seguranca ?? {}) as Record<string, unknown>;
  return {
    tipo: str(data.tipo),
    nome: str(data.nome),
    produto: str(data.produto),
    descricao: str(data.descricao),
    pedidoPor: str(data.pedido_por),
    alvos: alvosOf(data.alvos),
    nivel: str(seguranca.nivel),
    modo: str(seguranca.modo),
  };
}

/** Primeiro bloco ```json do corpo da issue que pareça um spec (`tipo` e `nome`). */
export function parseRequestSpec(body: string | null | undefined): RequestSpec | null {
  for (const match of (body ?? "").matchAll(/```json\s*\n([\s\S]*?)\n```/g)) {
    try {
      const data = JSON.parse(match[1] ?? "") as unknown;
      if (typeof data === "object" && data !== null && "tipo" in data && "nome" in data) {
        return specFrom(data as Record<string, unknown>);
      }
    } catch {
      // bloco que não é JSON: tenta o próximo
    }
  }
  return null;
}

const TITLE = /^hermes:\s*criar\s+([a-z0-9-]+)/i;

export function toRepoRequest(issue: RawIssue): RepoRequest {
  const labels = labelNames(issue);
  const open = issue.state === "open";
  const spec = parseRequestSpec(issue.body);
  return {
    number: issue.number,
    title: issue.title,
    url: issue.html_url ?? null,
    open,
    labels,
    author: issue.user?.login ?? null,
    createdAt: issue.created_at,
    closedAt: issue.closed_at ?? null,
    nome: spec?.nome ?? TITLE.exec(issue.title)?.[1] ?? null,
    spec,
    state: requestState(open, labels),
  };
}

const LABEL_EVENT: Record<string, RequestEvent["kind"]> = {
  aprovado: "aprovado",
  criando: "criando",
  pronto: "pronto",
  recusado: "recusado",
};

/** Eventos da issue que contam a história do pedido (etiquetas, fechar, reabrir). */
export function toRequestEvents(raw: readonly RawIssueEvent[]): RequestEvent[] {
  return raw.flatMap((event): RequestEvent[] => {
    const actor = event.actor?.login ?? null;
    const at = event.created_at;
    if (event.event === "labeled") {
      const kind = LABEL_EVENT[event.label?.name ?? ""];
      return kind ? [{ kind, at, actor }] : [];
    }
    if (event.event === "closed") return [{ kind: "fechado", at, actor }];
    if (event.event === "reopened") return [{ kind: "reaberto", at, actor }];
    return [];
  });
}

/** Link do repositório criado (quando pronto). */
export function newRepoUrl(owner: string | null, nome: string | null): string | null {
  return owner && nome ? `https://github.com/${owner}/${nome}` : null;
}

/** Issues de pedido no repositório da org. */
export function requestIssuesUrl(repo: string): string {
  return `https://github.com/${repo}/issues?q=${encodeURIComponent(`is:issue "${REQUEST_TITLE_PREFIX}"`)}`;
}
