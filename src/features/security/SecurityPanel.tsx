import { Download, ShieldHalf } from "lucide-react";
import { StatusBadge } from "@/components/Badge";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/StatusPill";
import { Term } from "@/components/ui/Term";
import type { Gate, HermesReport } from "@/lib/contracts";
import type { SecurityLevel } from "@/lib/data/types";
import type { SecurityContext } from "./load";
import { ENFORCEMENT_LABEL } from "@/lib/labels";
import { gateLabel } from "@/lib/rules";
import {
  expectedEnforcement,
  GATE_DESCRIPTION,
  SECURITY_MODE_LABEL,
  securityLevelSummary,
  summarizeGate,
  SUPPLY_CHAIN_GATES,
  type GateSummary,
} from "@/lib/security";

function SbomLink({ url, path }: { url: string | null; path: string | null | undefined }) {
  if (path === null) return <span className="subtle">esta execução não gerou SBOM</span>;
  if (!url) {
    return (
      <span className="subtle">artefato hermes-sbom não encontrado (expirado ou ausente)</span>
    );
  }
  return (
    <a href={url} rel="noreferrer" target="_blank" className="row-inline">
      <Download size={14} aria-hidden /> SBOM (CycloneDX{path ? `, ${path}` : ""})
      <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
    </a>
  );
}

function GateCard({
  summary,
  level,
  sbomUrl,
  sbomPath,
}: {
  summary: GateSummary;
  level: SecurityLevel | null;
  sbomUrl: string | null;
  sbomPath: string | null | undefined;
}) {
  const expected = level ? expectedEnforcement(summary.gate, level) : null;
  return (
    <article className="gate-card" aria-labelledby={`gate-${summary.gate}`}>
      <div className="row-between">
        <h3 id={`gate-${summary.gate}`} title={summary.gate}>
          {gateLabel(summary.gate)}
        </h3>
        {summary.status ? (
          <StatusBadge status={summary.status} />
        ) : (
          <span className="subtle">não rodou</span>
        )}
      </div>
      <p className="subtle">{GATE_DESCRIPTION[summary.gate]}</p>
      <dl className="meta">
        <dt>Nesta execução</dt>
        <dd>{summary.enforcement ? ENFORCEMENT_LABEL[summary.enforcement] : "—"}</dd>
        {expected && (
          <>
            <dt>No nível {level}</dt>
            <dd>{ENFORCEMENT_LABEL[expected]}</dd>
          </>
        )}
        <dt>Achados</dt>
        <dd className="num">{summary.findings.length}</dd>
        {summary.targets.length > 0 && (
          <>
            <dt>Targets</dt>
            <dd>{summary.targets.join(", ")}</dd>
          </>
        )}
      </dl>
      {summary.gate === "sbom" && <SbomLink url={sbomUrl} path={sbomPath} />}
    </article>
  );
}

/** Gates de cadeia de suprimentos (vulnerability, sca, sbom, signature) e o nível de segurança. */
const LEVEL_HINT = {
  report: "Comparado ao nível e modo aplicados nesta execução (wood → bronze → silver → gold).",
  config: "Relatório sem nível gravado (engine < 0.12): comparado ao nível atual do hermes.yml.",
  none: "Sem nível no relatório nem hermes.yml legível: nível de segurança desconhecido.",
} as const;

export function SecurityPanel({
  report,
  sbomUrl,
  sbomPath,
  level,
  mode,
  levelSource,
}: { report: HermesReport } & SecurityContext) {
  const gates = SUPPLY_CHAIN_GATES.map((gate) => summarizeGate(report, gate as Gate));
  return (
    <Panel
      title="Segurança da cadeia de suprimentos"
      icon={<ShieldHalf size={16} aria-hidden />}
      hint={LEVEL_HINT[levelSource ?? "none"]}
      actions={level && <SecurityLevelTag level={level} mode={mode} />}
    >
      <div className="gate-grid">
        {gates.map((summary) => (
          <GateCard
            key={summary.gate}
            summary={summary}
            level={level}
            sbomUrl={sbomUrl}
            sbomPath={sbomPath}
          />
        ))}
      </div>
    </Panel>
  );
}

/** Selo "segurança silver" com o que o nível exige num balão (UX-P2-04). */
export function SecurityLevelTag({ level, mode }: { level: SecurityLevel; mode: string | null }) {
  const modeText = mode && mode !== "block" ? (SECURITY_MODE_LABEL[mode] ?? mode) : null;
  const summary = securityLevelSummary(level, gateLabel);
  const label = modeText
    ? `${summary} Modo ${mode}: gate que falha ${modeText} (segredos e conformidade bloqueiam sempre).`
    : summary;
  return (
    <Term label={label}>
      <Tag>
        <ShieldHalf size={12} aria-hidden /> segurança {level}
        {modeText ? ` · ${modeText}` : ""}
      </Tag>
    </Term>
  );
}
