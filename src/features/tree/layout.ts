/**
 * Layout da "árvore de recursos" do plano (inspirada na visão de aplicação do Argo CD):
 * colunas = raiz + waves (+ fora do plano), nós = targets, gates pendurados abaixo de cada target.
 * Função pura: recebe o relatório e devolve posições e caminhos SVG.
 */
import { gateLabel } from "@/lib/rules";
import type { CacheStatus, GateResult, HermesReport, TargetPlan } from "@/lib/contracts";
import { checkStatusTone, type Tone } from "@/lib/labels";
import { sortGates } from "@/features/pull-requests/explain";

export const TREE = {
  nodeWidth: 224,
  nodeHeight: 58,
  gateHeight: 26,
  gateGap: 6,
  gateIndent: 20,
  columnGap: 72,
  rowGap: 20,
  padding: 16,
  header: 32,
} as const;

export type NodeKind = "root" | "target" | "gate" | "skipped";
export type EdgeKind = "dependency" | "order" | "root" | "gate";

export interface TreeNode {
  id: string;
  kind: NodeKind;
  label: string;
  tone: Tone;
  x: number;
  y: number;
  width: number;
  height: number;
  column: number;
  target?: TargetPlan;
  gate?: GateResult;
  cache?: CacheStatus;
  /** Target (ou raiz) ao qual um gate pertence. */
  owner?: string;
}

export interface TreeEdge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  path: string;
}

export interface TreeColumn {
  label: string;
  x: number;
}

export interface TreeLayout {
  nodes: TreeNode[];
  edges: TreeEdge[];
  columns: TreeColumn[];
  width: number;
  height: number;
}

export const ROOT_ID = "__plano__";
const DEPENDS = /^depende de ([A-Za-z0-9._-]+)/;

/** Dependências citadas nos motivos do plano ("depende de X"), quando o engine as informa. */
export function dependenciesOf(target: TargetPlan | undefined): string[] {
  if (!target) return [];
  return target.reasons.flatMap((reason) => {
    const match = DEPENDS.exec(reason);
    return match?.[1] ? [match[1]] : [];
  });
}

const TONE_RANK: Record<Tone, number> = { bad: 0, warn: 1, ok: 2, neutral: 3 };

/** Pior status entre os gates; gates pulados não escondem um aprovado. */
export function worstTone(gates: GateResult[]): Tone {
  const tones = gates.map((gate) => checkStatusTone(gate.status));
  if (tones.length === 0) return "neutral";
  return tones.reduce((worst, tone) => (TONE_RANK[tone] < TONE_RANK[worst] ? tone : worst));
}

function columnX(column: number): number {
  return TREE.padding + column * (TREE.nodeWidth + TREE.columnGap);
}

function curve(from: TreeNode, to: TreeNode): string {
  const x1 = from.x + from.width;
  const y1 = from.y + TREE.nodeHeight / 2;
  const x2 = to.x;
  const y2 = to.y + TREE.nodeHeight / 2;
  const mid = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
}

function elbow(owner: TreeNode, gate: TreeNode): string {
  const x = owner.x + TREE.gateIndent / 2;
  const y = gate.y + TREE.gateHeight / 2;
  return `M ${x} ${owner.y + TREE.nodeHeight} V ${y} H ${gate.x}`;
}

interface Placed {
  main: TreeNode;
  gates: TreeNode[];
  bottom: number;
}

/** Posiciona um nó e, logo abaixo, os gates que pertencem a ele. */
function place(
  main: Omit<TreeNode, "y" | "x" | "width" | "height">,
  gates: GateResult[],
  top: number,
): Placed {
  const x = columnX(main.column);
  const node: TreeNode = { ...main, x, y: top, width: TREE.nodeWidth, height: TREE.nodeHeight };
  let y = top + TREE.nodeHeight + TREE.gateGap;
  const gateNodes = sortGates(gates).map((gate, index) => {
    const gateNode: TreeNode = {
      id: `${main.id}::${gate.gate}::${index}`,
      kind: "gate",
      // Sem o parêntese ("Análise estática"): o nó do gate é estreito.
      label: gateLabel(gate.gate).replace(/ \(.*\)$/, ""),
      tone: checkStatusTone(gate.status),
      x: x + TREE.gateIndent,
      y,
      width: TREE.nodeWidth - TREE.gateIndent,
      height: TREE.gateHeight,
      column: main.column,
      gate,
      owner: main.id,
    };
    y += TREE.gateHeight + TREE.gateGap;
    return gateNode;
  });
  return { main: node, gates: gateNodes, bottom: y - TREE.gateGap };
}

