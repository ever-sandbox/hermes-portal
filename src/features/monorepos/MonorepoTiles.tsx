import { Boxes, Users } from "lucide-react";
import Link from "next/link";
import { Sha } from "@/components/Code";
import { Tag } from "@/components/ui/StatusPill";
import { Term } from "@/components/ui/Term";
import type { RepoDevModeState } from "@/features/governance/dev-mode";
import { RepoDevModeBadge } from "@/features/security/DevMode";
import { Time } from "@/components/ui/Time";
import { teamName } from "@/features/teams/derive";
import { plural } from "@/lib/format";
import { HEALTH_TONE, SYNC_HELP } from "./health";
import { EnvironmentDots, HealthPill, SyncPill } from "./StatusPills";
import type { MonorepoSummary } from "./summary";
import { monorepoHref } from "@/lib/routes";

function Tile({
  summary,
  now,
  showTeam,
  devMode,
}: {
  summary: MonorepoSummary;
  now: number;
  showTeam: boolean;
  devMode: RepoDevModeState | undefined;
}) {
  const { monorepo, latest } = summary;
  return (
    <li className={`tile tone-${HEALTH_TONE[summary.health]}`}>
      <div className="tile-head">
        <span className="tile-icon" aria-hidden>
          <Boxes size={18} />
        </span>
        <div className="tile-title">
          <h2>
            <Link href={monorepoHref(monorepo.name)} className="stretched-link">
              {monorepo.name}
            </Link>
          </h2>
          <p className="truncate subtle">{monorepo.repo}</p>
        </div>
      </div>
      <dl className="tile-meta">
        {showTeam && (
          <>
            <dt>Time</dt>
            <dd>
              <Tag>
                <Users size={12} aria-hidden /> {teamName(summary.team)}
              </Tag>
            </dd>
          </>
        )}
        <dt>Saúde</dt>
        <dd>
          <HealthPill health={summary.health} />
        </dd>
        <dt>
          <Term label={SYNC_HELP}>Sincronia</Term>
        </dt>
        <dd className="stack-sm">
          <SyncPill sync={summary.sync} />
          <EnvironmentDots environments={summary.environments} />
        </dd>
        {devMode && devMode.kind !== "none" && (
          <>
            <dt>Modo dev</dt>
            <dd>
              <RepoDevModeBadge state={devMode} />
            </dd>
          </>
        )}
        <dt>Último commit</dt>
        <dd>{latest ? <Sha sha={latest.report.run.sha} /> : <span className="muted">—</span>}</dd>
        <dt>Última execução</dt>
        <dd>
          {latest ? (
            <Time iso={latest.report.run.started_at} now={now} />
          ) : (
            <span className="muted">nenhuma</span>
          )}
        </dd>
      </dl>
      <p className="tile-foot subtle num">
        {plural(summary.targetCount, "target", "targets")} ·{" "}
        {plural(summary.runCount, "execução", "execuções")} ·{" "}
        {plural(summary.openPullRequests, "PR com execução", "PRs com execução")}
      </p>
    </li>
  );
}

export function MonorepoTiles({
  summaries,
  now,
  showTeam = true,
  devModes = {},
}: {
  summaries: MonorepoSummary[];
  now: number;
  showTeam?: boolean;
  /** Modo dev de cada monorepo, pelo nome. */
  devModes?: Record<string, RepoDevModeState>;
}) {
  return (
    <ul className="tiles" aria-label="Monorepos">
      {summaries.map((summary) => (
        <Tile
          key={summary.monorepo.name}
          summary={summary}
          now={now}
          showTeam={showTeam}
          devMode={devModes[summary.monorepo.name]}
        />
      ))}
    </ul>
  );
}
