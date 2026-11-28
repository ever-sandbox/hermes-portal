import type { ReactNode } from "react";
import type { CheckStatus } from "@/lib/contracts";
import { CHECK_STATUS_LABEL, checkStatusTone, type Tone } from "@/lib/labels";
import { StatusPill } from "./ui/StatusPill";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <StatusPill tone={tone}>{children}</StatusPill>;
}

export function StatusBadge({ status }: { status: CheckStatus }) {
  return <StatusPill tone={checkStatusTone(status)}>{CHECK_STATUS_LABEL[status]}</StatusPill>;
}
