import type { ReactNode } from "react";

/** Cartão de resumo (saúde, última execução, ambientes), como o topo da app no Argo CD. */
export function StatCard({
  label,
  icon,
  children,
  footer,
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="stat card" aria-label={label}>
      <p className="stat-label">
        {icon}
        {label}
      </p>
      <div className="stat-value">{children}</div>
      {footer && <div className="stat-footer">{footer}</div>}
    </section>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="stat-grid">{children}</div>;
}
