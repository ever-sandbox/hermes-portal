import { Lock } from "lucide-react";
import { ChoiceGroup } from "@/components/ui/Field";
import { FILA_TEXT, LOCKED, MODO_TEXT, NIVEL_TEXT } from "../labels";
import { FILAS, MODOS, NIVEIS } from "../spec";
import type { StepProps } from "./shared";

const Badge = ({ children }: { children: string }) => (
  <span className="choice-badge">{children}</span>
);

/** Passo 4: nível, modo e merge queue (com os padrões seguros explicados) e o que vem travado. */
export function StepSecurity({ draft }: StepProps) {
  return (
    <div className="stack">
      <ChoiceGroup
        name="nivel"
        legend="Nível de segurança"
        help="Cada nível inclui tudo do anterior. Dá para subir depois, por PR no hermes.yml; nunca fica abaixo do mínimo da org."
        value={draft.seguranca.nivel}
        columns={4}
        options={NIVEIS.map((n) => ({
          value: n,
          label: NIVEL_TEXT[n].label,
          description: NIVEL_TEXT[n].text,
          badge: n === "bronze" ? <Badge>recomendado</Badge> : undefined,
        }))}
      />
      <ChoiceGroup
        name="modo"
        legend="Modo dos gates"
        help="Comece avisando enquanto o time se adapta; passe para bloquear quando o PR vier verde."
        value={draft.seguranca.modo}
        options={MODOS.map((m) => ({
          value: m,
          label: MODO_TEXT[m].label,
          description: MODO_TEXT[m].text,
          badge: m === "warn" ? <Badge>padrão</Badge> : undefined,
        }))}
      />
      <ChoiceGroup
        name="fila"
        legend="Merge queue"
        help="Dá para começar sem e ligar depois, trocando fila_de_merge no hermes.yml por PR. Vale na próxima governança da org."
        value={draft.fila}
        options={FILAS.map((f) => ({
          value: f,
          label: FILA_TEXT[f].label,
          description: FILA_TEXT[f].text,
          badge: f === "org" ? <Badge>padrão</Badge> : undefined,
        }))}
      />
      <section className="locked" aria-labelledby="travado-titulo">
        <h3 id="travado-titulo" className="row-inline">
          <Lock size={16} aria-hidden /> Vem travado, em todo repositório novo
        </h3>
        <ul className="locked-list">
          {LOCKED.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <span className="muted">{item.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
