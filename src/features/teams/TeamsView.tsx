import { Users } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { loadPortal } from "@/features/monorepos/load";
import { HealthPill, SyncPill } from "@/features/monorepos/StatusPills";
import { Table } from "@/components/ui/Table";
import { plural } from "@/lib/format";
import { monorepoHref } from "@/lib/routes";
import { groupByTeam, teamName, teamSlug } from "./derive";

/** Times e os monorepos de cada um (um time costuma ter vários). */
export async function TeamsView() {
  const { teams, monorepos } = await loadPortal();
  const groups = groupByTeam(
    monorepos.map((m) => ({ ...m.summary, targets: m.targets.length })),
    teams,
  );
  return (
    <>
      <PageHeader title="Times">
        Quem é dono de cada monorepo. Fonte:{" "}
        {teams.length > 0 ? "mapeamento de times" : "nenhum mapeamento (todos sem time)"}.
      </PageHeader>
      {groups.length === 0 && (
        <div className="panel">
          <EmptyState icon={Users} title="Nenhum time">
            Declare os times e seus monorepos para agrupar a visão.
          </EmptyState>
        </div>
      )}
      <div className="stack">
        {groups.map((group) => (
          <Panel
            key={teamSlug(group.team)}
            id={`time-${teamSlug(group.team)}`}
            icon={<Users size={16} aria-hidden />}
            title={teamName(group.team)}
            hint={`${plural(group.items.length, "monorepo", "monorepos")} · ${plural(
              group.items.reduce((sum, item) => sum + item.targets, 0),
              "target",
              "targets",
            )}`}
            actions={
              <Link href={`/monorepos?time=${teamSlug(group.team)}`}>Filtrar monorepos</Link>
            }
            flush
          >
            {group.items.length === 0 ? (
              <EmptyState compact>Nenhum monorepo deste time publicou relatórios ainda.</EmptyState>
            ) : (
              <Table
                caption={`Monorepos de ${teamName(group.team)}`}
                head={["Monorepo", "Targets", "Saúde", "Sincronia"]}
              >
                {group.items.map((item) => (
                  <tr key={item.monorepo.name}>
                    <td>
                      <Link href={monorepoHref(item.monorepo.name)}>
                        <strong>{item.monorepo.name}</strong>
                      </Link>
                      <div className="subtle mono">{item.monorepo.repo}</div>
                    </td>
                    <td className="num">{item.targets}</td>
                    <td>
                      <HealthPill health={item.health} />
                    </td>
                    <td>
                      <SyncPill sync={item.sync} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>
        ))}
      </div>
    </>
  );
}
