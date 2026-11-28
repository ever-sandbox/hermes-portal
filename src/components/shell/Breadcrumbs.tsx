"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { crumbsFor } from "./nav";

export function Breadcrumbs() {
  const crumbs = crumbsFor(usePathname() ?? "/");
  return (
    <nav className="crumbs" aria-label="Você está em">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.href}>
              {index > 0 && <ChevronRight size={14} className="crumb-sep" aria-hidden />}
              {last ? (
                <span aria-current="page" className="truncate">
                  {crumb.label}
                </span>
              ) : (
                <Link href={crumb.href}>{crumb.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
