import type { ReactNode } from "react";
import type { CheckStatus } from "@/lib/contracts";
import { CHECK_STATUS_LABEL, checkStatusTone, type Tone } from "@/lib/labels";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: CheckStatus }) {
  return <Badge tone={checkStatusTone(status)}>{CHECK_STATUS_LABEL[status]}</Badge>;
}
