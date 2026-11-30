/* eslint-disable @next/next/no-img-element -- foto do GitHub, servida pelo próprio GitHub */
import { LogOut, UserRound } from "lucide-react";
import { CSRF_FIELD } from "@/lib/auth/csrf";
import { authConfig, csrfToken, currentSession } from "@/lib/data/auth";
import { signOutAction } from "./actions";

/** Quem está no portal (foto e login do GitHub), na barra superior, com o botão Sair. */
export async function AccountMenu() {
  if (!authConfig().oauth) return null;
  const [session, csrf] = await Promise.all([currentSession(), csrfToken()]);
  if (!session) return null;
  return (
    <form action={signOutAction} className="account">
      <a
        className="account-who"
        href={`https://github.com/${session.login}`}
        target="_blank"
        rel="noreferrer"
        title={`Conectado como ${session.login} (abre o GitHub)`}
      >
        {session.avatar ? (
          <img className="avatar" src={`${session.avatar}&s=64`} alt="" width={28} height={28} />
        ) : (
          <UserRound size={20} aria-hidden />
        )}
        <span className="account-login">{session.login}</span>
      </a>
      <input type="hidden" name={CSRF_FIELD} value={csrf} />
      <button type="submit" className="icon-button" title="Sair" aria-label="Sair do portal">
        <LogOut size={16} aria-hidden />
      </button>
    </form>
  );
}
