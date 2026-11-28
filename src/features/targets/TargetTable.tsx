import { CircleDashed, Crosshair, Play, Recycle } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { Dot, StatusPill, Tag } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { Tooltip } from "@/components/ui/Tooltip";
import { HealthPill } from "@/features/monorepos/StatusPills";
import { teamName } from "@/features/teams/derive";
import { CACHE_LABEL, CACHE_SHORT } from "@/lib/labels";
import { monorepoHref, targetHref } from "@/lib/routes";
import type { TargetSummary } from "./derive";

const CACHE_ICON = { reused: Recycle, executed: Play, unknown: CircleDashed } as const;

function Environments({ target }: { target: TargetSummary }) {
  return (
    <ul className="env-dots" aria-label="Imagem por ambiente">
      {target.environments.map((env) => (
        <li
          key={env.environment}
          title={
            env.digest ? `${env.environment}: ${env.digest}` : `${env.environment}: sem imagem`
          }
        >
          <Dot tone={env.digest ? (env.rollback ? "warn" : "ok") : "neutral"} />
          <span>{env.environment}</span>
          <span className="visually-hidden">{env.digest ? ": com imagem" : ": sem imagem"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tabela de targets; `scoped` esconde as colunas de monorepo e time (dentro de um monorepo). */
export function TargetTable({
  targets,
  scoped = false,
}: {
  targets: TargetSummary[];
  scoped?: boolean;
}) {
  if (targets.length === 0) {
    return (
      <EmptyState icon={Crosshair} title="Nenhum target">
        Targets aparecem quando o Hermes publica o plano de uma execução.
      </EmptyState>
    );
  }
  const head = [
    "Target",
    ...(scoped ? [] : ["Monorepo", "Time"]),
    "Stack",
    "Saúde",
    "Cache",
    "Ambientes",
    "Última execução",
  ];
  return (
    <Table caption="Targets" head={head}>
      {targets.map((target) => {
        const CacheIcon = CACHE_ICON[target.cache];
        return (
          <tr key={`${target.monorepo}/${target.id}`}>
            <td>
              <Link href={targetHref(target.monorepo, target.id)}>
                <strong>{target.id}</strong>
              </Link>
              <div className="subtle mono">{target.plan.path}</div>
            </td>
            {!scoped && (
              <>
                <td>
                  <Link href={monorepoHref(target.monorepo)}>{target.monorepo}</Link>
                </td>
                <td>{teamName(target.team)}</td>
              </>
            )}
            <td>
              <Tag>{target.plan.stack}</Tag>
            </td>
            <td>
              <HealthPill health={target.health} />
            </td>
            <td>
              <Tooltip label={CACHE_LABEL[target.cache]}>
                <StatusPill tone={target.cache === "reused" ? "ok" : "neutral"} icon={CacheIcon}>
                  {CACHE_SHORT[target.cache]}
                </StatusPill>
              </Tooltip>
            </td>
            <td>
              <Environments target={target} />
            </td>
            <td>{target.lastRun ? <Time iso={target.lastRun.report.run.started_at} /> : "—"}</td>
          </tr>
        );
      })}
    </Table>
  );
}
