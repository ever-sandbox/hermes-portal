"use client";

import { Moon, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";

import { SIDEBAR_KEY, THEME_KEY } from "./keys";

function remember(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Armazenamento indisponível (janela privada): vale só nesta página.
  }
}

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    remember(THEME_KEY, next);
  }
  return (
    <button
      type="button"
      className="icon-button"
      onClick={toggle}
      aria-label="Alternar tema claro/escuro"
      title="Alternar tema"
    >
      <Moon size={18} className="theme-icon-light" aria-hidden />
      <Sun size={18} className="theme-icon-dark" aria-hidden />
    </button>
  );
}

export function SidebarToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.sidebar === "collapsed" ? "expanded" : "collapsed";
    root.dataset.sidebar = next;
    remember(SIDEBAR_KEY, next);
  }
  return (
    <button
      type="button"
      className="icon-button"
      onClick={toggle}
      aria-label="Recolher ou expandir a barra lateral"
      title="Recolher/expandir"
    >
      <PanelLeftClose size={18} className="toggle-when-expanded" aria-hidden />
      <PanelLeftOpen size={18} className="toggle-when-collapsed" aria-hidden />
    </button>
  );
}
