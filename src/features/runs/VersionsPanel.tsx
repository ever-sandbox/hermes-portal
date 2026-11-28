import { Tag } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { Table } from "@/components/ui/Table";
import type { HermesReport } from "@/lib/contracts";

const LEVEL: Record<string, string> = {
  major: "major (quebra)",
  minor: "minor",
  patch: "patch",
  "": "sem mudança versionável",
};

/** SemVer dos targets do plano (engine v0.17+); no PR é a versão prevista. */
export function VersionsPanel({ report }: { report: HermesReport }) {
  const versions = report.versions ?? [];
  if (versions.length === 0) return null;
  const pr = report.run.event === "pull_request";
  return (
    <Panel
      title="Versões"
      icon={<Tag size={16} aria-hidden />}
      hint={
        pr
          ? "Versão prevista se o PR entrar (commits Conventional Commits desde a última tag)."
          : "Versão deste build; a tag <target>/vX.Y.Z nasce na liberação em produção."
      }
      flush
    >
      <Table caption="Versões por target" head={["Target", "Anterior", "Versão", "Nível"]}>
        {versions.map((v) => (
          <tr key={v.target}>
            <th scope="row">{v.target}</th>
            <td className="mono subtle">{v.previous ? `v${v.previous}` : "—"}</td>
            <td className="mono">
              <strong>v{v.version}</strong>
            </td>
            <td>{LEVEL[v.level ?? ""] ?? v.level}</td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}
