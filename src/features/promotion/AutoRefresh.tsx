"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Intervalo e limite da espera pelo PR depois do pedido (cerca de 3 minutos). */
export const REFRESH_EVERY_MS = 5000;
export const REFRESH_MAX_TRIES = 36;

/**
 * Recarrega os dados do servidor (sem perder a rolagem) enquanto o PR pedido não aparece.
 * Some sozinho quando o servidor deixa de renderizá-lo, isto é, quando o PR já existe.
 */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const id = window.setInterval(() => {
      tries += 1;
      if (tries > REFRESH_MAX_TRIES) window.clearInterval(id);
      else router.refresh();
    }, REFRESH_EVERY_MS);
    return () => window.clearInterval(id);
  }, [router]);
  return null;
}
