import { ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table } from "@/components/ui/Table";
import type { GateResult } from "@/lib/contracts";
import { ENFORCEMENT_LABEL } from "@/lib/labels";
import { groupGates } from "./explain";
import { gateLabel } from "@/lib/rules";

/** Âncora usada pela árvore: `#repositorio` ou `#target-<id>`. */
export function gateAnchor(target: string | null | undefined): string {
  return target ? `target-${target}` : "repositorio";
}

export function GateTable({ gates }: { gates: GateResult[] }) {
  if (gates.length === 0) {
    return (
      <EmptyState icon={ShieldCheck} title="Nenhum gate registrado">
        O relatório não trouxe resultados de gates.
      </EmptyState>
    );
  }
  return (
    <Table caption="Gates" head={["Target", "Gate", "Nível", "Resultado", "Achados"]}>
      {groupGates(gates).flatMap((group) =>
        group.gates.map((gate, index) => (
          <tr
            key={`${group.target ?? "repo"}-${gate.gate}-${index}`}
            id={index === 0 ? gateAnchor(group.target) : undefined}
            className={index === 0 ? "group-start" : undefined}
          >
            <td>
              {index === 0 ? (group.target ?? <span className="muted">repositório</span>) : ""}
            </td>
            <td title={gate.gate}>{gateLabel(gate.gate)}</td>
            <td>{ENFORCEMENT_LABEL[gate.enforcement]}</td>
            <td>
              <StatusBadge status={gate.status} />
            </td>
            <td className="num">{gate.findings?.length ?? 0}</td>
          </tr>
        )),
      )}
    </Table>
  );
}
