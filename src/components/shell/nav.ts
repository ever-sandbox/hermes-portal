/** Navegação do portal (Time → Monorepos → Targets): seções e migalhas a partir da URL. */
export type Section =
  "visao" | "times" | "monorepos" | "targets" | "candidatas" | "execucoes" | "releases";

export const SECTIONS: ReadonlyArray<{ id: Section; href: string; label: string }> = [
  { id: "visao", href: "/", label: "Visão geral" },
  { id: "times", href: "/times", label: "Times" },
  { id: "monorepos", href: "/monorepos", label: "Monorepos" },
  { id: "targets", href: "/targets", label: "Targets" },
  { id: "candidatas", href: "/candidatas", label: "Candidatas" },
  { id: "execucoes", href: "/execucoes", label: "Execuções" },
  { id: "releases", href: "/releases", label: "Releases" },
];

const LABEL = Object.fromEntries(SECTIONS.map((s) => [s.id, s.label])) as Record<Section, string>;

function segments(pathname: string): string[] {
  return pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

const NESTED: Record<string, Section> = {
  targets: "targets",
  runs: "execucoes",
  releases: "releases",
};

export function activeSection(pathname: string): Section {
  const [first, , third] = segments(pathname);
  if (!first) return "visao";
  if (first === "monorepos") return (third && NESTED[third]) || "monorepos";
  return (SECTIONS.find((s) => s.id === first)?.id ?? "visao") as Section;
}

export interface Crumb {
  label: string;
  href: string;
}

function monorepoCrumbs(name: string, kind?: string, id?: string): Crumb[] {
  const base = `/monorepos/${encodeURIComponent(name)}`;
  const crumbs: Crumb[] = [
    { label: "Monorepos", href: "/monorepos" },
    { label: name, href: base },
  ];
  if (kind === "releases") crumbs.push({ label: "Releases", href: `${base}/releases` });
  if (!id) return crumbs;
  const href = `${base}/${kind}/${encodeURIComponent(id)}`;
  if (kind === "pr") crumbs.push({ label: `PR #${id}`, href });
  if (kind === "runs") crumbs.push({ label: `Execução ${id}`, href });
  if (kind === "targets") crumbs.push({ label: id, href });
  return crumbs;
}

export function crumbsFor(pathname: string): Crumb[] {
  const [first, second, third, fourth] = segments(pathname);
  if (!first) return [{ label: LABEL.visao, href: "/" }];
  if (first === "monorepos" && second) return monorepoCrumbs(second, third, fourth);
  const section = SECTIONS.find((s) => s.id === first);
  return section
    ? [{ label: section.label, href: section.href }]
    : [{ label: first, href: `/${first}` }];
}
