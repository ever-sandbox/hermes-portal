import { CircleX, ExternalLink } from "lucide-react";
import { Tag } from "@/components/ui/StatusPill";
import { RuleRef } from "@/components/ui/RuleRef";
import type { CheckStatus, HermesReport } from "@/lib/contracts";
import { failureReasons, type FailureReason } from "./why-failed";

const TITLE: Partial<Record<CheckStatus, string>> = {
  failed: "Por que reprovou",
  error: "Por que deu erro",
  blocked: "Por que foi bloqueada",
};

function Reason({ reason, logUrl }: { reason: FailureReason; logUrl: string | null }) {
  const { finding } = reason;
  return (
    <li>
      <div className="item-head">
        <Tag>{reason.where}</Tag>
        {finding && <RuleRef id={finding.rule_id} className="item-title" />}
      </div>
      <p>
        {finding ? finding.message : "O gate não passou e não registrou um achado: veja o log."}
      </p>
      {finding?.location && (
        <p className="location">
          em <code>{finding.location}</code>
        </p>
      )}
      {finding?.fix && (
        <div className="fix">
          <strong>Como corrigir</strong>
          {finding.fix}
        </div>
      )}
      {logUrl && (
        <p>
          <a className="inline-icon" href={logUrl} rel="noreferrer" target="_blank">
            <ExternalLink size={14} aria-hidden /> Ver o log no GitHub
          </a>
        </p>
      )}
    </li>
  );
}

/**
 * "Por que reprovou": a primeira coisa do Resumo numa execução que não passou. Um item por achado
 * bloqueante, com a regra (nome e link da documentação), o como corrigir e o link do log.
 */
export function WhyFailed({ report }: { report: HermesReport }) {
  const reasons = failureReasons(report);
  if (reasons.length === 0) return null;
  const logUrl = report.run.url ?? null;
  return (
    <section className="panel why-failed" aria-labelledby="por-que-reprovou">
      <header className="panel-header">
        <div className="panel-heading">
          <h2 className="panel-title" id="por-que-reprovou">
            <CircleX size={18} aria-hidden /> {TITLE[report.verdict] ?? TITLE.failed}
          </h2>
          <p className="panel-hint">
            {reasons.length === 1
              ? "Um motivo bloqueia esta execução."
              : `${reasons.length} motivos bloqueiam esta execução.`}{" "}
            Corrija, faça push e o Hermes CI roda de novo.
          </p>
        </div>
      </header>
      <ul className="item-list panel-body-flush">
        {reasons.map((reason, index) => (
          <Reason key={`${reason.where}-${index}`} reason={reason} logUrl={logUrl} />
        ))}
      </ul>
    </section>
  );
}
