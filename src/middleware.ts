import { NextResponse, type NextRequest } from "next/server";
import { CSRF_COOKIE, newCsrfToken } from "@/lib/auth/csrf";
import { PATH_HEADER } from "@/lib/auth/paths";

/**
 * Garante o cookie anti-CSRF (double submit) antes da página renderizar: o valor vai também
 * para a própria requisição, para o formulário já sair com o token na primeira visita.
 * Repassa o caminho pedido (cabeçalho interno) para o layout mandar à tela de login.
 */
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);
  const existing = request.cookies.get(CSRF_COOKIE)?.value;
  const token = existing ?? newCsrfToken();
  if (!existing) {
    request.cookies.set(CSRF_COOKIE, token);
    headers.set("cookie", request.cookies.toString());
  }
  const response = NextResponse.next({ request: { headers } });
  if (!existing) {
    response.cookies.set(CSRF_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.headers.get("x-forwarded-proto") === "https",
      path: "/",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/|brand/|favicon|auth/).*)"],
};
