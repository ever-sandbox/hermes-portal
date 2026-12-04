import type { NextConfig } from "next";

/** Valem para toda resposta; a CSP, com nonce por pedido, sai do middleware. */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // Endereços do portal têm nomes de repositórios: não saem para outros sites.
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  // Navegadores ignoram por http, então não atrapalha o uso em localhost.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Só o Dockerfile pede o pacote independente; `next start` segue igual.
  output: process.env.HERMES_PORTAL_STANDALONE === "true" ? "standalone" : undefined,
  // Sem o otimizador de imagens: o portal não usa e é uma rota pública a menos.
  images: { unoptimized: true },
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  // Os relatórios de exemplo são lidos do disco em tempo de execução no servidor.
  outputFileTracingIncludes: { "/**": ["./fixtures/**/*", "./contracts/**/*"] },
};

export default nextConfig;
