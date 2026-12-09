import { ArrowLeft, FolderGit2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { policyHref, policyOrgHref } from "@/lib/routes";
import type { RepoViolations } from "./findings";
import type { OrgState } from "./load";
import { LevelPill, ModeText, PoliciesHeader, PoliciesNotice } from "./PolicyBits";

const HEAD = ["Regra", "Título", "Nível", "Modo (atual → pretendido)", "Mensagens"];

function HitsTable({ org, repo }: { org: string; repo: RepoViolations }) {
  return (
    <Table caption={`Violações de ${repo.name} por regra`} head={HEAD}>
      {repo.hits.map(({ rule, messages }) => (
        <tr key={rule.id}>
          <th scope="row">
            <Link href={policyHref(org, rule.id)} className="mono">
              {rule.id}
            </Link>
          </th>
          <td>{rule.title}</td>
          <td>
            <LevelPill level={rule.level} />
          </td>
          <td>
            <ModeText current={rule.mode.current} target={rule.mode.target} />
          </td>
          <td>
            <ul className="policy-messages">
              {messages.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
          </td>
        </tr>
      ))}
    </Table>
  );
}

/** `/politicas/<org>/repos/<repo>`: o que a última auditoria achou num repositório. */
export function PolicyRepoView({
  org,
  source,
  repo,
  violations,
  monorepoHref,
}: {
  org: OrgState;
  source: string | null;
  repo: string;
  violations: RepoViolations | null;
  /** Página do monorepo no portal, quando o repositório é um monorepo configurado. */
  monorepoHref: string | null;
}) {
  const count = violations?.hits.length ?? 0;
  return (
    <div className="stack">
      <PoliciesHeader org={org} source={source} title={`${repo} · políticas`} />
      <div className="row-between">
        <Link href={policyOrgHref(org.org)} className="row-inline">
          <ArrowLeft size={14} aria-hidden /> Visão de {org.org}
        </Link>
        {monorepoHref && (
          <ButtonLink href={monorepoHref} variant="ghost">
            <FolderGit2 size={16} aria-hidden /> Abrir o monorepo
          </ButtonLink>
        )}
      </div>
      <PoliciesNotice error={org.error} />
      <Panel
        title="Violações"
        hint={
          violations
            ? `${count} ${count === 1 ? "regra violada" : "regras violadas"} · ${violations.findings} achados`
            : undefined
        }
        flush
      >
        {violations ? (
          <HitsTable org={org.org} repo={violations} />
        ) : (
          <EmptyState compact icon={ShieldCheck}>
            {org.compliance
              ? "A última auditoria não achou nada fora das regras neste repositório."
              : "Esta organização ainda não tem auditoria."}
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}
