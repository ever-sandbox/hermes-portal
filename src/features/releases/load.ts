import { cache } from "react";
import { getReportSource } from "@/lib/data";
import type { Release } from "@/lib/data/types";

/** Releases do monorepo uma vez por requisição: a aba (contagem) e a seção usam a mesma leitura. */
export const loadReleases = cache((monorepo: string): Promise<Release[]> =>
  getReportSource().listReleases(monorepo),
);
