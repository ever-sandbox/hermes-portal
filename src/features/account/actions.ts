"use server";

import { redirect } from "next/navigation";
import { LOGIN_PAGE } from "@/lib/auth/paths";
import { checkCsrf, signOut } from "@/lib/data/auth";

/** Sai do portal (encerra a sessão e revoga o token no GitHub) e volta para a tela de login. */
export async function signOutAction(form: FormData): Promise<void> {
  if (await checkCsrf(form)) await signOut();
  redirect(LOGIN_PAGE);
}
