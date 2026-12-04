import type { NextRequest } from "next/server";
import { clientAddress, trustedProxies } from "@/lib/auth/env";
import { limitLogin } from "@/lib/auth/rate-limit";

/** 429 se o endereço (ou o portal, sem proxy de confiança) passou do limite de logins. */
export function loginLimited(request: NextRequest): Response | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const wait = limitLogin(clientAddress(forwarded, trustedProxies(process.env)));
  if (wait === 0) return null;
  return new Response("Muitas tentativas de login. Espere um minuto e tente de novo.\n", {
    status: 429,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
      "Retry-After": String(wait),
    },
  });
}
