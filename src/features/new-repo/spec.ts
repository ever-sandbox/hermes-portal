/**
 * Pedido de repositório novo: o rascunho do wizard e o spec que vai ao Hermes
 * (`contracts/hermes-novo.schema.json`, o mesmo do `hermes novo --spec`). Módulo puro: roda no
 * servidor e no navegador (prévias ao vivo), sem I/O.
 */
import type { HermesNovoSpec } from "@/lib/contracts/generated/hermes-novo";
import type { NewRepoSpec } from "@/lib/data/new-repo-result";

export const TIPOS = ["monorepo", "single"] as const;
export const CATEGORIAS = ["backend", "frontend", "services"] as const;
export const STACKS = ["dotnet", "java", "angular"] as const;
/** Níveis de um repositório novo: o engine não aceita `wood` no pedido (hermes-novo.schema.json). */
export const NIVEIS = ["bronze", "silver", "gold"] as const;
export const MODOS = ["warn", "block"] as const;
/** Merge queue do repositório: a padrão da org, ligada ou desligada (ADR 0040 do engine). */
export const FILAS = ["org", "ligada", "desligada"] as const;
export const VISIBILIDADES = ["private", "internal"] as const;

export type Tipo = (typeof TIPOS)[number];
export type Categoria = (typeof CATEGORIAS)[number];
export type Stack = (typeof STACKS)[number];
export type Nivel = (typeof NIVEIS)[number];
export type Modo = (typeof MODOS)[number];
export type Fila = (typeof FILAS)[number];
export type Visibilidade = (typeof VISIBILIDADES)[number];

export const NOME_MIN = 3;
export const NOME_MAX = 63;
export const KEBAB_MIN = 2;
export const KEBAB_MAX = 40;
export const DESCRICAO_MAX = 200;
export const MAX_ALVOS = 20;
export const PORTA_MIN = 1024;
export const PORTA_MAX = 65535;
/** ID do único target de um single repo (a raiz do repositório). */
export const SINGLE_ID = "root";

/** Nome do repositório (o schema do engine usa o mesmo padrão). */
export const NOME_PATTERN = /^[a-z][a-z0-9-]*[a-z0-9]$/;
/** Partes do nome, produto, bounded context e target: minúsculas, números e hífen. */
export const KEBAB_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** Slug de time do GitHub. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
/** Padrão HTML equivalente (atributo `pattern`, sem as âncoras). */
export const KEBAB_HTML = "[a-z][a-z0-9]*(-[a-z0-9]+)*";
export const SLUG_HTML = "[a-z0-9][a-z0-9_\\-]*";

/** Um target como a pessoa digitou (a porta fica em texto até ser validada). */
export interface DraftAlvo {
  categoria: Categoria;
  bc: string;
  nome: string;
  stack: Stack;
  banco: boolean;
  porta: string;
}

/** Estado do wizard, guardado na URL (`?spec=`). BU e vertical só compõem o nome. */
export interface Draft {
  tipo: Tipo;
  bu: string;
  vertical: string;
  produto: string;
  descricao: string;
  visibilidade: Visibilidade;
  /** Vazio = a sugestão a partir do produto. */
  times: { squad: string; lead: string; release_manager: string };
  alvos: DraftAlvo[];
  seguranca: { nivel: Nivel; modo: Modo };
  /** Merge queue: "org" não escreve nada no hermes.yml (vale a da org). */
  fila: Fila;
  /** Passo mais adiantado já alcançado (o stepper deixa voltar a qualquer um até ele). */
  alcancado: number;
}

export type { NewRepoSpec } from "@/lib/data/new-repo-result";

// O tipo daqui precisa caber no tipo gerado do schema (erro de compilação se divergirem).
const _contract = (spec: NewRepoSpec): HermesNovoSpec => spec;
void _contract;

/** Porta sugerida para o próximo target (8080, 8081…), sem repetir as já usadas. */
export function nextPort(alvos: readonly DraftAlvo[]): string {
  const used = new Set(alvos.map((a) => a.porta));
  let port = 8080;
  while (used.has(String(port))) port += 1;
  return String(port);
}

