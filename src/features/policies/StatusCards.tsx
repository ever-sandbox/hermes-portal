import Link from "next/link";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { Dot } from "@/components/ui/StatusPill";
import { POLICY_STATUSES, type PolicyStatus } from "@/lib/data/policies";
import { POLICY_STATUS_HINT, POLICY_STATUS_LABEL, POLICY_STATUS_TONE } from "./labels";
import { countByStatus, type PolicyRow } from "./merge";

/** Um cartão por status; o número leva à lista de regras filtrada por ele. */
export function StatusCards({
  rows,
  href,
  current = null,
}: {
  rows: PolicyRow[];
  href: (status: PolicyStatus) => string;
  current?: PolicyStatus | null;
}) {
  const counts = countByStatus(rows);
  return (
    <StatGrid>
      {POLICY_STATUSES.map((status) => (
        <StatCard
          key={status}
          label={POLICY_STATUS_LABEL[status]}
          icon={<Dot tone={POLICY_STATUS_TONE[status]} />}
          footer={POLICY_STATUS_HINT[status]}
        >
          <Link
            href={href(status)}
            className="num policy-count"
            aria-current={current === status ? "true" : undefined}
            scroll={false}
          >
            {counts[status]}
            <span className="visually-hidden"> regras {POLICY_STATUS_LABEL[status]}: filtrar</span>
          </Link>
        </StatCard>
      ))}
    </StatGrid>
  );
}
