import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { getBrand } from "@/lib/brand/manifest";

export const metadata: Metadata = { title: "Sem acesso" };

/** Conta do GitHub fora da org/times configurados. Pública e sem dados. */
export default function NoAccessPage() {
  const brand = getBrand();
  return (
    <div className="login-card">
      <span className="empty-icon" aria-hidden>
        <Lock size={24} />
      </span>
      <h1>Sua conta não tem acesso</h1>
      <p className="subtle">
        O login com GitHub funcionou, mas esta conta não está na organização (ou nos times) que usam
        este portal. Confira se aceitou o convite da organização ou peça acesso ao time da
        plataforma. Se acabou de receber o acesso, espere um minuto e entre de novo.
      </p>
      {/* <a> e não <Link>: a rota de login redireciona para o GitHub. */}
      <a className="btn btn-primary login-button" href="/auth/login?conta=outra">
        Entrar com outra conta
      </a>
      <p className="login-foot subtle">
        {brand.name} · {brand.tagline}
      </p>
    </div>
  );
}
