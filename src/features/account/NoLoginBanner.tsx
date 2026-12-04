import { TriangleAlert } from "lucide-react";
import { viewerSource } from "@/lib/data";
import { authConfig } from "@/lib/data/auth";

/** Faixa do escape de desenvolvimento: fonte `github` aberta sem login. */
export async function NoLoginBanner() {
  if (authConfig().oauth || (await viewerSource()).kind !== "github") return null;
  return (
    <div className="dev-banner" role="alert">
      <TriangleAlert size={16} aria-hidden />
      <p>
        <strong>Portal sem login (HERMES_PORTAL_DEV_NO_AUTH).</strong> Só para desenvolvimento:
        qualquer um que abra esta página vê tudo o que o token do servidor lê.
      </p>
    </div>
  );
}
