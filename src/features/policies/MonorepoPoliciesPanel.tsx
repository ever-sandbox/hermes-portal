import { ShieldCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import type { Monorepo } from "@/lib/data/types";
import { policyRepoHref } from "@/lib/routes";
import { HitList } from "./HitList";
import { monorepoPolicies } from "./pages";

/** Regras mostradas no painel; o resto fica na página do repositório em Políticas. */
const SHOWN = 5;

/**
 * Painel "Políticas" da visão geral do monorepo: só com a flag ligada e para admins (os demais
 * não veem nada e os dados nem são lidos).
 */
export async function MonorepoPoliciesPanel({ monorepo }: { monorepo: Monorepo }) {
  const data = await monorepoPolicies(monorepo.repo);
  if (!data) return null;
  const href = policyRepoHref(data.org, data.repo);
  const hits = data.violations?.hits ?? [];
  const hint = data.audited
    ? `${hits.length} ${hits.length === 1 ? "regra violada" : "regras violadas"} na auditoria de ${data.org}`
    : `${data.org} sem auditoria`;
  return (
    <Panel
      id="politicas"
      title="Políticas"
      icon={<ShieldCheck size={16} aria-hidden />}
      hint={hint}
      actions={
        <ButtonLink href={href} variant="ghost">
          Ver detalhes
        </ButtonLink>
      }
    >
      {hits.length === 0 ? (
        <EmptyState compact>
          {data.audited
            ? "A última auditoria não achou nada fora das regras neste repositório."
            : "Sem auditoria de políticas para esta organização."}
        </EmptyState>
      ) : (
        <div className="stack-sm">
          <HitList org={data.org} hits={hits.slice(0, SHOWN)} />
          {hits.length > SHOWN && (
            <span className="subtle">e mais {hits.length - SHOWN} em Ver detalhes.</span>
          )}
        </div>
      )}
    </Panel>
  );
}
