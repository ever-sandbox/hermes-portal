import { Download, ShieldHalf } from "lucide-react";
import { StatusBadge } from "@/components/Badge";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/StatusPill";
import type { Gate, HermesReport } from "@/lib/contracts";
import type { SecurityLevel } from "@/lib/data/types";
import { ENFORCEMENT_LABEL } from "@/lib/labels";
import {
  expectedEnforcement,
  GATE_DESCRIPTION,
  summarizeGate,
  SUPPLY_CHAIN_GATES,
  type GateSummary,
} from "@/lib/security";

function SbomLink({ url }: { url: string | null }) {
  if (!url) {
    return (
      <span className="subtle">artefato hermes-sbom não encontrado (expirado ou ausente)</span>
    );
  }
  return (
    <a href={url} rel="noreferrer" target="_blank" className="row-inline">
      <Download size={14} aria-hidden /> SBOM (CycloneDX)
      <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
    </a>
  );
}

function GateCard({
  summary,
  level,
  sbomUrl,
}: {
  summary: GateSummary;
  level: SecurityLevel | null;
  sbomUrl: string | null;
}) {
  const expected = level ? expectedEnforcement(summary.gate, level) : null;
  return (
    <article className="gate-card" aria-labelledby={`gate-${summary.gate}`}>
      <div className="row-between">
        <h3 className="mono" id={`gate-${summary.gate}`}>
          {summary.gate}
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
      {summary.gate === "sbom" && <SbomLink url={sbomUrl} />}
    </article>
  );
}

/** Gates de cadeia de suprimentos (vulnerability, sca, sbom, signature) e o nível de segurança. */
export function SecurityPanel({
  report,
  sbomUrl,
  level,
  mode,
}: {
  report: HermesReport;
  sbomUrl: string | null;
  level: SecurityLevel | null;
  mode: string | null;
}) {
  const gates = SUPPLY_CHAIN_GATES.map((gate) => summarizeGate(report, gate as Gate));
  return (
    <Panel
      title="Segurança da cadeia de suprimentos"
      icon={<ShieldHalf size={16} aria-hidden />}
      hint={
        level
          ? "Comparado ao nível atual do hermes.yml (wood → bronze → silver → gold)."
          : "Sem hermes.yml legível: nível de segurança desconhecido."
      }
      actions={level && <SecurityLevelTag level={level} mode={mode} />}
    >
      <div className="gate-grid">
        {gates.map((summary) => (
          <GateCard key={summary.gate} summary={summary} level={level} sbomUrl={sbomUrl} />
        ))}
      </div>
    </Panel>
  );
}

export function SecurityLevelTag({ level, mode }: { level: SecurityLevel; mode: string | null }) {
  return (
    <Tag title="seguranca.nivel e seguranca.modo do hermes.yml">
      <ShieldHalf size={12} aria-hidden /> segurança {level}
      {mode && mode !== "block" ? ` · ${mode}` : ""}
    </Tag>
  );
}
