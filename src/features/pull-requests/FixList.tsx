import { CircleCheck } from "lucide-react";
import { StatusPill, Tag } from "@/components/ui/StatusPill";
import { EmptyState } from "@/components/ui/EmptyState";
import { SEVERITY_LABEL, severityTone } from "@/lib/labels";
import type { FixItem } from "./explain";
import { RuleRef } from "@/components/ui/RuleRef";

export function FixList({ items }: { items: FixItem[] }) {
  if (items.length === 0) {
    return (
      <EmptyState icon={CircleCheck} title="Nenhum achado">
        Nada a corrigir nesta execução.
      </EmptyState>
    );
  }
  return (
    <ul className="item-list">
      {items.map(({ where, finding }, index) => (
        <li key={`${finding.rule_id}-${index}`}>
          <div className="item-head">
            <StatusPill tone={severityTone(finding.severity)}>
              {SEVERITY_LABEL[finding.severity]}
            </StatusPill>
            <RuleRef id={finding.rule_id} className="item-title" />
            <Tag>{where}</Tag>
            {finding.waivable === false && (
              <Tag title="Não pode ser dispensado por waiver">não dispensável</Tag>
            )}
          </div>
          <p>{finding.message}</p>
          {finding.location && (
            <p className="location">
              em <code>{finding.location}</code>
            </p>
          )}
          <div className="fix">
            <strong>Como corrigir</strong>
            {finding.fix}
          </div>
        </li>
      ))}
    </ul>
  );
}
