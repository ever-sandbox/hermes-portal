import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { NO_ACCESS_PAGE, loginPage } from "@/lib/auth/paths";
import { mayEnter } from "@/lib/data";
import { completeLogin } from "@/lib/data/auth";
import { loginLimited } from "../limit";

/** Volta do GitHub: confere o `state` (CSRF) e o acesso, grava a sessão cifrada e volta à página. */
export async function GET(request: NextRequest) {
  const limited = loginLimited(request);
  if (limited) return limited;
  const query = request.nextUrl.searchParams;
  const { back, error } = await completeLogin(query.get("code"), query.get("state"), mayEnter);
  if (error === "no-access") redirect(NO_ACCESS_PAGE);
  redirect(error ? loginPage(back, true) : back);
}
