import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { LruMap } from "@/lib/lru";
import { processState } from "@/lib/process-state";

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

const filled = (text: unknown) => typeof text === "string" && text !== "";

/** Sessão válida, dentro do prazo e não encerrada, ou `null`. */
export function readSession(sealed: string | undefined, key: Buffer, now = nowS()): Session | null {
  const session = unseal<Session>(sealed, key);
  if (!session || !filled(session.login) || !filled(session.token)) return null;
  if (typeof session.exp !== "number" || session.exp <= now) return null;
  return isEnded(session) ? null : session;
}

/**
 * Lê a sessão com o segredo atual e, durante a rotação, com o anterior. Só o atual grava; tire o
 * anterior depois de 8 h (o prazo da sessão).
 */
export function openSession(
  sealed: string | undefined,
  secrets: { sessionSecret: string; previousSecret: string | null },
  now = nowS(),
): Session | null {
  for (const secret of [secrets.sessionSecret, secrets.previousSecret]) {
    const session = secret ? readSession(sealed, sessionKey(secret, "session"), now) : null;
    if (session) return session;
  }
  return null;
}

/** Identifica a sessão sem guardar o token (chave de cache e de encerramento). */
export function sessionId(session: Pick<Session, "token">): string {
  return createHash("sha256").update(session.token).digest("hex");
}

/** Sessões encerradas neste processo (saída ou token recusado), para o cookie copiado não valer. */
const ended = () => processState("sessions.ended", () => new LruMap<number>(20_000));

export function endSession(session: Session): void {
  ended().set(sessionId(session), session.exp);
}

function isEnded(session: Session): boolean {
  return ended().get(sessionId(session)) !== undefined;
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
