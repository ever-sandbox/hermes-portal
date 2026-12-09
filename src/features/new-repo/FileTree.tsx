import { FileText, Folder } from "lucide-react";
import type { TreeNode } from "./tree";

/** Até esta profundidade as pastas já vêm abertas; as demais abrem com clique ou Enter. */
const OPEN_DEPTH = 2;

function Leaf({ node }: { node: TreeNode }) {
  return (
    <span className="file-leaf">
      <FileText size={14} aria-hidden />
      <span className="mono">{node.name}</span>
      {node.note && <span className="file-note">{node.note}</span>}
    </span>
  );
}

function Branch({ node, depth }: { node: TreeNode; depth: number }) {
  if (!node.folder) return <Leaf node={node} />;
  if (node.children.length === 0) {
    return (
      <span className="file-leaf">
        <Folder size={14} aria-hidden />
        <span className="mono">{node.name}/</span>
      </span>
    );
  }
  return (
    <details open={depth < OPEN_DEPTH} className="file-folder">
      <summary>
        <Folder size={14} aria-hidden />
        <span className="mono">{node.name}/</span>
        <span className="file-count num">{node.children.length}</span>
      </summary>
      <ul>
        {node.children.map((child) => (
          <li key={child.path}>
            <Branch node={child} depth={depth + 1} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Árvore de arquivos da prévia: pastas recolhíveis (`details`, funciona sem JavaScript). */
export function FileTree({ root }: { root: TreeNode }) {
  return (
    <div className="file-tree">
      <p className="file-root mono">
        <Folder size={14} aria-hidden /> {root.name}/
      </p>
      <ul aria-label={`Arquivos de ${root.name}`}>
        {root.children.map((child) => (
          <li key={child.path}>
            <Branch node={child} depth={1} />
          </li>
        ))}
      </ul>
    </div>
  );
}
