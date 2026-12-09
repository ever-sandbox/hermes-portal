/* eslint-disable @next/next/no-img-element -- logos vêm do pacote de marca, em tempo de build */
import Link from "next/link";
import type { BrandManifest } from "@/lib/brand/brand";
import { SIDEBAR_ID } from "./keys";
import { SidebarNav } from "./SidebarNav";
import { SidebarToggle } from "./Toggles";

function BrandLink({ brand }: { brand: BrandManifest }) {
  return (
    <Link href="/monorepos" aria-label={`${brand.name}: início`}>
      {brand.logos.onDark ? (
        <>
          <img src={brand.logos.onDark} alt="" className="brand-full" width={140} height={28} />
          <img src={brand.logos.mark} alt="" className="brand-mark" width={32} height={32} />
        </>
      ) : (
        <span className="brand-text">{brand.name}</span>
      )}
    </Link>
  );
}

export function Sidebar({ brand, isAdmin = false }: { brand: BrandManifest; isAdmin?: boolean }) {
  return (
    <aside id={SIDEBAR_ID} className="sidebar" aria-label="Barra lateral">
      <div className="sidebar-brand">
        <BrandLink brand={brand} />
      </div>
      <SidebarNav isAdmin={isAdmin} />
      <div className="sidebar-foot">
        {brand.accentGraphic && (
          <img
            src={brand.accentGraphic}
            alt=""
            className="sidebar-graphic"
            width={72}
            height={72}
          />
        )}
        {(brand.organization || brand.logos.organization) && (
          <div className="sidebar-org">
            {brand.logos.organization && (
              <img src={brand.logos.organization} alt="" width={100} height={20} />
            )}
            {brand.organization && <span>{brand.organization}</span>}
          </div>
        )}
        <SidebarToggle />
      </div>
    </aside>
  );
}
