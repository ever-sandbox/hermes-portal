import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeBack } from "@/lib/auth/session";
import { beginLogin } from "@/lib/data/auth";
import { loginLimited } from "../limit";

/** Começa o login com GitHub (OAuth web flow); sem OAuth configurado, só volta. */
export async function GET(request: NextRequest) {
  const limited = loginLimited(request);
  if (limited) return limited;
  const query = request.nextUrl.searchParams;
  const back = safeBack(query.get("voltar"));
  const url = await beginLogin(back, query.get("conta") === "outra");
  redirect(url ?? back);
}
