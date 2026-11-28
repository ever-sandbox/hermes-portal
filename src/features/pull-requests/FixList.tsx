import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { SEVERITY_LABEL, severityTone } from "@/lib/labels";
import type { FixItem } from "./explain";

export function FixList({ items }: { items: FixItem[] }) {
  if (items.length === 0) return <EmptyState>Nenhum achado. Nada a corrigir.</EmptyState>;
  return (
    <ul className="plain">
      {items.map(({ where, finding }, index) => (
        <li key={`${finding.rule_id}-${index}`} className="card">
          <div className="row">
            <Badge tone={severityTone(finding.severity)}>{SEVERITY_LABEL[finding.severity]}</Badge>
            <code className="mono">{finding.rule_id}</code>
            <span className="muted">{where}</span>
            {finding.waivable === false && <Badge tone="bad">não dispensável</Badge>}
          </div>
          <p>{finding.message}</p>
          {finding.location && (
            <p className="muted">
              em <code className="mono">{finding.location}</code>
            </p>
          )}
          <p className="fix">
            <strong>Como corrigir:</strong> {finding.fix}
          </p>
        </li>
      ))}
    </ul>
  );
}
