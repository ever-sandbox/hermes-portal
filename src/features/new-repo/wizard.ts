/**
 * Navegação do wizard (pura): dado o rascunho, o passo e o botão apertado (`ir`), decide para onde
 * ir. Avançar valida o passo; voltar, acrescentar e remover target não validam (nada se perde).
 */
import { applyFields, encodeDraft, one, type Query } from "./draft";
import { MAX_ALVOS, newAlvo, type Draft, type Tipo } from "./spec";
import { LAST_STEP, firstInvalidStep, validateStep, type FieldErrors } from "./validate";

export const WIZARD_PATH: Record<Tipo, string> = {
  monorepo: "/novo/monorepo",
  single: "/novo/single",
};

export interface StepInfo {
  n: number;
  label: string;
  hint: string;
}

export function stepsFor(tipo: Tipo): StepInfo[] {
  return [
    { n: 1, label: "Produto", hint: "Nome, descrição e visibilidade" },
    { n: 2, label: "Times", hint: "Quem é dono e quem aprova" },
    tipo === "monorepo"
      ? { n: 3, label: "Targets", hint: "Apps, stacks e bancos" }
      : { n: 3, label: "Stack", hint: "Tecnologia, banco e porta" },
    { n: 4, label: "Segurança", hint: "Nível, modo, merge queue e o que vem travado" },
    { n: 5, label: "Revisão", hint: "Conferir e pedir" },
  ];
}

/** URL de um passo com o rascunho (e uma âncora opcional). */
export function stepHref(draft: Draft, step: number, anchor = ""): string {
  const params = new URLSearchParams({ passo: String(step), spec: encodeDraft(draft) });
  return `${WIZARD_PATH[draft.tipo]}?${params.toString()}${anchor ? `#${anchor}` : ""}`;
}

export type Outcome =
  | { kind: "redirect"; href: string }
  | { kind: "render"; step: number; draft: Draft; errors: FieldErrors };

export function parseStep(value: string | null): number {
  const step = Number(value);
  return Number.isInteger(step) && step >= 1 && step <= LAST_STEP ? step : 1;
}

const reach = (draft: Draft, step: number): Draft => ({
  ...draft,
  alcancado: Math.max(draft.alcancado, step),
});

/** Vai para `target` se os passos antes dele estão certos; senão, mostra o primeiro com erro. */
function goTo(draft: Draft, target: number): Outcome {
  const invalid = firstInvalidStep(draft, target);
  if (invalid === null) return { kind: "redirect", href: stepHref(reach(draft, target), target) };
  return { kind: "render", step: invalid, draft, errors: validateStep(draft, invalid) };
}

function editTargets(draft: Draft, action: string): Outcome | null {
  if (action === "adicionar" && draft.tipo === "monorepo" && draft.alvos.length < MAX_ALVOS) {
    const alvos = [...draft.alvos, newAlvo(draft.alvos)];
    const last = alvos.length - 1;
    return { kind: "redirect", href: stepHref({ ...draft, alvos }, 3, `alvo-${last}`) };
  }
  const removed = /^remover:(\d{1,2})$/.exec(action);
  if (removed && draft.alvos.length > 1) {
    const index = Number(removed[1]);
    const alvos = draft.alvos.filter((_, i) => i !== index);
    return { kind: "redirect", href: stepHref({ ...draft, alvos }, 3, "alvos") };
  }
  return null;
}

/**
 * Decide a resposta para `?passo=&spec=&ir=…` (o rascunho já decodificado). Sem `ir`, só abre o
 * passo; um passo adiante de um passo com erro (URL editada à mão) cai no passo com erro.
 */
export function navigate(draft: Draft, step: number, query: Query): Outcome {
  const action = one(query, "ir");
  if (!action) {
    const invalid = firstInvalidStep(draft, step);
    if (invalid === null) return { kind: "render", step, draft, errors: {} };
    return { kind: "render", step: invalid, draft, errors: validateStep(draft, invalid) };
  }
  const next = applyFields(draft, step, query);
  if (action === "voltar") {
    return { kind: "redirect", href: stepHref(next, Math.max(step - 1, 1)) };
  }
  if (action === "avancar") {
    const errors = validateStep(next, step);
    if (Object.keys(errors).length > 0) return { kind: "render", step, draft: next, errors };
    return goTo(next, Math.min(step + 1, LAST_STEP));
  }
  const jump = /^passo:(\d)$/.exec(action);
  if (jump) {
    const target = parseStep(jump[1] ?? null);
    if (target <= step) return { kind: "redirect", href: stepHref(next, target) };
    return goTo(next, Math.min(target, next.alcancado));
  }
  return editTargets(next, action) ?? { kind: "redirect", href: stepHref(next, step) };
}
