import { Trash2 } from "lucide-react";
import { CheckField, Field } from "@/components/ui/Field";
import { CATEGORIA_LABEL, STACK_LABEL } from "../labels";
import { LiveEcho } from "../LiveEcho";
import {
  CATEGORIAS,
  KEBAB_HTML,
  KEBAB_MAX,
  PORTA_MAX,
  PORTA_MIN,
  STACKS,
  alvoId,
  alvoPath,
  type DraftAlvo,
} from "../spec";
import type { FieldErrors } from "../validate";
import { errorOf, fieldId } from "./shared";

const kebabInput = { maxLength: KEBAB_MAX, pattern: KEBAB_HTML, autoComplete: "off" } as const;

/** Um target do monorepo: categoria, bounded context, nome, stack, porta e banco. */
export function TargetCard({
  alvo,
  index,
  errors,
  form,
  removable,
}: {
  alvo: DraftAlvo;
  index: number;
  errors: FieldErrors;
  form: string;
  removable: boolean;
}) {
  const name = (field: string) => `a${index}_${field}`;
  const err = (field: string) => errorOf(errors, name(field));
  const id = alvoId("monorepo", alvo) || "…";
  return (
    <fieldset className="target-card" id={`alvo-${index}`}>
      <legend className="target-legend">
        <span>Target {index + 1}</span>
        <span className="target-id">
          ID{" "}
          <LiveEcho
            form={form}
            echo={{ kind: "alvo", tipo: "monorepo", index, part: "id" }}
            initial={id}
          />
        </span>
      </legend>
      <div className="form-grid form-grid-target">
        <Field id={fieldId(name("categoria"))} label="Categoria" error={err("categoria")}>
          {(control) => (
            <select
              {...control}
              name={name("categoria")}
              className="input"
              defaultValue={alvo.categoria}
            >
              {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIA_LABEL[c]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          id={fieldId(name("bc"))}
          label="Bounded context"
          optional
          help="Agrupa targets do mesmo domínio. Ex.: cobranca"
          error={err("bc")}
        >
          {(control) => (
            <input
              {...control}
              {...kebabInput}
              name={name("bc")}
              className="input mono"
              defaultValue={alvo.bc}
            />
          )}
        </Field>
        <Field
          id={fieldId(name("nome"))}
          label="Nome"
          help="Ex.: api, web, worker"
          error={err("nome")}
        >
          {(control) => (
            <input
              {...control}
              {...kebabInput}
              name={name("nome")}
              className="input mono"
              defaultValue={alvo.nome}
              required
              aria-required="true"
            />
          )}
        </Field>
        <Field id={fieldId(name("stack"))} label="Stack" error={err("stack")}>
          {(control) => (
            <select {...control} name={name("stack")} className="input" defaultValue={alvo.stack}>
              {STACKS.map((s) => (
                <option key={s} value={s}>
                  {STACK_LABEL[s]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id={fieldId(name("porta"))} label="Porta" error={err("porta")}>
          {(control) => (
            <input
              {...control}
              name={name("porta")}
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
        <CheckField
          id={fieldId(name("banco"))}
          name={name("banco")}
          label="Banco de dados (Liquibase)"
          help="Migrações aplicadas antes de cada deploy. Angular não tem banco."
          error={err("banco")}
          defaultChecked={alvo.banco}
          className="target-check"
        />
      </div>
      <div className="target-foot">
        <p className="target-path">
          Pasta{" "}
          <LiveEcho
            form={form}
            echo={{ kind: "alvo", tipo: "monorepo", index, part: "pasta" }}
            initial={alvoPath("monorepo", alvo)}
          />
        </p>
        {removable && (
          <button type="submit" name="ir" value={`remover:${index}`} className="btn btn-ghost">
            <Trash2 size={14} aria-hidden />
            Remover<span className="visually-hidden"> o target {index + 1}</span>
          </button>
        )}
      </div>
    </fieldset>
  );
}
