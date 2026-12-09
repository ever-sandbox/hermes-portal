import { Field } from "@/components/ui/Field";
import { SLUG_HTML, suggestedTeams } from "../spec";
import { errorOf, fieldId, type StepProps } from "./shared";

const TEAMS = [
  {
    name: "squad",
    label: "Time dono (squad)",
    help: "Escreve o código e revisa os PRs (CODEOWNERS de todo o repositório).",
  },
  {
    name: "lead",
    label: "Lead técnico",
    help: "Revisa o ciclo de entrega (hermes.yml) e a infraestrutura.",
  },
  {
    name: "release_manager",
    label: "Release manager",
    help: "Aceita candidatas e aprova a ida para produção.",
  },
] as const;

/** Passo 2: os três times, já sugeridos a partir do produto. */
export function StepTeams({ draft, errors }: StepProps) {
  const suggestion = suggestedTeams(draft.produto);
  return (
    <div className="stack">
      <p className="muted">
        Sugerimos o padrão da org a partir do produto <code>{draft.produto || "?"}</code>. Troque se
        o time já existir com outro nome. Times que ainda não existem são criados junto com o
        repositório.
      </p>
      <div className="form-grid">
        {TEAMS.map((team) => (
          <Field
            key={team.name}
            id={fieldId(team.name)}
            label={team.label}
            help={team.help}
            error={errorOf(errors, team.name)}
          >
            {(control) => (
              <input
                {...control}
                name={team.name}
                type="text"
                className="input mono"
                defaultValue={draft.times[team.name] || suggestion[team.name]}
                maxLength={100}
                pattern={SLUG_HTML}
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
    </div>
  );
}
