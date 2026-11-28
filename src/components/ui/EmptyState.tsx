import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Estado vazio com ícone, título e explicação do que fazer. `compact` para dentro de listas. */
export function EmptyState({
  title,
  children,
  icon: Icon = Inbox,
  action,
  compact = false,
}: {
  title?: string;
  children?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "empty empty-compact" : "empty"}>
      <span className="empty-icon" aria-hidden>
        <Icon size={compact ? 16 : 20} />
      </span>
      <div className="empty-body">
        {title && <p className="empty-title">{title}</p>}
        {children && <p>{children}</p>}
        {!title && !children && <p>sem dados</p>}
        {action}
      </div>
    </div>
  );
}
