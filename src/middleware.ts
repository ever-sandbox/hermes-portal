import { NextResponse, type NextRequest } from "next/server";
import { readAuthConfig, type AuthConfig } from "@/lib/auth/config";
import { CSRF_COOKIE, newCsrfToken } from "@/lib/auth/csrf";
import { secureCookies } from "@/lib/auth/env";
import { CSP_HEADER, NONCE_HEADER, contentSecurityPolicy, newNonce } from "@/lib/auth/headers";
import { PATH_HEADER, loginPage } from "@/lib/auth/paths";
import { gateRequest } from "@/lib/auth/request-gate";
import { SESSION_COOKIE, safeBack } from "@/lib/auth/session";

let auth: AuthConfig | null = null;

const HOST = /^[A-Za-z0-9.-]+(?::\d+)?$/;

/**
 * Endereço que o navegador usou. Com o servidor preso em 127.0.0.1 atrás de um proxy, o Next
 * troca o host do pedido por `localhost`; nesse caso vale o cabeçalho Host.
 */
function origin(request: NextRequest): string {
  const host = request.headers.get("host") ?? "";
  if (request.nextUrl.hostname !== "localhost" || !HOST.test(host)) return request.nextUrl.origin;
  const secure = request.headers.get("x-forwarded-proto") === "https";
  return `${secure ? "https" : "http"}://${host}`;
}

/** Resposta sem sessão: nunca carrega corpo, nem passa pela renderização. */
function refuse(request: NextRequest): NextResponse | null {
  auth ??= readAuthConfig(process.env);
  const path = request.nextUrl.pathname;
  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  const noStore = { headers: { "Cache-Control": "no-store" } };
  switch (gateRequest({ method: request.method, path, cookie }, auth)) {
    case "pass":
      return null;
    case "unauthorized":
      return new NextResponse(null, { status: 401, ...noStore });
    case "login": {
      const page = loginPage(safeBack(path + request.nextUrl.search));
      return NextResponse.redirect(new URL(page, origin(request)), { status: 307, ...noStore });
    }
    default:
      return new NextResponse(null, { status: 503, ...noStore });
  }
}

/**
 * Confere a sessão (cifra, prazo e encerramento, não só a presença do cookie) antes de tudo.
 * Depois garante o cookie anti-CSRF (double submit) e a CSP com nonce, e repassa o caminho pedido
 * (cabeçalho interno) para o layout.
 */
export function middleware(request: NextRequest) {
  const nonce = newNonce();
  const csp = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
  const refused = refuse(request);
  if (refused) {
    refused.headers.set(CSP_HEADER, csp);
    return refused;
  }
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);
  headers.set(NONCE_HEADER, nonce);
  headers.set(CSP_HEADER, csp);
  const existing = request.cookies.get(CSRF_COOKIE)?.value;
  const token = existing ?? newCsrfToken();
  if (!existing) {
    request.cookies.set(CSRF_COOKIE, token);
    headers.set("cookie", request.cookies.toString());
  }
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(CSP_HEADER, csp);
  if (!existing) {
    const proto = request.headers.get("x-forwarded-proto");
    response.cookies.set(CSRF_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookies(process.env, request.headers.get("host"), proto),
      path: "/",
    });
  }
  return response;
}

export const config = {
  // Node.js: a sessão é conferida com `node:crypto` e divide o estado do processo com as páginas.
  runtime: "nodejs",
  // Fora só os arquivos estáticos do build e do pacote de marca, que não têm dados.
  matcher: ["/((?!_next/static/|brand/).*)"],
};
