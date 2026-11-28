import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import type { TargetPlan } from "@/lib/contracts";
import { CACHE_LABEL } from "@/lib/labels";

function TargetItem({ target }: { target: TargetPlan }) {
  const cache = target.cache ?? "unknown";
  return (
    <li className="card">
      <div className="row">
        <strong>{target.id}</strong>
        <code className="mono">{target.path}</code>
        <Badge tone="neutral">{target.stack}</Badge>
        {target.selected && (
          <Badge tone={cache === "reused" ? "ok" : "neutral"}>{CACHE_LABEL[cache]}</Badge>
        )}
      </div>
      {target.reasons.length === 0 ? (
        <p className="muted">sem motivo registrado</p>
      ) : (
        <ul>
          {target.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function TargetList({ targets, empty }: { targets: TargetPlan[]; empty: string }) {
  if (targets.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <ul className="plain">
      {targets.map((target) => (
        <TargetItem key={target.id} target={target} />
      ))}
    </ul>
  );
}
