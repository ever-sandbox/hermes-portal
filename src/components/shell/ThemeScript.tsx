import { SIDEBAR_KEY, THEME_KEY } from "./keys";

/** Roda antes da pintura: aplica tema (starget ou do sistema) e barra lateral, sem piscar. */
const SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.dataset.theme=t;if(localStorage.getItem("${SIDEBAR_KEY}")==="collapsed"){d.dataset.sidebar="collapsed"}}catch(e){d.dataset.theme="light"}})();`;

/** `nonce` da CSP deste pedido; o navegador o apaga do DOM, daí o aviso de hidratação. */
export function ThemeScript({ nonce }: { nonce?: string }) {
  return (
    <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />
  );
}
