import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Sessão do login com GitHub num cookie httpOnly cifrado com AES-256-GCM. A chave deriva de
 * `HERMES_PORTAL_SESSION_SECRET` (HKDF-SHA256). O token do usuário nunca sai do servidor.
 */

export const SESSION_COOKIE = "hermes_session";
export const STATE_COOKIE = "hermes_oauth_state";
/** Sessão dura no máximo 8 h (o mesmo prazo do token de usuário de um GitHub App). */
export const SESSION_TTL_S = 8 * 60 * 60;
/** O `state` do OAuth vale 10 min. */
export const STATE_TTL_S = 10 * 60;
export const MIN_SECRET_LENGTH = 32;

const IV_BYTES = 12;
const TAG_BYTES = 16;

export interface Session {
  login: string;
  token: string;
  /** Foto do GitHub (`avatar_url`); sessões antigas não têm. */
  avatar?: string;
  /** Expiração em segundos (epoch). */
  exp: number;
}

export interface OAuthState {
  state: string;
  /** Página para voltar depois do login (caminho relativo validado). */
  back: string;
  exp: number;
}

/** Chave de 32 bytes para um propósito (sessão ou state), derivada do segredo. */
export function sessionKey(secret: string, purpose: "session" | "state"): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "hermes-portal", `hermes-${purpose}-v1`, 32));
}

/** `state` aleatório do OAuth (32 bytes em hexadecimal). */
export function newState(): string {
  return randomBytes(32).toString("hex");
}

/** `base64url(iv | tag | cifra)`. */
export function seal(value: unknown, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Decifra e confere a autenticidade; `null` se adulterado, de outra chave ou ilegível. */
export function unseal<T>(sealed: string | undefined, key: Buffer): T | null {
  if (!sealed) return null;
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length <= IV_BYTES + TAG_BYTES) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, IV_BYTES));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const text = Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

const nowS = () => Math.floor(Date.now() / 1000);

/** Sessão válida e dentro do prazo, ou `null`. */
export function readSession(sealed: string | undefined, key: Buffer, now = nowS()): Session | null {
  const session = unseal<Session>(sealed, key);
  const valid =
    session &&
    typeof session.login === "string" &&
    typeof session.token === "string" &&
    typeof session.exp === "number" &&
    session.exp > now;
  return valid ? session : null;
}

/** `state` válido e dentro do prazo, ou `null`. */
export function readState(
  sealed: string | undefined,
  key: Buffer,
  now = nowS(),
): OAuthState | null {
  const state = unseal<OAuthState>(sealed, key);
  const valid =
    state &&
    typeof state.state === "string" &&
    typeof state.back === "string" &&
    typeof state.exp === "number" &&
    state.exp > now;
  return valid ? state : null;
}

/** Só caminhos do próprio portal (evita redirecionamento aberto). */
export function safeBack(path: string | null | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  return /^[\w\-./?=&%#~+]*$/.test(path) ? path : "/";
}
