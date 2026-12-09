"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SIDEBAR_ID } from "./keys";

function setDrawer(open: boolean) {
  const root = document.documentElement;
  if (open) root.dataset.drawer = "open";
  else delete root.dataset.drawer;
}

/** Botão "Menu" do celular (abaixo de 640 px): abre a barra lateral como gaveta. */
export function MenuButton() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    setDrawer(open);
    if (!open) return;
    document.querySelector<HTMLElement>(`#${SIDEBAR_ID} a`)?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-button menu-button"
        aria-expanded={open}
        aria-controls={SIDEBAR_ID}
        aria-label={open ? "Fechar o menu" : "Abrir o menu"}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
      </button>
      {open && <div className="drawer-backdrop" aria-hidden onClick={() => setOpen(false)} />}
    </>
  );
}