export function newAlvo(alvos: readonly DraftAlvo[] = []): DraftAlvo {
  return {
    categoria: "backend",
    bc: "",
    nome: alvos.length === 0 ? "api" : "",
    stack: "dotnet",
    banco: false,
    porta: nextPort(alvos),
  };
}

/** Rascunho inicial: padrões seguros (bronze, avisando) e um target para começar. */
export function defaultDraft(tipo: Tipo): Draft {
  const alvo = tipo === "single" ? { ...newAlvo(), nome: SINGLE_ID } : newAlvo();
  return {
    tipo,
    bu: "",
    vertical: "",
    produto: "",
    descricao: "",
    visibilidade: "private",
    times: { squad: "", lead: "", release_manager: "" },
    alvos: [alvo],
    seguranca: { nivel: "bronze", modo: "warn" },
    fila: "org",
    alcancado: 1,
  };
}

/** `<bu>-<vertical>-<produto>` (partes vazias ficam de fora). */
export function repoName(parts: { bu: string; vertical: string; produto: string }): string {
  return [parts.bu, parts.vertical, parts.produto]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("-");
}

/** Times sugeridos: `squad-<produto>`, `-lead` e `-release-manager`. */
export function suggestedTeams(produto: string): Draft["times"] {
  const squad = `squad-${produto.trim() || "<produto>"}`;
  return { squad, lead: `${squad}-lead`, release_manager: `${squad}-release-manager` };
}

/** Times efetivos: o que a pessoa digitou ou, vazio, a sugestão. */
export function effectiveTeams(draft: Draft): Draft["times"] {
  const suggestion = suggestedTeams(draft.produto);
  return {
    squad: draft.times.squad.trim() || suggestion.squad,
    lead: draft.times.lead.trim() || suggestion.lead,
    release_manager: draft.times.release_manager.trim() || suggestion.release_manager,
  };
}

/** Categoria do único target de um single repo: Angular é frontend; o resto, backend. */
export const singleCategory = (stack: Stack): Categoria =>
  stack === "angular" ? "frontend" : "backend";

/** ID do target: `<bc>-<nome>` ou `<nome>`; no single repo, sempre `root`. */
export function alvoId(tipo: Tipo, alvo: Pick<DraftAlvo, "bc" | "nome">): string {
  if (tipo === "single") return SINGLE_ID;
  const bc = alvo.bc.trim();
  const nome = alvo.nome.trim();
  return bc ? `${bc}-${nome}` : nome;
}

/** Pasta do target: `apps/<categoria>/<bc?>/<nome>`; no single repo, a raiz. */
export function alvoPath(tipo: Tipo, alvo: Pick<DraftAlvo, "categoria" | "bc" | "nome">): string {
  if (tipo === "single") return ".";
  return ["apps", alvo.categoria, alvo.bc.trim(), alvo.nome.trim()].filter(Boolean).join("/");
}

/** Rascunho (já validado) → spec do contrato. `pedidoPor` vem da sessão, nunca do formulário. */
export function toSpec(draft: Draft, pedidoPor: string): NewRepoSpec {
  const single = draft.tipo === "single";
  const alvos = (single ? draft.alvos.slice(0, 1) : draft.alvos).map((alvo) => ({
    categoria: single ? singleCategory(alvo.stack) : alvo.categoria,
    nome: single ? SINGLE_ID : alvo.nome.trim(),
    bc: single || !alvo.bc.trim() ? null : alvo.bc.trim(),
    stack: alvo.stack,
    banco: alvo.stack === "angular" ? false : alvo.banco,
    porta: Number(alvo.porta),
  }));
  return {
    version: 1,
    tipo: draft.tipo,
    nome: repoName(draft),
    produto: draft.produto.trim(),
    descricao: draft.descricao.trim(),
    visibilidade: draft.visibilidade,
    times: effectiveTeams(draft),
    alvos,
    seguranca: { ...draft.seguranca },
    ...(draft.fila === "org" ? {} : { fila_de_merge: draft.fila === "ligada" }),
    pedido_por: pedidoPor,
  };
}
