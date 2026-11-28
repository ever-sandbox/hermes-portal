import { CircleDashed, GitCommitHorizontal, Play, Recycle } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { CheckStatus } from "@/lib/contracts";
import { CACHE_LABEL, CHECK_STATUS_LABEL, TONE_LABEL } from "@/lib/labels";
import { shortSha } from "@/lib/format";
import type { TreeNode } from "./layout";
import { stackAbbr } from "./stack";

const CACHE_ICON = { reused: Recycle, executed: Play, unknown: CircleDashed } as const;

function shortStatus(status: CheckStatus): string {
  return status.startsWith("skipped:") ? "pulado" : CHECK_STATUS_LABEL[status];
}

function box(node: TreeNode): CSSProperties {
  return { left: node.x, top: node.y, width: node.width, height: node.height };
}

function describe(node: TreeNode, sha: string): string {
  if (node.kind === "root") return `Plano do commit ${shortSha(sha)}: ${TONE_LABEL[node.tone]}`;
  if (node.kind === "gate" && node.gate) {
    return `Gate ${node.label} de ${node.owner === "__plano__" ? "repositório" : node.owner}: ${CHECK_STATUS_LABEL[node.gate.status]}`;
  }
  if (node.kind === "skipped") return `Target ${node.label}: fora do plano`;
  return `Target ${node.label}: ${TONE_LABEL[node.tone]}, ${CACHE_LABEL[node.cache ?? "unknown"]}`;
}

function TargetBody({ node }: { node: TreeNode }) {
  const CacheIcon = CACHE_ICON[node.cache ?? "unknown"];
  return (
    <>
      <span className="tree-stack" aria-hidden>
        {stackAbbr(node.target?.stack ?? "?")}
      </span>
      <span className="tree-text">
        <strong className="truncate">{node.label}</strong>
        <span className="truncate tree-sub">
          {node.target ? `${node.target.stack} · ${node.target.path}` : "fora de plan.targets"}
        </span>
      </span>
      {node.kind === "target" && (
        <span
          className="tree-cache"
          data-cache={node.cache}
          title={CACHE_LABEL[node.cache ?? "unknown"]}
        >
          <CacheIcon size={14} aria-hidden />
        </span>
      )}
    </>
  );
}

function RootBody({ sha, verdict }: { sha: string; verdict: string }) {
  return (
    <>
      <span className="tree-stack tree-stack-root" aria-hidden>
        <GitCommitHorizontal size={16} />
      </span>
      <span className="tree-text">
        <strong>Plano</strong>
        <span className="tree-sub mono">
          {shortSha(sha)} · {verdict}
        </span>
      </span>
    </>
  );
}

export function TreeNodeView({ node, href, sha }: { node: TreeNode; href: string; sha: string }) {
  const className = `tree-node tree-${node.kind} tone-${node.tone}`;
  const label = describe(node, sha);
  if (node.kind === "gate" && node.gate) {
    return (
      <Link href={href} className={className} style={box(node)} aria-label={label} scroll={false}>
        <span className={`dot dot-${node.tone}`} aria-hidden />
        <span className="truncate">{node.label}</span>
        <span className="tree-gate-status">{shortStatus(node.gate.status)}</span>
      </Link>
    );
  }
  return (
    <Link href={href} className={className} style={box(node)} aria-label={label} scroll={false}>
      {node.kind === "root" ? (
        <RootBody sha={sha} verdict={TONE_LABEL[node.tone]} />
      ) : (
        <TargetBody node={node} />
      )}
    </Link>
  );
}
