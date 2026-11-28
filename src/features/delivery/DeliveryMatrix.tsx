import { ArrowLeftRight, Undo2 } from "lucide-react";
import Link from "next/link";
import { Digest } from "@/components/Code";
import { SignatureBadge } from "@/components/SignatureBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { targetHref } from "@/lib/routes";
import { releaseUrl } from "@/lib/data/releases";
import type { DeliveryCell, DeliveryEnvironment } from "./derive";
import { BuildRef, OriginRef, PrLink, SmokeRef } from "./refs";

function CellBadge({ cell }: { cell: DeliveryCell }) {
  if (cell.rollback) {
    return (
      <StatusPill tone="warn" icon={Undo2}>
        rollback
      </StatusPill>
    );
  }
  if (cell.matchesPrevious === false) {
    return (
      <StatusPill tone="warn" icon={ArrowLeftRight}>
        difere do anterior
      </StatusPill>
    );
  }
  return null;
}

function MatrixCell({ cell }: { cell: DeliveryCell | undefined }) {
  return (
    <span className="stack-xs">
      {cell?.digest ? <Digest digest={cell.digest} /> : <span className="muted">sem imagem</span>}
      {cell && <CellBadge cell={cell} />}
      {cell?.incoming && (
        <span className="row-inline subtle">
          a caminho: <PrLink pr={cell.incoming} />
        </span>
      )}
    </span>
  );
}

/** Digest de cada target em cada ambiente (linhas = targets, colunas = ambientes). */
export function DeliveryMatrix({
  monorepo,
  targets,
  environments,
}: {
  monorepo: string;
  targets: string[];
  environments: DeliveryEnvironment[];
}) {
  if (targets.length === 0) {
    return (
      <EmptyState title="Nenhum target com imagem">
        Os digests aparecem quando o Hermes publicar uma imagem e abrir o primeiro PR de promoção.
      </EmptyState>
    );
  }
  return (
    <Table
      caption="Digest por target e ambiente"
      head={["Target", ...environments.map((e) => e.config.name)]}
    >
      {targets.map((target) => (
        <tr key={target}>
          <th scope="row">
            <Link href={targetHref(monorepo, target)}>{target}</Link>
          </th>
          {environments.map((env) => (
            <td key={env.config.name}>
              <MatrixCell cell={env.cells.find((c) => c.target === target)} />
            </td>
          ))}
        </tr>
      ))}
    </Table>
  );
}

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
        Nenhum overlay deste ambiente declara um digest
        {env.pending.length > 0 ? "; há PR de promoção aberto." : "."}
      </EmptyState>
    );
  }
  return (
    <Table
      caption={`O que está em ${env.config.name} e por quê`}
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
