import { CircleDashed, Play, Recycle } from "lucide-react";
import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { worstTone } from "@/features/tree/layout";
import { CACHE_LABEL } from "@/lib/labels";
import type { Timeline, TimelineTarget } from "./timeline";
import { gateLabel } from "@/lib/rules";

const CACHE_ICON = { reused: Recycle, executed: Play, unknown: CircleDashed } as const;

function TargetCard({ target }: { target: TimelineTarget }) {
  const cache = target.plan?.cache ?? "unknown";
  return (
    <li className={`env-card tone-${worstTone(target.gates)}`}>
      <div className="row-between">
        <strong>{target.id}</strong>
        <StatusPill tone={cache === "reused" ? "ok" : "neutral"} icon={CACHE_ICON[cache]}>
          {CACHE_LABEL[cache]}
        </StatusPill>
      </div>
      {!target.plan && <p className="subtle">fora de plan.targets</p>}
      {target.gates.length === 0 ? (
        <p className="subtle">nenhum gate por target</p>
      ) : (
        <ul className="digest-list" aria-label={`Gates de ${target.id}`}>
          {target.gates.map((gate, index) => (
            <li key={`${gate.gate}-${index}`}>
              <span title={gate.gate}>{gateLabel(gate.gate)}</span>
              <StatusBadge status={gate.status} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Etapas (waves do plano) em ordem; targets da mesma etapa rodam juntos. */
export function RunTimelineView({ timeline }: { timeline: Timeline }) {
  if (timeline.waves.length === 0) {
    return <EmptyState title="Nada foi executado">Nenhum target entrou nesta execução.</EmptyState>;
  }
  return (
    <ol className="waves">
      {timeline.waves.map((wave) => (
        <li key={wave.index}>
          <h3 className="wave-title">Etapa {wave.index}</h3>
          <ul className="wave-targets">
            {wave.targets.map((target) => (
              <TargetCard key={target.id} target={target} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
