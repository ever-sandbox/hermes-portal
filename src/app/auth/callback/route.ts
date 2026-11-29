import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { completeLogin } from "@/lib/data/auth";

/** Volta do GitHub: confere o `state` (CSRF), grava a sessão cifrada e volta à página. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const { back, error } = await completeLogin(query.get("code"), query.get("state"));
  if (!error) redirect(back);
  const url = new URL(back, "http://portal.invalid");
  url.searchParams.set("login", "erro");
  redirect(`${url.pathname}${url.search}`);
}
