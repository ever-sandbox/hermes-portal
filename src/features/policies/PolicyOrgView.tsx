import { Building2, FolderGit2, ListChecks } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { policyRepoHref, policyRulesHref } from "@/lib/routes";
import { orgTargets, repoViolations, type RepoViolations, type TargetGroup } from "./findings";
import { HitList } from "./HitList";
import type { OrgState } from "./load";
import { PoliciesEmpty, PoliciesHeader, PoliciesNotice } from "./PolicyBits";
import { StatusCards } from "./StatusCards";

function TargetsPanel({ org, groups }: { org: string; groups: TargetGroup[] }) {
  return (
    <Panel
      id="organizacao"
      title="Organização"
      icon={<Building2 size={16} aria-hidden />}
      hint="Violações da própria org, dos times e dos pacotes."
      flush
    >
      {groups.length === 0 ? (
        <EmptyState compact>Nenhuma violação fora dos repositórios.</EmptyState>
      ) : (
        <Table caption={`Violações de ${org} fora dos repositórios`} head={HEAD_TARGETS}>
          {groups.map((group) => (
            <tr key={group.target}>
              <th scope="row" className="mono">
                {group.target}
              </th>
              <td>
                <HitList org={org} hits={group.hits} />
              </td>
              <td className="num">{group.findings}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

const HEAD_TARGETS = ["Onde", "Regras violadas", "Achados"];
const HEAD_REPOS = ["Repositório", "Regras violadas", "Achados", "DEVE", "DEVERIA"];

function ReposPanel({ org, repos }: { org: string; repos: RepoViolations[] }) {
  return (
    <Panel
      id="monorepos"
      title="Monorepos"
      icon={<FolderGit2 size={16} aria-hidden />}
      hint="Repositórios com violação, os piores primeiro."
      flush
    >
      {repos.length === 0 ? (
        <EmptyState compact>Nenhum repositório com violação na última auditoria.</EmptyState>
      ) : (
        <Table caption={`Repositórios de ${org} com violação`} head={HEAD_REPOS}>
          {repos.map((repo) => (
            <tr key={repo.target}>
              <th scope="row">
                <Link href={policyRepoHref(org, repo.name)} className="mono">
                  {repo.name}
                </Link>
              </th>
              <td className="num">{repo.hits.length}</td>
              <td className="num">{repo.findings}</td>
              <td className="num">{repo.levels.DEVE}</td>
              <td className="num">{repo.levels.DEVERIA}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

/** `/politicas/<org>`: resumo da org, violações da org (times, pacotes) e por repositório. */
export function PolicyOrgView({ org, source }: { org: OrgState; source: string | null }) {
  const rules = policyRulesHref(org.org);
  const actions = (
    <ButtonLink href={rules} variant="ghost">
      <ListChecks size={16} aria-hidden /> Todas as regras
    </ButtonLink>
  );
  if (!org.catalog) {
    return (
      <div className="stack">
        <PoliciesHeader org={org} source={source} />
        <PoliciesEmpty error={org.error} />
      </div>
    );
  }
  return (
    <div className="stack">
      <PoliciesHeader org={org} source={source} />
      <PoliciesNotice error={org.error} />
      <StatusCards rows={org.rows} href={(status) => `${rules}?status=${status}`} />
      <div className="row-between">
        <span className="subtle">{org.rows.length} regras no catálogo desta org.</span>
        {actions}
      </div>
      <TargetsPanel org={org.org} groups={orgTargets(org.rows)} />
      <ReposPanel org={org.org} repos={repoViolations(org.rows)} />
    </div>
  );
}
