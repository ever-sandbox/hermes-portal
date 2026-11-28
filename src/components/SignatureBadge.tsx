import { ShieldCheck, ShieldOff, ShieldQuestion } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";

/** Selo de assinatura da imagem (cosign keyless); `null` = sem relatório para dizer. */
export function SignatureBadge({ signed }: { signed: boolean | null | undefined }) {
  if (signed === true) {
    return (
      <StatusPill tone="ok" icon={ShieldCheck}>
        assinada
      </StatusPill>
    );
  }
  if (signed === false) {
    return (
      <StatusPill tone="neutral" icon={ShieldOff}>
        não assinada
      </StatusPill>
    );
  }
  return (
    <StatusPill tone="neutral" icon={ShieldQuestion}>
      assinatura desconhecida
    </StatusPill>
  );
}
