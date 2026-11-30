"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { FOCUSABLE, findTrigger, trapFocusIndex } from "./focus";

/**
 * Diálogo modal aberto pela URL. O servidor já manda o `<dialog open>` (funciona sem
 * JavaScript); no navegador ele vira modal nativo (`showModal()`): o resto da página fica inerte,
 * o foco entra no diálogo (no campo com `data-autofocus`), o Tab fica preso nele, Esc navega
 * para `closeHref` e, ao fechar, o foco volta ao link que abriu (`triggerHref`).
 */
export function Modal({
  id,
  labelledBy,
  closeHref,
  triggerHref,
  children,
}: {
  id: string;
  labelledBy: string;
  closeHref: string;
  triggerHref: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let reopening = false;
    let leaving = false;
    const leave = () => {
      if (leaving) return;
      leaving = true;
      router.push(closeHref, { scroll: false });
    };
    const onCancel = (event: Event) => {
      event.preventDefault();
      leave();
    };
    // Se o navegador fechar o diálogo mesmo assim (Esc repetido), a URL também fecha.
    const onClose = () => {
      if (reopening) reopening = false;
      else leave();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);
    if (!dialog.matches(":modal")) {
      if (dialog.open) {
        reopening = true;
        dialog.close();
      }
      dialog.showModal();
    }
    const first =
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      dialog.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
      // Depois da navegação o link que abriu o diálogo é renderizado de novo: devolve o foco.
      requestAnimationFrame(() => findTrigger(document, triggerHref)?.focus());
    };
  }, [closeHref, triggerHref, router]);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = trapFocusIndex(items.length, index, event.shiftKey);
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <div className="dialog-backdrop">
      <dialog
        ref={ref}
        open
        id={id}
        className="dialog"
        aria-labelledby={labelledBy}
        aria-modal="true"
        onKeyDown={onKeyDown}
      >
        {children}
      </dialog>
    </div>
  );
}
