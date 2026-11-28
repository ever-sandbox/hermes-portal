import type { ReactNode } from "react";

/** Cabeçalho de página: título, status ao lado, descrição curta e ações à direita. */
export function PageHeader({
  title,
  status,
  actions,
  children,
}: {
  title: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-heading">
        <div className="row">
          <h1>{title}</h1>
          {status}
        </div>
        {children && <div className="page-sub">{children}</div>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}
