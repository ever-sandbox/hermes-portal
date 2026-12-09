import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Hammer,
  Send,
  type LucideIcon,
} from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { REQUEST_STATE_LABEL, type RequestState } from "@/lib/data/repo-requests";
import type { Tone } from "@/lib/labels";

const LOOK: Record<RequestState, { tone: Tone; icon: LucideIcon }> = {
  pedido: { tone: "neutral", icon: Send },
  invalido: { tone: "bad", icon: CircleAlert },
  aguardando: { tone: "warn", icon: Clock },
  criando: { tone: "neutral", icon: Hammer },
  pronto: { tone: "ok", icon: CircleCheck },
  recusado: { tone: "bad", icon: CircleX },
};

/** Estado do pedido em pílula (ícone + texto). */
export function RequestStatePill({ state }: { state: RequestState }) {
  const { tone, icon } = LOOK[state];
  return (
    <StatusPill tone={tone} icon={icon}>
      {REQUEST_STATE_LABEL[state]}
    </StatusPill>
  );
}
