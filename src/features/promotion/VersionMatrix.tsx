import { ExternalLink, GitMerge, Hand, Undo2 } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { Time } from "@/components/ui/Time";
import { PrLink } from "@/features/delivery/refs";
import { targetHref } from "@/lib/routes";
import type { MatrixCell, MatrixRow } from "./matrix";
import { VersionWithDigest } from "./VersionBadge";
import { WAITING_LABEL } from "./waiting";

/** "entrou há 2 dias pelo PR #41" (PR detalhado, ou só o número citado no commit). */
function EnteredBy({ cell, repo }: { cell: MatrixCell; repo: string }) {
  if (!cell.version.digest) return null;
  const pr = cell.pullRequest ? (
    <PrLink pr={cell.pullRequest} />
  ) : cell.prNumber ? (
    <a href={`https://github.com/${repo}/pull/${cell.prNumber}`} rel="noreferrer" target="_blank">
      <GitMerge size={14} aria-hidden /> PR #{cell.prNumber}
      <span className="visually-hidden"> (abre o GitHub em nova aba)</span>
      <ExternalLink size={12} aria-hidden />
    </a>
  ) : null;
  if (!cell.enteredAt && !pr) return <span className="subtle">entrada desconhecida</span>;
  return (
    <span className="row-inline subtle">
      entrou {cell.enteredAt && <Time iso={cell.enteredAt} />}
      {pr && <>por {pr}</>}
    </span>
  );
}

function Cell({ cell, repo }: { cell: MatrixCell; repo: string }) {
  return (
    <span className="stack-xs">
      <VersionWithDigest info={cell.version} />
      <EnteredBy cell={cell} repo={repo} />
      {cell.rollback && (
        <StatusPill tone="warn" icon={Undo2}>
          rollback
        </StatusPill>
      )}
      {cell.incoming && (
        <span className="row-inline subtle">
          a caminho: <PrLink pr={cell.incoming} />
        </span>
      )}
      {cell.waiting && (
        <StatusPill tone="warn" icon={Hand}>
          {WAITING_LABEL[cell.waiting]}
        </StatusPill>
      )}
    </span>
  );
}

/** Matriz target × ambiente: versão, digest curto e quando/por qual PR entrou. */
export function VersionMatrix({
  monorepo,
  repo,
  environments,
  rows,
  showTarget = true,
}: {
  monorepo: string;
  repo: string;
  environments: Array<{ name: string; production: boolean }>;
  rows: MatrixRow[];
  showTarget?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState title="Nenhum target com imagem">
        As versões aparecem quando o Hermes publicar uma imagem e promover para o primeiro ambiente.
      </EmptyState>
    );
  }
  const head = environments.map((e) => (e.production ? `${e.name} (produção)` : e.name));
  return (
    <Table caption="Versão por target e ambiente" head={showTarget ? ["Target", ...head] : head}>
      {rows.map((row) => (
        <tr key={row.target}>
          {showTarget && (
            <th scope="row">
              <Link href={targetHref(monorepo, row.target)}>{row.target}</Link>
            </th>
          )}
          {row.cells.map((cell) => (
            <td key={cell.environment} className={cell.waiting ? "cell-waiting" : undefined}>
              <Cell cell={cell} repo={repo} />
            </td>
          ))}
        </tr>
      ))}
    </Table>
  );
}
