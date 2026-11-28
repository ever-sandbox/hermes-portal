import Link from "next/link";

const TABS = [
  { suffix: "", label: "Ambientes e execuções" },
  { suffix: "/releases", label: "Releases" },
] as const;

export function ProductTabs({ product, active }: { product: string; active: "" | "/releases" }) {
  return (
    <nav className="tabs" aria-label="Seções do produto">
      {TABS.map((tab) => (
        <Link
          key={tab.suffix}
          href={`/${product}${tab.suffix}`}
          aria-current={tab.suffix === active ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
