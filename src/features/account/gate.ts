import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PATH_HEADER, isLoginPage, loginPage } from "@/lib/auth/paths";
import { safeBack } from "@/lib/auth/session";
import { authConfig, currentSession } from "@/lib/data/auth";

/**
 * Com login com GitHub configurado, o portal só abre para quem entrou: as demais páginas
 * mandam para a tela de login e voltam depois. A tela de login aparece sem a moldura.
 */
export async function loginGate(): Promise<"bare" | "shell"> {
  const path = (await headers()).get(PATH_HEADER) ?? "/";
  if (isLoginPage(path)) return "bare";
  if (!authConfig().oauth) return "shell";
  if (!(await currentSession())) redirect(loginPage(safeBack(path)));
  return "shell";
}
