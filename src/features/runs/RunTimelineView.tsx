import { Badge, StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { CACHE_LABEL } from "@/lib/labels";
import type { Timeline, TimelineTarget } from "./timeline";

function TargetRow({ target }: { target: TimelineTarget }) {
  const cache = target.plan?.cache ?? "unknown";
  return (
    <li className="card">
      <div className="row">
        <strong>{target.id}</strong>
        <Badge tone={cache === "reused" ? "ok" : "neutral"}>{CACHE_LABEL[cache]}</Badge>
        {!target.plan && <Badge tone="warn">fora de plan.targets</Badge>}
      </div>
      {target.gates.length === 0 ? (
        <p className="muted">nenhum gate por alvo</p>
      ) : (
        <p className="row">
          {target.gates.map((gate) => (
            <span key={gate.gate} className="row">
              <span className="muted">{gate.gate}</span>
              <StatusBadge status={gate.status} />
            </span>
          ))}
        </p>
      )}
    </li>
  );
}

export function RunTimelineView({ timeline }: { timeline: Timeline }) {
  if (timeline.waves.length === 0) return <EmptyState>Nenhuma wave executada.</EmptyState>;
  return (
    <ol className="plain">
      {timeline.waves.map((wave) => (
        <li key={wave.index}>
          <h3>Wave {wave.index}</h3>
          <ul className="grid plain">
            {wave.targets.map((target) => (
              <TargetRow key={target.id} target={target} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
