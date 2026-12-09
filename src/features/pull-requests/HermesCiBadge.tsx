import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import type { CheckStatus } from "@/lib/contracts";
import { checkStatusTone } from "@/lib/labels";

/**
 * Selo do PR em termos do check: "Hermes CI verde/vermelho". "Aprovado" fica reservado para a
 * revisão humana (VOC-04).
 */
export function HermesCiBadge({ verdict }: { verdict: CheckStatus }) {
  const tone = checkStatusTone(verdict);
  if (tone === "ok") {
    return (
      <StatusPill tone="ok" icon={CircleCheck}>
        Hermes CI verde
      </StatusPill>
    );
  }
  if (tone === "bad") {
    return (
      <StatusPill tone="bad" icon={CircleX}>
        Hermes CI vermelho
      </StatusPill>
    );
  }
  return (
    <StatusPill tone={tone} icon={CircleDashed}>
      Hermes CI sem resultado
    </StatusPill>
  );
}
