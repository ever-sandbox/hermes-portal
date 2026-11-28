import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Os relatórios de exemplo são lidos do disco em tempo de execução no servidor.
  outputFileTracingIncludes: { "/**": ["./fixtures/**/*", "./contracts/**/*"] },
};

export default nextConfig;
