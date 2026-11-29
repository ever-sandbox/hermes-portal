import { NextResponse, type NextRequest } from "next/server";
import { CSRF_COOKIE, newCsrfToken } from "@/lib/auth/csrf";

/**
 * Garante o cookie anti-CSRF (double submit) antes da página renderizar: o valor vai também
 * para a própria requisição, para o formulário já sair com o token na primeira visita.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.get(CSRF_COOKIE)?.value) return NextResponse.next();
  const token = newCsrfToken();
  request.cookies.set(CSRF_COOKIE, token);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(CSRF_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.headers.get("x-forwarded-proto") === "https",
    path: "/",
  });
  return response;
}

export const config = {
  matcher: ["/((?!_next/|brand/|favicon|auth/).*)"],
};
