import "server-only";
import { headers } from "next/headers";
import { PATH_HEADER, isBarePage } from "@/lib/auth/paths";
import { viewerSource } from "@/lib/data";

/**
 * Moldura da página. As telas de login e de "sem acesso" aparecem sem ela; nas demais,
 * `viewerSource()` já manda embora quem não entrou ou não pode entrar.
 */
export async function loginGate(): Promise<"bare" | "shell"> {
  if (isBarePage((await headers()).get(PATH_HEADER) ?? "/")) return "bare";
  await viewerSource();
  return "shell";
}
