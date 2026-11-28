import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { Digest } from "@/components/Code";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { MergeInfo, PrLink } from "@/features/delivery/refs";
import { monorepoHref } from "@/lib/routes";
import {
  CANDIDATE_STATE_LABEL,
  CANDIDATE_STATE_TONE,
  type CandidateState,
  type CandidateView,
} from "./candidates";

export interface CandidateRow extends CandidateView {
  monorepo: string;
}

export function CandidateStatePill({ state }: { state: CandidateState }) {
  return <StatusPill tone={CANDIDATE_STATE_TONE[state]}>{CANDIDATE_STATE_LABEL[state]}</StatusPill>;
}

function Targets({ candidate }: { candidate: CandidateView }) {
  if (candidate.targets.length === 0) {
    return <span className="muted">manifesto indisponível</span>;
  }
  return (
    <ul className="digest-list" aria-label={`Targets da candidata ${candidate.number}`}>
      {candidate.targets.map((t) => (
        <li key={t.target}>
          <span className="truncate">
            {t.target}
            {t.version ? <span className="subtle"> v{t.version}</span> : null}
          </span>
          <Digest digest={t.digest} />
        </li>
      ))}
    </ul>
  );
}

function PrCell({ pr }: { pr: CandidateView["pr"] }) {
  if (!pr) return <span className="muted">—</span>;
  return (
    <span className="stack-xs">
      <PrLink pr={pr} />
      <MergeInfo pr={pr} />
    </span>
  );
}

/** Candidatas (UAT): número, de → para, digests, estado, aceite e os PRs de candidata e prod. */
export function CandidateTable({
  rows,
  showMonorepo = false,
}: {
  rows: CandidateRow[];
  showMonorepo?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState icon={BadgeCheck} title="Nenhuma candidata">
        A candidata aparece quando uma promoção entra no ambiente anterior à produção (engine
        v0.11+): o Hermes abre o PR &quot;hermes: candidata N para &lt;ambiente&gt;&quot;.
      </EmptyState>
    );
  }
  const head = [
    "Candidata",
    ...(showMonorepo ? ["Monorepo"] : []),
    "De → para",
    "Targets e digests",
    "Estado",
    "Aceita por",
    "PR da candidata",
    "PR de produção",
  ];
  return (
    <Table caption="Candidatas" head={head}>
      {rows.map((c) => (
        <tr key={`${c.monorepo}-${c.key}`}>
          <th scope="row" className="num">
            {c.number}
          </th>
          {showMonorepo && (
            <td>
              <Link href={`${monorepoHref(c.monorepo)}?aba=candidatas`}>{c.monorepo}</Link>
            </td>
          )}
          <td>
            {c.from ?? "?"} → <strong>{c.to ?? "?"}</strong>
          </td>
          <td>
            <Targets candidate={c} />
          </td>
          <td>
            <CandidateStatePill state={c.state} />
          </td>
          <td>
            {c.acceptedBy.length > 0 ? c.acceptedBy.join(", ") : <span className="muted">—</span>}
          </td>
          <td>
            <PrCell pr={c.pr} />
          </td>
          <td>
            <PrCell pr={c.prodPr} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
