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
import type { PoliciesState } from "./load";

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

function auditLine(compliance: PoliciesState["compliance"]): string {
  if (!compliance) return "Sem auditoria: rode hermes politicas auditar para ver a conformidade.";
  const org = compliance.org ?? "organização";
  return `Auditoria de ${org} gerada em ${formatDateTime(compliance.generatedAt)}.`;
}

/** Cabeçalho comum: código e versão da política, de onde veio e quando a auditoria rodou. */
export function PoliciesHeader({ state, title }: { state: PoliciesState; title?: string }) {
  const policy = state.catalog?.policy ?? null;
  return (
    <PageHeader
      title={title ?? policy?.title ?? "Políticas da organização"}
      status={policy && <PolicyTag code={policy.code} version={policy.version} />}
    >
      <p>
        {auditLine(state.compliance)}{" "}
        {state.source && <span className="subtle">Fonte: {state.source}.</span>}
      </p>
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
      Defina HERMES_PORTAL_POLICIES_DIR com a pasta local que tem o catalogo.yml e rode{" "}
      <code>hermes politicas auditar</code> para gerar o conformidade.json nela.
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
