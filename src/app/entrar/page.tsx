/* eslint-disable @next/next/no-img-element -- logos vêm do pacote de marca, em tempo de build */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { GitHubMark } from "@/features/account/GitHubMark";
import { safeBack } from "@/lib/auth/session";
import { getBrand } from "@/lib/brand/manifest";
import { authConfig, currentSession } from "@/lib/data/auth";

export const metadata: Metadata = { title: "Entrar" };

type Query = Promise<{ voltar?: string; login?: string }>;

/** Tela de login: entra com GitHub e volta para a página pedida. */
export default async function LoginPage({ searchParams }: { searchParams: Query }) {
  const { voltar, login } = await searchParams;
  const back = safeBack(voltar);
  if (!authConfig().oauth || (await currentSession())) redirect(back === "/entrar" ? "/" : back);
  const brand = getBrand();
  return (
    <div className="login-card">
      {brand.logos.onLight ? (
        <img
          className="login-logo"
          src={brand.logos.onLight}
          alt={brand.name}
          width={180}
          height={36}
        />
      ) : (
        <span className="brand-text">{brand.name}</span>
      )}
      <h1>Entrar no portal</h1>
      <p className="subtle">
        Veja seus monorepos, o que está em cada ambiente e peça promoções. O acesso usa a sua conta
        do GitHub: você só consegue promover onde tem permissão de escrita.
      </p>
      {login === "erro" && (
        <p className="login-error" role="alert">
          <CircleAlert size={16} aria-hidden /> Não deu para entrar. Tente de novo; se continuar,
          confira se autorizou o app no GitHub.
        </p>
      )}
      {/* <a> e não <Link>: a rota de login redireciona para o GitHub. */}
      <a
        className="btn btn-primary login-button"
        href={`/auth/login?voltar=${encodeURIComponent(back)}`}
      >
        <GitHubMark /> Entrar com GitHub
      </a>
      <p className="login-foot subtle">
        {brand.name} · {brand.tagline}
      </p>
    </div>
  );
}
