"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Valor longo (SHA, digest) encurtado, com o valor completo no title e botão de copiar. */
export function CopyText({
  value,
  display,
  kind,
}: {
  value: string;
  display: string;
  kind: string;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <span className="copy" data-copied={copied} title={value}>
      <span className="truncate">{display}</span>
      <button
        type="button"
        className="icon-button icon-button-sm"
        onClick={copy}
        aria-label={copied ? `${kind} copiado` : `Copiar ${kind} completo`}
      >
        {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      </button>
      <span className="visually-hidden" aria-live="polite">
        {copied ? `${kind} copiado` : ""}
      </span>
    </span>
  );
}
