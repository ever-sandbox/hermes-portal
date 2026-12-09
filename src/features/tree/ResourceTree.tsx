import { CircleDashed, Play, Recycle } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import type { HermesReport } from "@/lib/contracts";
import { layoutPlan, ROOT_ID } from "./layout";
import { TreeNodeView } from "./TreeNodeView";

function Legend() {
  return (
    <ul className="tree-legend" aria-label="Legenda">
      <li>
        <span className="dot dot-ok" aria-hidden /> saudável
      </li>
      <li>
        <span className="dot dot-warn" aria-hidden /> pendente
      </li>
      <li>
        <span className="dot dot-bad" aria-hidden /> degradado
      </li>
      <li>
        <span className="dot dot-neutral" aria-hidden /> sem dados / pulado
      </li>
      <li>
        <Recycle size={13} aria-hidden /> cache reaproveitado
      </li>
      <li>
        <Play size={13} aria-hidden /> executado
      </li>
      <li>
        <CircleDashed size={13} aria-hidden /> sem informação de cache
      </li>
      <li>
        <span className="tree-legend-line" aria-hidden /> dependência
      </li>
      <li>
        <span className="tree-legend-line tree-legend-dashed" aria-hidden /> ordem das etapas
      </li>
    </ul>
  );
}

/**
 * Árvore do plano: raiz (commit) → waves → targets, gates pendurados em cada target. Cada nó
 * leva para os gates do target (`nodeHref`). Arestas vêm de "depende de X" nos motivos;
 * sem isso, seguem a ordem das waves.
 */
export function ResourceTree({
  report,
  nodeHref,
}: {
  report: HermesReport;
  nodeHref: (target: string | null) => string;
}) {
  if (report.plan.targets.length === 0) {
    return <EmptyState title="Plano vazio">Nenhum target neste relatório.</EmptyState>;
  }
  const layout = layoutPlan(report);
  const hrefFor = (owner: string | undefined, id: string) =>
    nodeHref(owner === ROOT_ID || id === ROOT_ID ? null : (owner ?? id));
  return (
    <div className="tree-wrap">
      <div className="tree-scroll" tabIndex={0} role="group" aria-label="Árvore do plano">
        <div className="tree-canvas" style={{ width: layout.width, height: layout.height }}>
          <svg className="tree-edges" width={layout.width} height={layout.height} aria-hidden>
            {layout.edges.map((edge) => (
              <path key={edge.id} d={edge.path} className={`tree-edge tree-edge-${edge.kind}`} />
            ))}
          </svg>
          {layout.columns.map((column) => (
            <span key={column.label} className="tree-column" style={{ left: column.x }} aria-hidden>
              {column.label}
            </span>
          ))}
          {layout.nodes.map((node) => (
            <TreeNodeView
              key={node.id}
              node={node}
              sha={report.run.sha}
              href={hrefFor(
                node.owner,
                node.kind === "skipped" ? (node.target?.id ?? node.id) : node.id,
              )}
            />
          ))}
        </div>
      </div>
      <Legend />
    </div>
  );
}
