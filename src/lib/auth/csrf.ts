/**
 * Proteção CSRF dos formulários (Server Actions): cookie httpOnly com um valor aleatório,
 * repetido num campo escondido do formulário (double submit). Sem dependências do Node para
 * rodar também no middleware.
 */

export const CSRF_COOKIE = "hermes_csrf";
export const CSRF_FIELD = "csrf";

/** 32 bytes aleatórios em hexadecimal. */
export function newCsrfToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparação em tempo constante (o tamanho não é segredo). */
export function sameToken(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length || a.length < 32) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
