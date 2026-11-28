import { CircleAlert, CircleCheck, CircleHelp, CircleX, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/labels";

const TONE_ICON: Record<Tone, LucideIcon> = {
  ok: CircleCheck,
  warn: CircleAlert,
  bad: CircleX,
  neutral: CircleHelp,
};

/** Pílula de status com ícone + texto (a cor nunca é a única pista). */
export function StatusPill({
  tone,
  children,
  icon,
}: {
  tone: Tone;
  children: ReactNode;
  icon?: LucideIcon;
}) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <span className={`pill pill-${tone}`}>
      <Icon size={14} strokeWidth={2.25} aria-hidden />
      {children}
    </span>
  );
}

export function Dot({ tone, label }: { tone: Tone; label?: string }) {
  return <span className={`dot dot-${tone}`} role={label ? "img" : undefined} aria-label={label} />;
}

export function Tag({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span className="tag" title={title}>
      {children}
    </span>
  );
}
