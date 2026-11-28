import { FlaskConical, TriangleAlert } from "lucide-react";
import { loadGovernance } from "@/features/governance/load";
import type { HermesReport } from "@/lib/contracts";
import { devModeFindings } from "@/lib/security";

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
          O modo desenvolvimento declarado em {governance.source} {why} e está sendo ignorado: vale
          a aprovação normal.
        </p>
      </div>
    );
  }
  return (
    <div className="dev-banner" role="status">
      <FlaskConical size={16} aria-hidden />
      <p>
        <strong>Modo desenvolvimento ativo até {formatDay(devMode.expires)}.</strong> O autor pode
        aprovar a própria promoção de produção com a etiqueta <code>hermes:aprovado</code>.
        {devMode.reason && <span className="dev-banner-reason"> Motivo: {devMode.reason}.</span>}
      </p>
    </div>
  );
}

/** Avisos DEV001/DEV002/DEV003 que o engine gravou nesta execução. */
export function RunDevFindings({ report }: { report: HermesReport }) {
  const findings = devModeFindings(report);
  if (findings.length === 0) return null;
  return (
    <div className="notice notice-warn" role="status">
      <FlaskConical size={16} aria-hidden />
      <div>
        {findings.map((f) => (
          <p key={`${f.rule_id}-${f.message}`}>
            <strong className="mono">{f.rule_id}</strong> {f.message}
          </p>
        ))}
      </div>
    </div>
  );
}
