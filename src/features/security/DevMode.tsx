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

/** Faixa global do modo desenvolvimento (governanca.modo_dev do hermes-org.yml). */
export async function DevModeBanner() {
  const { governance, status } = await loadGovernance();
  const devMode = governance.devMode;
  if (!devMode || status === "off") return null;
  if (status !== "active") {
    const why =
      status === "expired"
        ? `expirou em ${formatDay(devMode.expires)} (DEV002)`
        : `tem validade acima de 90 dias (DEV003)`;
    return (
      <div className="dev-banner dev-banner-off" role="status">
        <TriangleAlert size={16} aria-hidden />
        <p>
          O modo desenvolvimento da organização declarado em {governance.source} {why} e está sendo
          ignorado: vale a aprovação normal, exceto nos repositórios com o próprio modo
          desenvolvimento ativo.
        </p>
      </div>
    );
  }
  return (
    <div className="dev-banner" role="status">
      <FlaskConical size={16} aria-hidden />
      <p>
        <strong>Modo desenvolvimento da organização ativo até {formatDay(devMode.expires)}.</strong>{" "}
        Em todos os repositórios, o autor pode aprovar a própria promoção de produção com a etiqueta{" "}
        <code>hermes:aprovado</code>.
        {devMode.reason && <span className="dev-banner-reason"> Motivo: {devMode.reason}.</span>}
      </p>
    </div>
  );
}

const REPO_EXIT = "Para sair do modo, apague o bloco modo_dev do hermes.yml num PR.";

/** Por que o `modo_dev` do `hermes.yml` não vale (texto curto e explicação da dica). */
function ignoredNote(state: RepoDevModeState): { text: string; why: string } | null {
  const expires = state.declared ? formatDay(state.declared.expires) : "";
  switch (state.kind) {
    case "org":
      return {
        text: "modo_dev do hermes.yml sem efeito: o da organização já vale",
        why: "O modo desenvolvimento da organização (governanca.modo_dev do hermes-org.yml) está ativo e vale primeiro. Quando ele acabar, vale o deste repositório, se a org permitir.",
      };
    case "not-allowed":
      return {
        text: "modo_dev do hermes.yml ignorado (DEV004): a organização não permite",
        why: "A org não liga governanca.modo_dev_no_repo no hermes-org.yml, então vale a aprovação normal. Peça à plataforma para permitir, ou apague o bloco modo_dev do hermes.yml num PR.",
      };
    case "expired":
      return {
        text: `modo_dev do hermes.yml expirou em ${expires} (DEV002) e está sendo ignorado`,
        why: `Vale a aprovação normal. ${REPO_EXIT} Para renovar, ajuste modo_dev.expira (no máximo 90 dias a partir de hoje).`,
      };
    case "too-long":
      return {
        text: "modo_dev do hermes.yml acima de 90 dias (DEV003) e está sendo ignorado",
        why: `A validade (${expires}) passa de 90 dias a partir de hoje, então vale a aprovação normal. Use modo_dev.expira até 90 dias. ${REPO_EXIT}`,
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
      "Modo desenvolvimento deste repositório (modo_dev no hermes.yml): o autor pode aprovar a " +
      "própria promoção de produção com a etiqueta hermes:aprovado. " +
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
    <Term label={note.why}>
      <span className="subtle dev-note">
        <TriangleAlert size={12} aria-hidden /> {note.text}
      </span>
    </Term>
  );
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
            <RuleRef id={f.rule_id} /> {f.message}
          </p>
        ))}
      </div>
    </div>
  );
}
