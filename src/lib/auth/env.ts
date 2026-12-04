/** Leitura pura do ambiente, sem dependências: usada pelo middleware, pelas rotas e na subida. */

export type Env = Record<string, string | undefined>;

export const value = (raw: string | undefined) => raw?.trim() || null;
export const flag = (raw: string | undefined) => raw?.trim() === "true";

/** O build do Next fixa `process.env.NODE_ENV`: num app compilado isto é sempre verdade. */
export function isProduction(env: Env): boolean {
  return process.env.NODE_ENV === "production" || env.NODE_ENV === "production";
}

const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/**
 * Cookies são `Secure` em produção. A única saída é explícita e só vale para o próprio
 * computador: `HERMES_PORTAL_ALLOW_HTTP_LOCALHOST=true` com o portal aberto em localhost.
 */
export function secureCookies(env: Env, host: string | null, proto: string | null): boolean {
  if (proto === "https") return true;
  if (!isProduction(env)) return false;
  return !(flag(env.HERMES_PORTAL_ALLOW_HTTP_LOCALHOST) && LOCAL_HOST.test(host ?? ""));
}

/** Quantos proxies de confiança há na frente do portal (0 = não acreditar no X-Forwarded-For). */
export function trustedProxies(env: Env): number {
  const raw = value(env.HERMES_PORTAL_TRUSTED_PROXIES) ?? "0";
  return /^\d$/.test(raw) ? Number(raw) : Number.NaN;
}

/** Endereço do cliente visto pelo proxy de confiança, ou `null` se não dá para saber. */
export function clientAddress(forwarded: string | null, proxies: number): string | null {
  if (!forwarded || !(proxies > 0)) return null;
  const hops = forwarded.split(",").map((hop) => hop.trim());
  return hops[hops.length - proxies] || null;
}
