import { Building2 } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { StatusPill } from "@/components/ui/StatusPill";
import { Table } from "@/components/ui/Table";
import { POLICY_STATUSES } from "@/lib/data/policies";
import { formatDateTime } from "@/lib/format";
import { policyOrgHref } from "@/lib/routes";
import { summarizeOrg } from "./findings";
import { reportFreshness } from "./freshness";
import { POLICY_STATUS_LABEL } from "./labels";
import type { OrgState, PoliciesState } from "./load";
import { PoliciesEmpty, PoliciesNotice } from "./PolicyBits";

const HEAD = [
  "Organização",
  "Auditoria",
  ...POLICY_STATUSES.map((status) => POLICY_STATUS_LABEL[status]),
  "Achados",
  "Repos com violação",
];

function OrgRow({ org }: { org: OrgState }) {
  const summary = summarizeOrg(org.rows);
  const { labels } = reportFreshness(org.compliance, new Date());
  return (
    <tr>
      <th scope="row">
        <div className="stack-xs">
          <Link href={policyOrgHref(org.org)} className="mono">
            {org.org}
          </Link>
          {org.error && <span className="subtle">{org.error}</span>}
        </div>
      </th>
      <td>
        <div className="stack-xs">
          {org.compliance ? formatDateTime(org.compliance.generatedAt) : "sem auditoria"}
          {labels.length > 0 && <StatusPill tone="warn">{labels.join(", ")}</StatusPill>}
        </div>
      </td>
      {POLICY_STATUSES.map((status) => (
        <td key={status} className="num">
          {summary.counts[status]}
        </td>
      ))}
      <td className="num">{summary.findings}</td>
      <td className="num">{summary.repos}</td>
    </tr>
  );
}

/** `/politicas`: as organizações auditadas, cada uma com o resumo da última auditoria. */
export function PoliciesHomeView({ state }: { state: PoliciesState }) {
  const header = (
    <PageHeader title="Políticas por organização">
      <p>
        As regras valem por organização: cada uma tem a sua auditoria e, se precisar, o seu
        catálogo. {state.source && <span className="subtle">Fonte: {state.source}.</span>}
      </p>
    </PageHeader>
  );
  if (!state.catalog && state.orgs.length === 0) {
    return (
      <div className="stack">
        {header}
        <PoliciesEmpty error={state.error} />
      </div>
    );
  }
  return (
    <div className="stack">
      {header}
      <PoliciesNotice error={state.error} />
      {state.orgs.length === 0 ? (
        <EmptyState title="Nenhuma organização auditada" icon={Building2}>
          Rode <code>hermes politicas auditar</code> e salve o resultado em
          &lt;pasta&gt;/&lt;org&gt;/conformidade.json.
        </EmptyState>
      ) : (
        <Panel
          title="Organizações"
          icon={<Building2 size={16} aria-hidden />}
          hint="Regras por status, achados e repositórios com violação na última auditoria."
          flush
        >
          <Table caption="Organizações auditadas" head={HEAD}>
            {state.orgs.map((org) => (
              <OrgRow key={org.org} org={org} />
            ))}
          </Table>
        </Panel>
      )}
    </div>
  );
}
