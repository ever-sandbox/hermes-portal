import { FlaskConical, TriangleAlert } from "lucide-react";
import { Term } from "@/components/ui/Term";
import { StatusPill } from "@/components/ui/StatusPill";
import type { RepoDevModeState } from "@/features/governance/dev-mode";
import { loadGovernance } from "@/features/governance/load";
import type { HermesReport } from "@/lib/contracts";
import { devModeFindings } from "@/lib/security";
import { RuleRef } from "@/components/ui/RuleRef";

/** `2026-12-31` → `31/12/2026`. */
export function formatDay(day: string): string {
  const [year, month, date] = day.split("-");
  return year && month && date ? `${date}/${month}/${year}` : day;
}

/** Faixa global do modo desenvolvimento (bloco `modo_dev` da governança do hermes-org.yml). */
export async function DevModeBanner() {
  const { governance, status } = await loadGovernance();
  const devMode = governance.devMode;
  if (!devMode || status === "off") return null;
  if (status !== "active") {
    const expired = status === "expired";
    return (
      <div className="dev-banner dev-banner-off" role="status">
        <TriangleAlert size={16} aria-hidden />
        <p>
          O modo desenvolvimento da organização{" "}
          {expired
            ? `venceu em ${formatDay(devMode.expires)} e não vale mais`
            : "passa de 90 dias e não vale"}{" "}
          (<RuleRef id={expired ? "DEV002" : "DEV003"} />
          ): vale a aprovação normal, exceto nos repositórios com o próprio modo desenvolvimento
          ligado.
        </p>
      </div>
    );
  }
  return (
    <div className="dev-banner" role="status">
      <FlaskConical size={16} aria-hidden />
      <p>
        <strong>Modo desenvolvimento ligado até {formatDay(devMode.expires)}:</strong> em todos os
        repositórios, quem abre a promoção de produção também pode aprová-la, com a etiqueta{" "}
        <code>hermes:aprovado</code>.
        {devMode.reason && <span className="dev-banner-reason"> Motivo: {devMode.reason}.</span>}
      </p>
    </div>
  );
}

const REPO_EXIT = "Para sair do modo, apague o bloco `modo_dev` do hermes.yml num PR.";

interface IgnoredNote {
  text: string;
  rule: string | null;
  why: string;
}

/** Por que o modo desenvolvimento do `hermes.yml` não vale (texto curto e explicação da dica). */
function ignoredNote(state: RepoDevModeState): IgnoredNote | null {
  const expires = state.declared ? formatDay(state.declared.expires) : "";
  switch (state.kind) {
    case "org":
      return {
        text: "Modo desenvolvimento do repositório sem efeito: o da organização já vale",
        rule: null,
        why: "O modo desenvolvimento da organização está ligado e vale primeiro. Quando ele acabar, vale o deste repositório, se a organização permitir.",
      };
    case "not-allowed":
      return {
        text: "Modo desenvolvimento ignorado: a organização não permite",
        rule: "DEV004",
        why: `A organização não permite modo desenvolvimento por repositório (\`modo_dev_no_repo\` no hermes-org.yml), então vale a aprovação normal. Peça à plataforma para permitir. ${REPO_EXIT}`,
      };
    case "expired":
      return {
        text: `Modo desenvolvimento vencido em ${expires}: não vale mais`,
        rule: "DEV002",
        why: `Vale a aprovação normal. Para renovar, ajuste \`modo_dev.expira\` no hermes.yml num PR (no máximo 90 dias a partir de hoje). ${REPO_EXIT}`,
      };
    case "too-long":
      return {
        text: "Modo desenvolvimento acima de 90 dias: não vale",
        rule: "DEV003",
        why: `A validade (${expires}) passa de 90 dias a partir de hoje, então vale a aprovação normal. Ajuste \`modo_dev.expira\` para no máximo 90 dias. ${REPO_EXIT}`,
      };
    default:
      return null;
  }
}

/**
 * Modo desenvolvimento deste repositório (`modo_dev` no `hermes.yml`): pílula quando vale,
 * nota discreta quando está declarado mas é ignorado (DEV002/DEV003/DEV004), nada sem bloco.
 */
export function RepoDevModeBadge({ state }: { state: RepoDevModeState }) {
  if (state.kind === "active" && state.declared) {
    const { expires, reason } = state.declared;
    const why =
      "Modo desenvolvimento deste repositório: quem abre a promoção de produção também pode " +
      "aprová-la, com a etiqueta hermes:aprovado. " +
      REPO_EXIT +
      (reason ? ` Motivo: ${reason}.` : "");
    return (
      <Term label={why}>
        <StatusPill tone="warn" icon={FlaskConical}>
          modo desenvolvimento até {formatDay(expires)}
        </StatusPill>
      </Term>
    );
  }
  const note = ignoredNote(state);
  if (!note) return null;
  return (
    <span className="subtle dev-note">
      <Term label={note.why}>
        <TriangleAlert size={12} aria-hidden /> {note.text}
      </Term>
      {note.rule && <RuleRef id={note.rule} className="dev-note-rule" />}
    </span>
  );
}

/** Texto do aviso do engine; o DEV001 vira frase com a data em dd/mm/aaaa. */
function devFindingText(rule: string, message: string): string {
  const until = /até (\d{4}-\d{2}-\d{2})/.exec(message)?.[1];
  if (rule !== "DEV001" || !until) return message;
  return `Modo desenvolvimento ligado até ${formatDay(until)}: quem abre a promoção também pode aprová-la.`;
}

/** Avisos DEV001–DEV004 que o engine gravou nesta execução. */
export function RunDevFindings({ report }: { report: HermesReport }) {
  const findings = devModeFindings(report);
  if (findings.length === 0) return null;
  return (
    <div className="notice notice-warn" role="status">
      <FlaskConical size={16} aria-hidden />
      <div>
        {findings.map((f) => (
          <p key={`${f.rule_id}-${f.message}`}>
            <RuleRef id={f.rule_id} /> {devFindingText(f.rule_id, f.message)}
          </p>
        ))}
      </div>
    </div>
  );
}
