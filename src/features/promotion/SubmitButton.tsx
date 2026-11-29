"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** Botão de envio que avisa enquanto o pedido vai ao GitHub (sem JavaScript, só envia). */
export function SubmitButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending}>
      {pending ? "Enviando ao GitHub…" : children}
    </button>
  );
}
