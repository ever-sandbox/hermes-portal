import { ArrowRight, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusPill, Tag } from "@/components/ui/StatusPill";
import { Term } from "@/components/ui/Term";
import { formatDateTime } from "@/lib/format";
import type { PolicyLevel, PolicyMode, PolicyStatus } from "@/lib/data/policies";
import {
  POLICY_LEVEL_HINT,
  POLICY_MODE_HINT,
  POLICY_MODE_LABEL,
  POLICY_STATUS_LABEL,
  POLICY_STATUS_TONE,
} from "./labels";
import { originLine, reportFreshness } from "./freshness";
import type { OrgState } from "./load";

export function PolicyStatusPill({ status }: { status: PolicyStatus }) {
  return <StatusPill tone={POLICY_STATUS_TONE[status]}>{POLICY_STATUS_LABEL[status]}</StatusPill>;
}

export function LevelPill({ level }: { level: PolicyLevel | null }) {
  if (!level) return <span className="subtle">—</span>;
  return (
    <Term label={POLICY_LEVEL_HINT[level]}>
      <span className={`policy-level policy-level-${level.toLowerCase()}`}>{level}</span>
    </Term>
  );
}

const mode = (value: PolicyMode | null) => (value ? POLICY_MODE_LABEL[value] : "—");

export function ModeText({
  current,
  target,
}: {
  current: PolicyMode | null;
  target: PolicyMode | null;
}) {
  return (
    <Term label={POLICY_MODE_HINT}>
      <span className="policy-mode">
        {mode(current)}
        {target && target !== current && (
          <>
            <ArrowRight size={12} aria-label="até" />
            {mode(target)}
          </>
        )}
      </span>
    </Term>
  );
}

function PolicyTag({ code, version }: { code: string | null; version: string | null }) {
  if (!code) return null;
  return (
    <Tag title="código e versão da política">
      <ShieldCheck size={12} aria-hidden /> {code}
      {version ? ` v${version}` : ""}
    </Tag>
  );
}

function auditLine(org: OrgState): string {
  if (!org.compliance) {
    return `Sem auditoria de ${org.org}: rode hermes politicas auditar para ver a conformidade.`;
  }
  const until = org.compliance.validUntil;
  const valid = until ? `, válida até ${formatDateTime(until)}` : "";
  return `Auditoria de ${org.org} gerada em ${formatDateTime(org.compliance.generatedAt)}${valid}.`;
}

/** Cabeçalho de uma org: código e versão da política, de onde veio e quando a auditoria rodou. */
export function PoliciesHeader({
  org,
  source,
  title,
}: {
  org: OrgState;
  source: string | null;
  title?: string;
}) {
  const policy = org.catalog?.policy ?? null;
  const { warnings } = reportFreshness(org.compliance, new Date());
  const origin = originLine(org.compliance);
  const catalog = org.ownCatalog ? "catálogo próprio da org" : "catálogo padrão";
  return (
    <PageHeader
      title={title ?? `Políticas de ${org.org}`}
      status={policy && <PolicyTag code={policy.code} version={policy.version} />}
    >
      <p>
        {auditLine(org)}{" "}
        <span className="subtle">
          {policy?.title ? `${policy.title}, ` : ""}
          {catalog}.{source && ` Fonte: ${source}.`} {origin}
        </span>
      </p>
      {warnings.map((warning) => (
        <PoliciesNotice key={warning} error={warning} />
      ))}
    </PageHeader>
  );
}

/** Sem catálogo: explica como configurar (ou mostra o erro de leitura). */
export function PoliciesEmpty({ error }: { error: string | null }) {
  if (error) {
    return (
      <EmptyState title="Não deu para ler as políticas" icon={TriangleAlert}>
        {error}
      </EmptyState>
    );
  }
  return (
    <EmptyState title="Nenhum catálogo de políticas configurado" icon={ShieldCheck}>
      Defina HERMES_PORTAL_POLICIES_DIR com a pasta local que tem o catalogo.yml (padrão) e rode{" "}
      <code>hermes politicas auditar</code> para gerar o &lt;org&gt;/conformidade.json de cada
      organização.
    </EmptyState>
  );
}

/** Erro que não impede mostrar o catálogo (ex.: relatório ilegível). */
export function PoliciesNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div className="notice notice-warn" role="status">
      <Info size={16} aria-hidden />
      <p>{error}</p>
    </div>
  );
}
