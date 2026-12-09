import { CircleDashed, Clock, Play, Recycle } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { TargetList } from "@/features/pull-requests/TargetList";
import { formatDuration } from "@/lib/format";
import { RunTimelineView } from "./RunTimelineView";
import type { Timeline } from "./timeline";

export function RunSummary({ timeline }: { timeline: Timeline }) {
  return (
    <div className="stack">
      <StatGrid>
        <StatCard label="Duração" icon={<Clock size={14} aria-hidden />}>
          <span className="num">{formatDuration(timeline.durationMs)}</span>
        </StatCard>
        <StatCard
          label="Do cache"
          icon={<Recycle size={14} aria-hidden />}
          footer="targets reaproveitados"
        >
          <span className="num">{timeline.cache.reused}</span>
        </StatCard>
        <StatCard
          label="Executados"
          icon={<Play size={14} aria-hidden />}
          footer="targets rodados agora"
        >
          <span className="num">{timeline.cache.executed}</span>
        </StatCard>
        <StatCard
          label="Sem informação"
          icon={<CircleDashed size={14} aria-hidden />}
          footer="cache não informado"
        >
          <span className="num">{timeline.cache.unknown}</span>
        </StatCard>
      </StatGrid>
      <Panel
        title="Linha do tempo"
        hint="Etapas na ordem de execução; cada target mostra se veio do cache ou foi executado agora."
      >
        <RunTimelineView timeline={timeline} />
      </Panel>
      <Panel title="Fora do plano" flush>
        <TargetList targets={timeline.notSelected} empty="Todos os targets entraram no plano." />
      </Panel>
    </div>
  );
}
