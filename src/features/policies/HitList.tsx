import Link from "next/link";
import { policyHref } from "@/lib/routes";
import type { RuleHit } from "./findings";
import { LevelPill } from "./PolicyBits";

/** Regras violadas por um alvo: id (link para a regra) e nível, a pior primeiro. */
export function HitList({ org, hits }: { org: string; hits: RuleHit[] }) {
  return (
    <ul className="policy-hits">
      {hits.map(({ rule }) => (
        <li key={rule.id}>
          <Link href={policyHref(org, rule.id)} className="mono" title={rule.title}>
            {rule.id}
          </Link>
          <LevelPill level={rule.level} />
        </li>
      ))}
    </ul>
  );
}
