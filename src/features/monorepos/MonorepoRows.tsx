import Link from "next/link";
import { Sha } from "@/components/Code";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import type { RepoDevModeState } from "@/features/governance/dev-mode";
import { RepoDevModeBadge } from "@/features/security/DevMode";
import { teamName } from "@/features/teams/derive";
import { EnvironmentDots, HealthPill, SyncPill } from "./StatusPills";
import type { MonorepoSummary } from "./summary";
import { monorepoHref } from "@/lib/routes";

export function MonorepoRows({
  summaries,
  now,
  devModes = {},
}: {
  summaries: MonorepoSummary[];
  now: number;
  /** Modo dev de cada monorepo, pelo nome. */
  devModes?: Record<string, RepoDevModeState>;
}) {
  return (
    <div className="panel">
      <Table
        caption="Monorepos"
        head={[
          "Monorepo",
          "Time",
          "Targets",
          "Saúde",
          "Sincronia",
          "Último commit",
          "Última execução",
        ]}
      >
        {summaries.map(({ monorepo, team, targetCount, latest, health, sync, environments }) => (
          <tr key={monorepo.name}>
            <td>
              <Link href={monorepoHref(monorepo.name)}>
                <strong>{monorepo.name}</strong>
              </Link>
              <div className="subtle">{monorepo.repo}</div>
              {devModes[monorepo.name] && <RepoDevModeBadge state={devModes[monorepo.name]!} />}
            </td>
            <td>{teamName(team)}</td>
            <td className="num">{targetCount}</td>
            <td>
              <HealthPill health={health} />
            </td>
            <td>
              <div className="stack-sm sync-cell">
                <SyncPill sync={sync} />
                <EnvironmentDots environments={environments} />
              </div>
            </td>
            <td>{latest ? <Sha sha={latest.report.run.sha} /> : "—"}</td>
            <td>{latest ? <Time iso={latest.report.run.started_at} now={now} /> : "nenhuma"}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
