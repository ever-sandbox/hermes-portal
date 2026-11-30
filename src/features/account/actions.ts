"use server";

import { redirect } from "next/navigation";
import { LOGIN_PAGE } from "@/lib/auth/paths";
import { checkCsrf, endSession } from "@/lib/data/auth";

/** Sai do portal (apaga a sessão) e volta para a tela de login. */
export async function signOutAction(form: FormData): Promise<void> {
  if (await checkCsrf(form)) await endSession();
  redirect(LOGIN_PAGE);
}
