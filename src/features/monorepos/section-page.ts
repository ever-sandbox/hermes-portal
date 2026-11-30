import type { Metadata } from "next";
import { listPullRequests } from "@/features/pull-requests/explain";
import { SECTION_LABEL, type MonorepoSection } from "@/lib/routes";
import type { MonorepoData } from "./load";

/** Título da aba do navegador numa seção do monorepo: "<Seção> · <repo>". */
export function sectionMetadata(repo: string, section: MonorepoSection): Metadata {
  const name = decodeURIComponent(repo);
  return { title: section === "visao" ? name : `${SECTION_LABEL[section]} · ${name}` };
}

/**
 * Quantos itens cada seção tem (vai no rótulo da aba). Releases vêm de outra fonte: se a leitura
 * falhar, a aba fica sem contagem (a seção mostra o erro).
 */
export function sectionCounts(
  data: MonorepoData,
  releases: readonly unknown[] | null,
): Partial<Record<MonorepoSection, number>> {
  return {
    targets: data.targets.length,
    ambientes: data.summary.environments.length,
    candidatas: data.delivery.candidates.length,
    prs: listPullRequests(data.runs).length,
    execucoes: data.runs.length,
    ...(releases ? { releases: releases.length } : {}),
  };
}
