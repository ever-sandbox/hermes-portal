/**
 * Rascunho na URL: `?passo=N&spec=<base64url do JSON>`. Cada "Próximo" é um `<form method="get">`
 * comum (funciona sem JavaScript); o servidor junta os campos do passo ao rascunho, valida e
 * redireciona para a URL limpa do passo seguinte. Nada aqui confia no que veio da URL.
 */
import {
  CATEGORIAS,
  MAX_ALVOS,
  FILAS,
  MODOS,
  NIVEIS,
  STACKS,
  TIPOS,
  VISIBILIDADES,
  defaultDraft,
  newAlvo,
  suggestedTeams,
  type Draft,
  type DraftAlvo,
  type Tipo,
} from "./spec";
import { LAST_STEP } from "./validate";

/** URL longa demais não é rascunho (20 targets cabem com folga). */
export const DRAFT_MAX_CHARS = 16_000;
const TEXT_MAX = 300;

export function encodeDraft(draft: Draft): string {
  return Buffer.from(JSON.stringify(draft), "utf-8").toString("base64url");
}

type Raw = Record<string, unknown>;

const isRaw = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.slice(0, TEXT_MAX) : fallback;
}

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

function alvoOf(raw: unknown, fallback: DraftAlvo): DraftAlvo {
  const a = isRaw(raw) ? raw : {};
  return {
    categoria: oneOf(CATEGORIAS, a.categoria, fallback.categoria),
    bc: text(a.bc),
    nome: text(a.nome),
    stack: oneOf(STACKS, a.stack, fallback.stack),
    banco: a.banco === true,
    porta: text(a.porta, fallback.porta),
  };
}

function teamsOf(raw: unknown): Draft["times"] {
  const t = isRaw(raw) ? raw : {};
  return { squad: text(t.squad), lead: text(t.lead), release_manager: text(t.release_manager) };
}

/** Objeto qualquer → rascunho válido de forma (os valores ainda passam pela validação). */
export function coerceDraft(raw: unknown, tipo: Tipo): Draft {
  const base = defaultDraft(tipo);
  if (!isRaw(raw) || raw.tipo !== tipo) return base;
  const alvos = Array.isArray(raw.alvos)
    ? raw.alvos.slice(0, MAX_ALVOS).map((a) => alvoOf(a, newAlvo()))
    : base.alvos;
  const seguranca = isRaw(raw.seguranca) ? raw.seguranca : {};
  const alcancado = Number(raw.alcancado);
  return {
    tipo,
    bu: text(raw.bu),
    vertical: text(raw.vertical),
    produto: text(raw.produto),
    descricao: text(raw.descricao),
    visibilidade: oneOf(VISIBILIDADES, raw.visibilidade, base.visibilidade),
    times: teamsOf(raw.times),
    alvos: tipo === "single" ? (alvos.slice(0, 1).length ? alvos.slice(0, 1) : base.alvos) : alvos,
    seguranca: {
      nivel: oneOf(NIVEIS, seguranca.nivel, base.seguranca.nivel),
      modo: oneOf(MODOS, seguranca.modo, base.seguranca.modo),
    },
    fila: oneOf(FILAS, raw.fila, base.fila),
    alcancado: Number.isInteger(alcancado) ? Math.min(Math.max(alcancado, 1), LAST_STEP) : 1,
  };
}

/** `?spec=` → rascunho; vazio, corrompido ou de outro tipo vira o rascunho inicial. */
export function decodeDraft(encoded: string | null, tipo: Tipo): Draft {
  if (!encoded || encoded.length > DRAFT_MAX_CHARS) return defaultDraft(tipo);
  try {
    return coerceDraft(JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")), tipo);
  } catch {
    return defaultDraft(tipo);
  }
}

export type Query = Record<string, string | string[] | undefined>;

export const one = (query: Query, name: string): string | null => {
  const value = query[name];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first : null;
};

/** O valor do campo, se veio; senão, o atual (passo sem o campo não apaga nada). */
const field = (query: Query, name: string, current: string) =>
  (one(query, name) ?? current).slice(0, TEXT_MAX);

function applyAlvos(draft: Draft, query: Query): DraftAlvo[] {
  return draft.alvos.map((alvo, i) => ({
    categoria: oneOf(CATEGORIAS, one(query, `a${i}_categoria`), alvo.categoria),
    bc: field(query, `a${i}_bc`, alvo.bc),
    nome: draft.tipo === "single" ? alvo.nome : field(query, `a${i}_nome`, alvo.nome),
    stack: oneOf(STACKS, one(query, `a${i}_stack`), alvo.stack),
    // Caixa desmarcada não vai no formulário: no passo dos targets, ausência = não.
    banco: one(query, `a${i}_banco`) === "on",
    porta: field(query, `a${i}_porta`, alvo.porta),
  }));
}

/** Igual à sugestão = vazio: se o produto mudar depois, a sugestão acompanha. */
function applyTeams(draft: Draft, query: Query): Draft["times"] {
  const suggestion = suggestedTeams(draft.produto);
  const pick = (key: keyof Draft["times"]) => {
    const value = field(query, key, draft.times[key]).trim();
    return value === suggestion[key] ? "" : value;
  };
  return { squad: pick("squad"), lead: pick("lead"), release_manager: pick("release_manager") };
}

/** Junta ao rascunho os campos enviados pelo formulário do passo `step`. */
export function applyFields(draft: Draft, step: number, query: Query): Draft {
  const f = (name: string, current: string) => field(query, name, current);
  if (step === 1) {
    return {
      ...draft,
      bu: f("bu", draft.bu),
      vertical: f("vertical", draft.vertical),
      produto: f("produto", draft.produto),
      descricao: f("descricao", draft.descricao),
      visibilidade: oneOf(VISIBILIDADES, one(query, "visibilidade"), draft.visibilidade),
    };
  }
  if (step === 2) return { ...draft, times: applyTeams(draft, query) };
  if (step === 3) return { ...draft, alvos: applyAlvos(draft, query) };
  if (step === 4) {
    const { nivel, modo } = draft.seguranca;
    return {
      ...draft,
      seguranca: {
        nivel: oneOf(NIVEIS, one(query, "nivel"), nivel),
        modo: oneOf(MODOS, one(query, "modo"), modo),
      },
      fila: oneOf(FILAS, one(query, "fila"), draft.fila),
    };
  }
  return draft;
}

export const parseTipo = (value: unknown): Tipo | null =>
  TIPOS.includes(value as Tipo) ? (value as Tipo) : null;
