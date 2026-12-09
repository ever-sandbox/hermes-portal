import {
  Database,
  FileWarning,
  Image as ImageIcon,
  LayoutDashboard,
  Network,
  ShieldCheck,
} from "lucide-react";
import { Digest } from "@/components/Code";
import { SignatureBadge } from "@/components/SignatureBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tag } from "@/components/ui/StatusPill";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import { Tabs } from "@/components/ui/Tabs";
import { collectFixes } from "@/features/pull-requests/explain";
import { FixList } from "@/features/pull-requests/FixList";
import { gateAnchor, GateTable } from "@/features/pull-requests/GateTable";
import { ResourceTree } from "@/features/tree/ResourceTree";
import type { SecurityContext } from "@/features/security/load";
import { SecurityPanel } from "@/features/security/SecurityPanel";
import type { Artifact, HermesReport } from "@/lib/contracts";

export const REPORT_TABS = ["resumo", "arvore", "gates", "achados", "imagens"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

/** Abas comuns às páginas de PR e de execução (estilo painel de aplicação do Argo CD). */
export function ReportTabs({
  report,
  base,
  active,
}: {
  report: HermesReport;
  base: string;
  active: ReportTab;
}) {
  const problems = report.gates.filter(
    (g) => g.status !== "passed" && !g.status.startsWith("skipped:"),
  ).length;
  return (
    <Tabs
      label="Seções do relatório"
      active={active}
      items={[
        {
          id: "resumo",
          label: "Resumo",
          href: `${base}?aba=resumo`,
          icon: <LayoutDashboard size={16} aria-hidden />,
        },
        {
          id: "arvore",
          label: "Árvore",
          href: `${base}?aba=arvore`,
          icon: <Network size={16} aria-hidden />,
        },
        {
          id: "gates",
          label: "Gates",
          href: `${base}?aba=gates`,
          icon: <ShieldCheck size={16} aria-hidden />,
          count: problems || undefined,
        },
        {
          id: "achados",
          label: "Achados",
          href: `${base}?aba=achados`,
          icon: <FileWarning size={16} aria-hidden />,
          count: collectFixes(report).length,
        },
        {
          id: "imagens",
          label: "Imagens",
          href: `${base}?aba=imagens`,
          icon: <ImageIcon size={16} aria-hidden />,
          count: report.artifacts?.length ?? 0,
        },
      ]}
    />
  );
}

/** Imagem de migração do banco (ADR 0037 do engine): não confundir com a da aplicação. */
function ImageKindTag({ kind }: { kind: Artifact["kind"] }) {
  if (kind !== "migration") return null;
  return (
    <Tag title="Imagem com as migrações Liquibase do banco deste target">
      <Database size={12} aria-hidden /> migração do banco
    </Tag>
  );
}

function Images({ report }: { report: HermesReport }) {
  const artifacts = report.artifacts ?? [];
  if (artifacts.length === 0) {
    return (
      <EmptyState icon={ImageIcon} title="Nenhuma imagem publicada">
        Imagens só são publicadas em builds aprovados da main.
      </EmptyState>
    );
  }
  return (
    <Table
      caption="Imagens publicadas"
      head={["Target", "Versão", "Imagem", "Digest", "Assinatura", "Tags"]}
    >
      {artifacts.map((artifact) => (
        <tr key={`${artifact.target}-${artifact.kind ?? "app"}-${artifact.digest}`}>
          <td>
            <span className="stack-xs">
              <strong>{artifact.target}</strong>
              <ImageKindTag kind={artifact.kind} />
            </span>
          </td>
          <td className="mono">{artifact.version ? `v${artifact.version}` : "—"}</td>
          <td className="mono">{artifact.image}</td>
          <td>
            <Digest digest={artifact.digest} />
          </td>
          <td>
            <SignatureBadge signed={artifact.signed ?? false} />
          </td>
          <td className="subtle">{(artifact.tags ?? []).join(", ") || "—"}</td>
        </tr>
      ))}
    </Table>
  );
}

/** Conteúdo das abas que não dependem do tipo de página (árvore, gates, achados, imagens). */
export function ReportTabContent({
  report,
  base,
  active,
  security,
}: {
  report: HermesReport;
  base: string;
  active: Exclude<ReportTab, "resumo">;
  security: SecurityContext;
}) {
  if (active === "arvore") {
    return (
      <Panel
        title="Árvore do plano"
        hint="Etapas em colunas, na ordem de execução; gates abaixo de cada target. Clique num nó para ver os gates."
        flush
      >
        <ResourceTree
          report={report}
          nodeHref={(target) => `${base}?aba=gates#${gateAnchor(target)}`}
        />
      </Panel>
    );
  }
  if (active === "gates") {
    return (
      <div className="stack">
        <SecurityPanel report={report} {...security} />
        <Panel title="Gates" hint="Por target; problemas primeiro." flush>
          <GateTable gates={report.gates} />
        </Panel>
      </div>
    );
  }
  if (active === "achados") {
    return (
      <Panel title="Achados e como corrigir" flush>
        <FixList items={collectFixes(report)} />
      </Panel>
    );
  }
  return (
    <Panel title="Imagens publicadas" hint="Sempre referenciadas por digest." flush>
      <Images report={report} />
    </Panel>
  );
}