function targetEdges(
  node: TreeNode,
  waveIndex: number,
  byId: Map<string, TreeNode>,
  previousWave: TreeNode[],
): TreeEdge[] {
  const deps = dependenciesOf(node.target).filter((dep) => {
    const source = byId.get(dep);
    return source !== undefined && source.column < node.column;
  });
  const edge = (from: TreeNode, kind: EdgeKind): TreeEdge => ({
    id: `${from.id}->${node.id}`,
    from: from.id,
    to: node.id,
    kind,
    path: curve(from, node),
  });
  if (deps.length > 0) return deps.map((dep) => edge(byId.get(dep) as TreeNode, "dependency"));
  if (waveIndex === 0) return [edge(byId.get(ROOT_ID) as TreeNode, "root")];
  return previousWave.map((prev) => edge(prev, "order"));
}

export function layoutPlan(report: HermesReport): TreeLayout {
  const targets = new Map(report.plan.targets.map((t) => [t.id, t]));
  const gatesFor = (id: string | null) => report.gates.filter((g) => (g.target ?? null) === id);
  const nodes: TreeNode[] = [];
  const edges: TreeEdge[] = [];
  const top = TREE.padding + TREE.header;
  let height = top;

  const root = place(
    { id: ROOT_ID, kind: "root", label: "plano", tone: checkStatusTone(report.verdict), column: 0 },
    gatesFor(null),
    top,
  );
  const columns: TreeColumn[] = [{ label: "Execução", x: columnX(0) }];
  nodes.push(root.main, ...root.gates);
  edges.push(
    ...root.gates.map((g) => ({
      id: `${ROOT_ID}->${g.id}`,
      from: ROOT_ID,
      to: g.id,
      kind: "gate" as const,
      path: elbow(root.main, g),
    })),
  );
  height = Math.max(height, root.bottom);

  const byId = new Map<string, TreeNode>([[ROOT_ID, root.main]]);
  let previousWave: TreeNode[] = [];
  report.plan.waves.forEach((wave, waveIndex) => {
    const column = waveIndex + 1;
    columns.push({ label: `Etapa ${column}`, x: columnX(column) });
    let y = top;
    const current: TreeNode[] = [];
    for (const id of wave) {
      const target = targets.get(id);
      const gates = gatesFor(id);
      const placed = place(
        {
          id,
          kind: "target",
          label: id,
          tone: worstTone(gates),
          column,
          target,
          cache: target?.cache ?? "unknown",
        },
        gates,
        y,
      );
      byId.set(id, placed.main);
      edges.push(...targetEdges(placed.main, waveIndex, byId, previousWave));
      edges.push(
        ...placed.gates.map((g) => ({
          id: `${id}->${g.id}`,
          from: id,
          to: g.id,
          kind: "gate" as const,
          path: elbow(placed.main, g),
        })),
      );
      nodes.push(placed.main, ...placed.gates);
      current.push(placed.main);
      y = placed.bottom + TREE.rowGap;
      height = Math.max(height, placed.bottom);
    }
    previousWave = current;
  });

  const skipped = report.plan.targets.filter((t) => !t.selected);
  if (skipped.length > 0) {
    const column = report.plan.waves.length + 1;
    columns.push({ label: "Fora do plano", x: columnX(column) });
    skipped.forEach((target, index) => {
      const y = top + index * (TREE.nodeHeight + TREE.rowGap);
      nodes.push({
        id: `skip::${target.id}`,
        kind: "skipped",
        label: target.id,
        tone: "neutral",
        x: columnX(column),
        y,
        width: TREE.nodeWidth,
        height: TREE.nodeHeight,
        column,
        target,
      });
      height = Math.max(height, y + TREE.nodeHeight);
    });
  }

  const width = columnX(columns.length - 1) + TREE.nodeWidth + TREE.padding;
  return { nodes, edges, columns, width, height: height + TREE.padding };
}
