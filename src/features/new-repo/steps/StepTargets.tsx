import { CircleAlert, Plus } from "lucide-react";
import { MAX_ALVOS } from "../spec";
import { TargetCard } from "./TargetCard";
import type { StepProps } from "./shared";

/** Passo 3 do monorepo: um cartão por target, com acrescentar e remover (sem JavaScript). */
export function StepTargets({ draft, errors, form }: StepProps) {
  const full = draft.alvos.length >= MAX_ALVOS;
  return (
    <div className="stack" id="campo-alvos" tabIndex={-1}>
      <p className="muted">
        Cada target é uma unidade que builda, testa e implanta sozinha. O ID dele aparece nas
        imagens, nos ambientes e nos checks do PR; um bounded context agrupa targets do mesmo
        domínio (ID <code>&lt;bc&gt;-&lt;nome&gt;</code>).
      </p>
      {errors.alvos && (
        <p className="field-error" id="campo-alvos-erro">
          <CircleAlert size={14} aria-hidden /> {errors.alvos}
        </p>
      )}
      <div className="stack" id="alvos">
        {draft.alvos.map((alvo, index) => (
          <TargetCard
            key={index}
            alvo={alvo}
            index={index}
            errors={errors}
            form={form}
            removable={draft.alvos.length > 1}
          />
        ))}
      </div>
      <div className="row">
        <button
          type="submit"
          name="ir"
          value="adicionar"
          className="btn btn-secondary"
          disabled={full}
        >
          <Plus size={16} aria-hidden /> Acrescentar target
        </button>
        <span className="subtle num">
          {draft.alvos.length} de {MAX_ALVOS}
        </span>
      </div>
    </div>
  );
}
