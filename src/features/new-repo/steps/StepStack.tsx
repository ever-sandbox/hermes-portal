import { CheckField, ChoiceGroup, Field } from "@/components/ui/Field";
import { STACK_LABEL, STACK_TEXT } from "../labels";
import { PORTA_MAX, PORTA_MIN, STACKS, newAlvo } from "../spec";
import { errorOf, fieldId, type StepProps } from "./shared";

/** Passo 3 do single repo: a stack do repositório inteiro (target `root`), banco e porta. */
export function StepStack({ draft, errors }: StepProps) {
  const alvo = draft.alvos[0] ?? newAlvo();
  return (
    <div className="stack">
      <p className="muted">
        Um single repo é um target só, na raiz do repositório (ID <code>root</code>). Para mais de
        um app, prefira um monorepo.
      </p>
      <ChoiceGroup
        name="a0_stack"
        legend="Stack"
        value={alvo.stack}
        columns={3}
        error={errorOf(errors, "a0_stack")}
        options={STACKS.map((s) => ({
          value: s,
          label: STACK_LABEL[s],
          description: STACK_TEXT[s],
        }))}
      />
      <div className="form-grid">
        <Field
          id={fieldId("a0_porta")}
          label="Porta"
          help="Porta em que o app escuta dentro do contêiner."
          error={errorOf(errors, "a0_porta")}
        >
          {(control) => (
            <input
              {...control}
              name="a0_porta"
              type="number"
              inputMode="numeric"
              min={PORTA_MIN}
              max={PORTA_MAX}
              className="input mono num"
              defaultValue={alvo.porta}
              required
              aria-required="true"
            />
          )}
        </Field>
      </div>
      <CheckField
        id={fieldId("a0_banco")}
        name="a0_banco"
        label="Banco de dados (Liquibase)"
        help="Migrações versionadas, aplicadas antes de cada deploy. Angular não tem banco."
        error={errorOf(errors, "a0_banco")}
        defaultChecked={alvo.banco}
      />
    </div>
  );
}
