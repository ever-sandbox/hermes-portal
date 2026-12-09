import type { Draft } from "../spec";
import type { FieldErrors } from "../validate";

/** O que todo passo recebe. `form` é o `id` do formulário do wizard (as prévias o escutam). */
export interface StepProps {
  draft: Draft;
  errors: FieldErrors;
  form: string;
}

/** `id` do controle de um campo (os links do resumo de erros apontam para ele). */
export const fieldId = (name: string) => `campo-${name}`;

export const errorOf = (errors: FieldErrors, name: string) => errors[name] ?? null;
