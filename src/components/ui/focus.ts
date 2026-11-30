/** Elementos que recebem foco pelo teclado (para prender o Tab dentro de um diálogo). */
export const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Para onde o Tab deve ir para não sair do diálogo: o índice do elemento que recebe o foco, ou
 * `null` quando o navegador pode seguir sozinho. `index` é a posição do foco atual entre os
 * `count` focáveis (-1 se o foco está fora deles).
 */
export function trapFocusIndex(count: number, index: number, backwards: boolean): number | null {
  if (count === 0) return null;
  const last = count - 1;
  if (index < 0) return backwards ? last : 0;
  if (backwards && index === 0) return last;
  if (!backwards && index === last) return 0;
  return null;
}

/** O link que abriu o diálogo (mesmo `href`), para devolver o foco a ele ao fechar. */
export function findTrigger(root: ParentNode, href: string): HTMLElement | null {
  for (const link of root.querySelectorAll<HTMLElement>("a[href]")) {
    if (link.getAttribute("href") === href) return link;
  }
  return null;
}
