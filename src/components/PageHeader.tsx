import Link from "next/link";
import type { ReactNode } from "react";

export interface Crumb {
  href: string;
  label: string;
}

export function PageHeader({
  title,
  crumbs = [],
  children,
}: {
  title: ReactNode;
  crumbs?: Crumb[];
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      {crumbs.length > 0 && (
        <nav aria-label="Navegação" className="crumbs">
          {crumbs.map((crumb) => (
            <span key={crumb.href}>
              <Link href={crumb.href}>{crumb.label}</Link>
              <span aria-hidden> / </span>
            </span>
          ))}
        </nav>
      )}
      <h1>{title}</h1>
      {children && <div className="page-sub">{children}</div>}
    </header>
  );
}
