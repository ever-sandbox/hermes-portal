import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ThemeScript } from "@/components/shell/ThemeScript";
import { AccountMenu } from "@/features/account/AccountMenu";
import { canSeePolicies } from "@/features/policies/flag";
import { loginGate } from "@/features/account/gate";
import { NoLoginBanner } from "@/features/account/NoLoginBanner";
import { DevModeBanner } from "@/features/security/DevMode";
import { NONCE_HEADER } from "@/lib/auth/headers";
import { getBrand } from "@/lib/brand/manifest";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/topbar.css";
import "@/styles/shell.css";
import "@/styles/ui.css";
import "@/styles/feedback.css";
import "@/styles/pages.css";
import "@/styles/flow.css";
import "@/styles/overview.css";
import "@/styles/monorepos.css";
import "@/styles/tree.css";
import "@/styles/delivery.css";
import "@/styles/promotion.css";
import "@/styles/account.css";
import "@/styles/policies.css";
import "@/styles/forms.css";
import "@/styles/new-repo.css";
import "@/styles/review.css";
import "@/styles/requests.css";
import "@/styles/responsive.css";

const brand = getBrand();

// Estático por processo: o pacote de marca é escolhido no build (npm run brand).
export const metadata: Metadata = {
  title: { default: `${brand.name} · portal`, template: `%s · ${brand.name}` },
  description:
    "Portal do Hermes: resultado do Hermes CI, o que roda em cada etapa, versão em cada ambiente e pedido de promoção.",
  icons: brand.favicon ? { icon: brand.favicon } : undefined,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1118" },
  ],
};

// As páginas leem a fonte de dados a cada requisição (fixtures ou GitHub).
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const frame = await loginGate();
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  const admin = frame === "shell" && (await canSeePolicies());
  return (
    <html lang="pt-BR" data-theme="light" suppressHydrationWarning>
      <head>
        <ThemeScript nonce={nonce} />
        {/* Tokens e fontes do pacote de marca (public/brand, gerado por `npm run brand`). */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/brand/brand.css" />
      </head>
      <body>
        {frame === "bare" ? (
          <main id="conteudo" className="login-screen">
            {children}
          </main>
        ) : (
          <AppShell
            brand={brand}
            banner={
              <>
                <NoLoginBanner />
                <DevModeBanner />
              </>
            }
            account={<AccountMenu />}
            isAdmin={admin}
          >
            {children}
          </AppShell>
        )}
      </body>
    </html>
  );
}
