import { randomBytes } from "node:crypto";

/** Cabeçalhos de segurança de toda resposta (`next.config.ts`) e a CSP por pedido (middleware). */

export const NONCE_HEADER = "x-nonce";
export const CSP_HEADER = "Content-Security-Policy";

export const newNonce = () => randomBytes(16).toString("base64");

/**
 * CSP com nonce: só rodam scripts que o servidor assinou neste pedido. Estilo em linha só como
 * atributo (`style=`); o modo de desenvolvimento do Next precisa de mais folga.
 */
export function contentSecurityPolicy(nonce: string, development: boolean): string {
  const script = `'self' 'nonce-${nonce}' 'strict-dynamic'`;
  return [
    "default-src 'self'",
    `script-src ${script}${development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: https://avatars.githubusercontent.com",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
