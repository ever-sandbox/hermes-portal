import { GitPullRequestArrow, GitPullRequestClosed, Info, Send, Zap } from "lucide-react";
import { Linkify } from "@/components/ui/Linkify";
import { Panel } from "@/components/ui/Panel";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import type { HermesReport } from "@/lib/contracts";
import { deliveryLine, type DeliveryKind } from "./delivery-lines";

const ICON: Record<DeliveryKind, typeof Send> = {
  opened: GitPullRequestArrow,
  closed: GitPullRequestClosed,
  smoke: Zap,
  other: Info,
};

/** Uma ação de entrega: ícone, frase e, num PR aberto, o link do PR no GitHub. */
function DeliveryItem({ line }: { line: string }) {
  const item = deliveryLine(line);
  const Icon = ICON[item.kind];
  return (
    <li className="delivery-item">
      <Icon size={14} aria-hidden className="delivery-icon" />
      {item.kind === "other" ? (
        <Linkify text={item.text} />
      ) : item.href ? (
        <a href={item.href} rel="noreferrer" target="_blank">
          {item.text}
        </a>
      ) : (
        <span>{item.text}</span>
      )}
    </li>
  );
}

/**
 * O que o Hermes fez depois deste commit (`delivery`) e os smokes que rodou (`smoke`),
 * gravados pelo engine v0.12+. Relatórios antigos não têm os campos: nada aparece.
 */
export function DeliveryActions({ report }: { report: HermesReport }) {
  const actions = report.delivery ?? [];
  const smoke = report.smoke ?? [];
  if (actions.length === 0 && smoke.length === 0) return null;
  return (
    <div className="stack">
      {actions.length > 0 && (
        <Panel
          title="Ações de entrega"
          icon={<Send size={16} aria-hidden />}
          hint="O que o Hermes fez depois deste commit: PRs abertos ou fechados, candidata, rollback."
        >
          <ul className="item-list">
            {actions.map((line, index) => (
              <DeliveryItem key={`${index}-${line}`} line={line} />
            ))}
          </ul>
        </Panel>
      )}
      {smoke.length > 0 && (
        <Panel title="Smoke" icon={<Zap size={16} aria-hidden />} flush>
          <Table
            caption="Smoke depois da promoção"
            head={["Target", "Ambiente", "Resultado", "Detalhe"]}
          >
            {smoke.map((s) => (
              <tr key={`${s.target}-${s.environment}`}>
                <th scope="row">{s.target}</th>
                <td>{s.environment}</td>
                <td>
                  <StatusPill tone={s.ok ? "ok" : "bad"}>{s.ok ? "passou" : "falhou"}</StatusPill>
                </td>
                <td className="subtle">{s.detail}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </div>
  );
}
