import { loadSecurityContext } from "@/features/security/load";
import type { RunRecord } from "@/lib/data/types";
import { ReportTabContent, type ReportTab } from "./ReportTabs";

/**
 * Abas Árvore, Gates, Achados e Imagens com o contexto de segurança carregado aqui dentro: a
 * página mostra cabeçalho e abas na hora e só esta parte espera (dentro de um Suspense).
 */
export async function LoadedTabContent({
  run,
  base,
  active,
}: {
  run: RunRecord;
  base: string;
  active: Exclude<ReportTab, "resumo">;
}) {
  const security = await loadSecurityContext(run);
  return <ReportTabContent report={run.report} base={base} active={active} security={security} />;
}
