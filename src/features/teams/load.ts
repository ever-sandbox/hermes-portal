import { cache } from "react";
import { getReportSource } from "@/lib/data";
import type { TeamDirectory } from "@/lib/data/types";

/** Times uma vez por requisição; uma falha vira aviso, nunca erro de página. */
export const loadTeams = cache(async (): Promise<TeamDirectory> => {
  try {
    return await getReportSource().listTeams();
  } catch (error) {
    return {
      teams: [],
      origin: "none",
      notice: `times indisponíveis: ${(error as Error).message}`,
    };
  }
});
