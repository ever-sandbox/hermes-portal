import { LogIn, LogOut, UserRound } from "lucide-react";
import { Tag } from "@/components/ui/StatusPill";
import type { PromoteCapability } from "@/lib/data/promotion";
import { CSRF_FIELD } from "@/lib/auth/csrf";
import { logoutAction } from "./actions";

/** Quem vai pedir a promoção: login com GitHub, token de serviço ou nada (link do GitHub). */
export function AuthBar({ capability, here }: { capability: PromoteCapability; here: string }) {
  if (capability.mode === "service-token") return <Tag>token de serviço</Tag>;
  if (capability.mode !== "oauth") return null;
  if (!capability.login) {
    // <a> e não <Link>: a rota de login redireciona para o GitHub e não pode ser pré-carregada.
    return (
      <a className="btn btn-secondary" href={`/auth/login?voltar=${encodeURIComponent(here)}`}>
        <LogIn size={16} aria-hidden /> Entrar com GitHub
      </a>
    );
  }
  return (
    <form action={logoutAction} className="row-inline">
      <span className="row-inline subtle">
        <UserRound size={14} aria-hidden /> {capability.login}
      </span>
      <input type="hidden" name={CSRF_FIELD} value={capability.csrf} />
      <input type="hidden" name="voltar" value={here} />
      <button type="submit" className="btn btn-ghost">
        <LogOut size={16} aria-hidden /> Sair
      </button>
    </form>
  );
}
