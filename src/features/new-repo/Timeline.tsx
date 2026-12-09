import { Check, CircleDot, Circle, X } from "lucide-react";
import { Time } from "@/components/ui/Time";
import type { Milestone, MilestoneStatus } from "./timeline";

const ICON = { done: Check, current: CircleDot, todo: Circle, failed: X } as const;

const SR: Record<MilestoneStatus, string> = {
  done: "concluído",
  current: "em andamento",
  todo: "ainda não",
  failed: "recusado",
};

/** Linha do tempo vertical do pedido; o momento atual tem `aria-current="step"`. */
export function Timeline({ milestones, now }: { milestones: readonly Milestone[]; now: number }) {
  return (
    <ol className="timeline" aria-label="Andamento do pedido">
      {milestones.map((m) => {
        const Icon = ICON[m.status];
        return (
          <li
            key={m.key}
            className={`timeline-item timeline-${m.status}`}
            aria-current={m.status === "current" ? "step" : undefined}
          >
            <span className="timeline-marker" aria-hidden>
              <Icon size={14} strokeWidth={2.5} />
            </span>
            <div className="timeline-body">
              <p className="timeline-title">
                <strong>{m.label}</strong>
                <span className="visually-hidden"> ({SR[m.status]})</span>
                {m.at && m.status !== "todo" && (
                  <span className="subtle">
                    <Time iso={m.at} now={now} />
                  </span>
                )}
              </p>
              <p className="muted">{m.text}</p>
              {m.actor && <p className="subtle">por {m.actor}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
