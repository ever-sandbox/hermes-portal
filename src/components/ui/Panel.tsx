import type { ReactNode } from "react";

/** Painel com cabeçalho (título, dica, ações) e corpo; base de todas as seções. */
export function Panel({
  title,
  hint,
  actions,
  icon,
  flush = false,
  id,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  flush?: boolean;
  id?: string;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-titulo` : undefined;
  return (
    <section className="panel" id={id} aria-labelledby={headingId}>
      <header className="panel-header">
        <div className="panel-heading">
          <h2 className="panel-title" id={headingId}>
            {icon}
            {title}
          </h2>
          {hint && <p className="panel-hint">{hint}</p>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </header>
      <div className={flush ? "panel-body-flush" : "panel-body"}>{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`.trim()}>{children}</div>;
}
