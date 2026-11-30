import type { Metadata } from "next";
import { SECTION_LABEL, type MonorepoSection } from "@/lib/routes";

/** Título da aba do navegador numa seção do monorepo: "<Seção> · <repo>". */
export function sectionMetadata(repo: string, section: MonorepoSection): Metadata {
  const name = decodeURIComponent(repo);
  return { title: section === "visao" ? name : `${SECTION_LABEL[section]} · ${name}` };
}
