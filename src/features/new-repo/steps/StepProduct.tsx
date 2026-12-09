import { ChoiceGroup, Field } from "@/components/ui/Field";
import { VISIBILIDADE_TEXT } from "../labels";
import { LiveEcho } from "../LiveEcho";
import { DESCRICAO_MAX, KEBAB_HTML, KEBAB_MAX, VISIBILIDADES, repoName } from "../spec";
import { errorOf, fieldId, type StepProps } from "./shared";

const PARTS = [
  { name: "bu", label: "Unidade de negócio (BU)", help: "Sigla curta. Ex.: fin" },
  { name: "vertical", label: "Vertical", help: "Área dentro da BU. Ex.: pagamentos" },
  { name: "produto", label: "Produto", help: "Também dá nome aos times. Ex.: carteira" },
] as const;

/** Passo 1: as três partes do nome (com a prévia ao vivo), a descrição e a visibilidade. */
export function StepProduct({ draft, errors, form, owner }: StepProps & { owner: string | null }) {
  const name = repoName(draft);
  return (
    <div className="stack">
      <div className="form-grid form-grid-3">
        {PARTS.map((part) => (
          <Field
            key={part.name}
            id={fieldId(part.name)}
            label={part.label}
            help={part.help}
            error={errorOf(errors, part.name)}
          >
            {(control) => (
              <input
                {...control}
                name={part.name}
                type="text"
                className="input mono"
                defaultValue={draft[part.name]}
                maxLength={KEBAB_MAX}
                pattern={KEBAB_HTML}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                aria-required="true"
              />
            )}
          </Field>
        ))}
      </div>
      <div className="name-preview">
        <span className="name-preview-label">Nome do repositório</span>
        <span className="name-preview-value">
          {owner && <span className="subtle">{owner}/</span>}
          <LiveEcho
            form={form}
            echo={{ kind: "nome" }}
            initial={name || "<bu>-<vertical>-<produto>"}
          />
        </span>
        <span className="subtle">
          Padrão da org: <code>&lt;bu&gt;-&lt;vertical&gt;-&lt;produto&gt;</code>, em minúsculas.
        </span>
      </div>
      <Field
        id={fieldId("descricao")}
        label="Descrição"
        optional
        help={`Uma frase sobre o que o produto faz (até ${DESCRICAO_MAX} caracteres). Aparece no GitHub e no catálogo.`}
        error={errorOf(errors, "descricao")}
      >
        {(control) => (
          <textarea
            {...control}
            name="descricao"
            className="input"
            rows={2}
            maxLength={DESCRICAO_MAX}
            defaultValue={draft.descricao}
          />
        )}
      </Field>
      <ChoiceGroup
        name="visibilidade"
        legend="Visibilidade"
        value={draft.visibilidade}
        options={VISIBILIDADES.map((v) => ({
          value: v,
          label: VISIBILIDADE_TEXT[v].label,
          description: VISIBILIDADE_TEXT[v].text,
        }))}
      />
    </div>
  );
}
