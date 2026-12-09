import Link from "next/link";
import { Digest } from "@/components/Code";
import { SignatureBadge } from "@/components/SignatureBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table } from "@/components/ui/Table";
import { targetHref } from "@/lib/routes";
import { releaseUrl } from "@/lib/data/releases";
import type { DeliveryCell, DeliveryEnvironment } from "./derive";
import { BuildRef, OriginRef, SmokeRef } from "./refs";

/** Versão do build; em produção, com link para o GitHub Release da versão (engine v0.18+). */
function VersionRef({ cell, production }: { cell: DeliveryCell; production: boolean }) {
  if (!cell.version) return <span className="muted">—</span>;
  const url = production
    ? releaseUrl(
        cell.origin?.runUrl ?? cell.build?.report.run.url ?? null,
        cell.target,
        cell.version,
      )
    : null;
  return url ? (
    <a href={url} className="mono">
      v{cell.version}
    </a>
  ) : (
    <span className="mono">v{cell.version}</span>
  );
}

/** "O que está em <ambiente> e por quê": origem de cada digest, sem abrir o Actions. */
export function WhyTable({ env, monorepo }: { env: DeliveryEnvironment; monorepo: string }) {
  const cells = env.cells.filter((cell) => cell.digest);
  if (cells.length === 0) {
    return (
      <EmptyState compact title={`Nada em ${env.config.name}`}>
        Nenhum target tem versão implantada neste ambiente
        {env.pending.length > 0 ? "; há PR de promoção aberto." : "."}
      </EmptyState>
    );
  }
  return (
    <Table
      caption={`Origem de cada versão em ${env.config.name}: build, PR, merge e aprovação`}
      head={["Target", "Versão", "Digest", "Construído em", "Chegou por", "Smoke"]}
    >
      {cells.map((cell) => (
        <tr key={cell.target}>
          <th scope="row">
            <Link href={targetHref(monorepo, cell.target)}>{cell.target}</Link>
          </th>
          <td>
            <VersionRef cell={cell} production={env.config.production} />
          </td>
          <td>
            <span className="stack-xs">
              <Digest digest={cell.digest as string} />
              <SignatureBadge signed={cell.signed} />
            </span>
          </td>
          <td>
            <BuildRef cell={cell} monorepo={monorepo} />
          </td>
          <td>
            <OriginRef cell={cell} />
          </td>
          <td>
            <SmokeRef cell={cell} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
