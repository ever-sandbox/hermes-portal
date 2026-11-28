import { CircleDashed, Play, Recycle } from "lucide-react";
import { StatusPill, Tag } from "@/components/ui/StatusPill";
import { EmptyState } from "@/components/ui/EmptyState";
import type { TargetPlan } from "@/lib/contracts";
import { CACHE_LABEL } from "@/lib/labels";

const CACHE_ICON = { reused: Recycle, executed: Play, unknown: CircleDashed } as const;

function TargetItem({ target }: { target: TargetPlan }) {
  const cache = target.cache ?? "unknown";
  return (
    <li>
      <div className="item-head">
        <strong className="item-title">{target.id}</strong>
        <code className="subtle">{target.path}</code>
        <Tag>{target.stack}</Tag>
        {target.selected && (
          <StatusPill tone={cache === "reused" ? "ok" : "neutral"} icon={CACHE_ICON[cache]}>
            {CACHE_LABEL[cache]}
          </StatusPill>
        )}
      </div>
      {target.reasons.length === 0 ? (
        <p className="subtle">sem motivo registrado</p>
      ) : (
        <ul className="reasons">
          {target.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function TargetList({ targets, empty }: { targets: TargetPlan[]; empty: string }) {
  if (targets.length === 0) return <EmptyState compact>{empty}</EmptyState>;
  return (
    <ul className="item-list">
      {targets.map((target) => (
        <TargetItem key={target.id} target={target} />
      ))}
    </ul>
  );
}
