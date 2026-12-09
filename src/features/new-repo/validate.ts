/**
 * Validação do rascunho, passo a passo, com mensagens para quem não é de DevOps. Espelha o
 * schema `hermes-novo.schema.json` (o servidor confere o spec final também com o Ajv).
 * Chave do erro = nome do campo no formulário (`bu`, `a0_nome`…), para ligar a mensagem ao campo.
 */
import {
  DESCRICAO_MAX,
  KEBAB_MAX,
  KEBAB_MIN,
  KEBAB_PATTERN,
  MAX_ALVOS,
  NOME_MAX,
  NOME_MIN,
  NOME_PATTERN,
  PORTA_MAX,
  PORTA_MIN,
  SLUG_PATTERN,
  alvoId,
  effectiveTeams,
  repoName,
  type Draft,
  type DraftAlvo,
} from "./spec";

export type FieldErrors = Record<string, string>;

/** Passos do wizard (1 a 5). */
export const LAST_STEP = 5;

const KEBAB_HINT = "use letras minúsculas, números e hífen, começando por letra (ex.: pagamentos)";

/** `null` se o texto serve como parte kebab-case; senão, a mensagem. */
export function kebabError(value: string, label: string, required = true): string | null {
  const text = value.trim();
  if (!text) return required ? `Preencha ${label}.` : null;
  if (text.length < KEBAB_MIN || text.length > KEBAB_MAX) {
    return `${capitalize(label)} precisa ter de ${KEBAB_MIN} a ${KEBAB_MAX} caracteres.`;
  }
  return KEBAB_PATTERN.test(text) ? null : `${capitalize(label)}: ${KEBAB_HINT}.`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function put(errors: FieldErrors, field: string, message: string | null): void {
  if (message && !errors[field]) errors[field] = message;
}

function nameError(draft: Draft): string | null {
  const nome = repoName(draft);
  if (nome.length < NOME_MIN || nome.length > NOME_MAX) {
    return `O nome do repositório (${nome || "vazio"}) precisa ter de ${NOME_MIN} a ${NOME_MAX} caracteres.`;
  }
  return NOME_PATTERN.test(nome) ? null : `O nome ${nome} não serve como nome de repositório.`;
}

function productErrors(draft: Draft): FieldErrors {
  const errors: FieldErrors = {};
  put(errors, "bu", kebabError(draft.bu, "a unidade de negócio (BU)"));
  put(errors, "vertical", kebabError(draft.vertical, "a vertical"));
  put(errors, "produto", kebabError(draft.produto, "o produto"));
  if (Object.keys(errors).length === 0) put(errors, "produto", nameError(draft));
  if (draft.descricao.trim().length > DESCRICAO_MAX) {
    put(errors, "descricao", `A descrição passa de ${DESCRICAO_MAX} caracteres.`);
  }
  return errors;
}

const TEAM_LABEL = {
  squad: "o time",
  lead: "o time de lead",
  release_manager: "o time de release",
};

function teamErrors(draft: Draft): FieldErrors {
  const errors: FieldErrors = {};
  const teams = effectiveTeams(draft);
  for (const key of ["squad", "lead", "release_manager"] as const) {
    const slug = teams[key];
    if (slug.length > 100 || !SLUG_PATTERN.test(slug)) {
      put(errors, key, `Slug inválido para ${TEAM_LABEL[key]}: minúsculas, números, - e _.`);
    }
  }
  return errors;
}

function portError(porta: string): string | null {
  const text = porta.trim();
  const port = Number(text);
  if (!/^\d+$/.test(text) || port < PORTA_MIN || port > PORTA_MAX) {
    return `Porta de ${PORTA_MIN} a ${PORTA_MAX} (ex.: 8080).`;
  }
  return null;
}

function alvoErrors(draft: Draft, alvo: DraftAlvo, index: number, errors: FieldErrors): void {
  const field = (name: string) => `a${index}_${name}`;
  if (draft.tipo === "monorepo") {
    put(errors, field("nome"), kebabError(alvo.nome, "o nome do target"));
    put(errors, field("bc"), kebabError(alvo.bc, "o bounded context", false));
  }
  if (alvo.stack === "angular" && alvo.banco) {
    put(errors, field("banco"), "Angular não tem banco: desmarque o banco ou troque a stack.");
  }
  put(errors, field("porta"), portError(alvo.porta));
}

function duplicateIds(draft: Draft, errors: FieldErrors): void {
  const seen = new Map<string, number>();
  draft.alvos.forEach((alvo, index) => {
    const id = alvoId(draft.tipo, alvo);
    const first = seen.get(id);
    if (first === undefined) seen.set(id, index);
    else put(errors, `a${index}_nome`, `O ID ${id} já é do target ${first + 1}: troque o nome.`);
  });
}

/** O engine recusa um nome que é target direto e bounded context na mesma categoria. */
function contextClash(draft: Draft, errors: FieldErrors): void {
  const direct = new Set(
    draft.alvos.filter((a) => !a.bc.trim()).map((a) => `${a.categoria}/${a.nome.trim()}`),
  );
  draft.alvos.forEach((alvo, index) => {
    const bc = alvo.bc.trim();
    if (bc && direct.has(`${alvo.categoria}/${bc}`)) {
      put(
        errors,
        `a${index}_bc`,
        `${bc} já é um target em ${alvo.categoria}: troque um dos nomes.`,
      );
    }
  });
}

function targetErrors(draft: Draft): FieldErrors {
  const errors: FieldErrors = {};
  const single = draft.tipo === "single";
  if (draft.alvos.length === 0) put(errors, "alvos", "Acrescente pelo menos um target.");
  if (draft.alvos.length > (single ? 1 : MAX_ALVOS)) {
    put(
      errors,
      "alvos",
      single ? "Um single repo tem um só target." : `No máximo ${MAX_ALVOS} targets.`,
    );
  }
  draft.alvos.forEach((alvo, index) => alvoErrors(draft, alvo, index, errors));
  if (!single) {
    duplicateIds(draft, errors);
    contextClash(draft, errors);
  }
  return errors;
}

const STEP_CHECKS: Record<number, (draft: Draft) => FieldErrors> = {
  1: productErrors,
  2: teamErrors,
  3: targetErrors,
};

/** Erros de um passo (4 e 5 não têm o que errar: só escolhas de lista). */
export function validateStep(draft: Draft, step: number): FieldErrors {
  return STEP_CHECKS[step]?.(draft) ?? {};
}

/** Primeiro passo com erro antes de `until` (exclusivo), ou `null`. */
export function firstInvalidStep(draft: Draft, until = LAST_STEP + 1): number | null {
  for (let step = 1; step < until; step += 1) {
    if (Object.keys(validateStep(draft, step)).length > 0) return step;
  }
  return null;
}
