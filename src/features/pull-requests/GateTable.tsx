import { StatusBadge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import type { GateResult } from "@/lib/contracts";
import { ENFORCEMENT_LABEL } from "@/lib/labels";
import { sortGates } from "./explain";

export function GateTable({ gates }: { gates: GateResult[] }) {
  if (gates.length === 0) return <EmptyState>Nenhum gate registrado.</EmptyState>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Gate</th>
            <th>Alvo</th>
            <th>Nível</th>
            <th>Resultado</th>
            <th>Achados</th>
          </tr>
        </thead>
        <tbody>
          {sortGates(gates).map((gate) => (
            <tr key={`${gate.gate}-${gate.target ?? "repo"}`}>
              <td>{gate.gate}</td>
              <td>{gate.target ?? <span className="muted">repositório</span>}</td>
              <td>{ENFORCEMENT_LABEL[gate.enforcement]}</td>
              <td>
                <StatusBadge status={gate.status} />
              </td>
              <td>{gate.findings?.length ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
