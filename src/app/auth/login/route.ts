import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { beginLogin } from "@/lib/data/auth";
import { safeBack } from "@/lib/auth/session";

/** Começa o login com GitHub (OAuth web flow); sem OAuth configurado, só volta. */
export async function GET(request: NextRequest) {
  const back = safeBack(request.nextUrl.searchParams.get("voltar"));
  const url = await beginLogin(back);
  redirect(url ?? back);
}
