import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { viewerSource } from "@/lib/data";
import type { TeamDirectory } from "@/lib/data/types";

/** Times uma vez por requisição; uma falha vira aviso, nunca erro de página. */
export const loadTeams = cache(async (): Promise<TeamDirectory> => {
  try {
    return await (await viewerSource()).listTeams();
  } catch (error) {
    unstable_rethrow(error);
    return {
      teams: [],
      origin: "none",
      notice: `times indisponíveis: ${(error as Error).message}`,
    };
  }
});
