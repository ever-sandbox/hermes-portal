/**
 * Navegação do portal a partir da URL. Tudo é característica de um monorepo: a barra lateral
 * mostra "Monorepos" e, dentro de um monorepo, as seções dele; as migalhas seguem
 * Monorepos › <repo> › <seção> › <item>.
 */
import {
  METRICS_HOME,
  MONOREPO_SECTIONS,
  MONOREPOS_HOME,
  POLICIES_HOME,
  SECTION_LABEL,
  metricsHref,
  monorepoHref,
  policyHref,
  policyOrgHref,
  policyRepoHref,
  policyRulesHref,
  sectionHref,
  type MonorepoSection,
} from "@/lib/routes";

/**
 * `monorepos` = a lista; `metricas` = métricas de todos; `politicas` = área de admins; as demais
 * são do monorepo aberto.
 */
export type Section = "monorepos" | "metricas" | "politicas" | MonorepoSection;

export interface NavItem {
  id: Section;
  href: string;
  label: string;
}

export interface Crumb {
  label: string;
  href: string;
}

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

/** Segmento da URL → seção (os detalhes `runs/<id>` e `pr/<n>` pertencem às listas). */
const SECTION_OF: Record<string, MonorepoSection> = {
  targets: "targets",
  ambientes: "ambientes",
  candidatas: "candidatas",
  prs: "prs",
  pr: "prs",
  execucoes: "execucoes",
  runs: "execucoes",
  releases: "releases",
};

/** Monorepo aberto (`/monorepos/<repo>/…`) ou `null`. */
export function currentMonorepo(pathname: string): string | null {
  const [first, second] = segments(pathname);
  return first === "monorepos" && second ? second : null;
}

export function activeSection(pathname: string): Section {
  if (segments(pathname)[0] === "politicas") return "politicas";
  if (segments(pathname)[0] === "metricas") return "metricas";
  if (!currentMonorepo(pathname)) return "monorepos";
  const third = segments(pathname)[2];
  return (third && SECTION_OF[third]) || "visao";
}

export const HOME_ITEM: NavItem = { id: "monorepos", href: MONOREPOS_HOME, label: "Monorepos" };
export const METRICS_ITEM: NavItem = { id: "metricas", href: METRICS_HOME, label: "Métricas" };
export const POLICIES_ITEM: NavItem = { id: "politicas", href: POLICIES_HOME, label: "Políticas" };

/** Itens globais da barra lateral: "Monorepos", "Métricas" e "Políticas" (só para admins). */
export function globalNav(isAdmin: boolean): NavItem[] {
  return isAdmin ? [HOME_ITEM, METRICS_ITEM, POLICIES_ITEM] : [HOME_ITEM, METRICS_ITEM];
}

/** Seções do monorepo aberto, na ordem da barra lateral. */
export function monorepoNav(monorepo: string): NavItem[] {
  return MONOREPO_SECTIONS.map((s) => ({
    id: s.id,
    href: sectionHref(monorepo, s.id),
    label: s.label,
  }));
}

function detailCrumb(base: string, kind: string, id: string): Crumb | null {
  const href = `${base}/${kind}/${encodeURIComponent(id)}`;
  if (kind === "pr") return { label: `PR #${id}`, href };
  if (kind === "runs") return { label: `Execução ${id}`, href };
  if (kind === "targets") return { label: id, href };
  return null;
}

function monorepoCrumbs(name: string, kind?: string, id?: string): Crumb[] {
  const crumbs: Crumb[] = [
    { label: HOME_ITEM.label, href: MONOREPOS_HOME },
    { label: name, href: monorepoHref(name) },
  ];
  const section = kind ? SECTION_OF[kind] : undefined;
  if (!kind || !section) return crumbs;
  crumbs.push({ label: SECTION_LABEL[section], href: sectionHref(name, section) });
  const detail = id ? detailCrumb(monorepoHref(name), kind, id) : null;
  return detail ? [...crumbs, detail] : crumbs;
}

/** Políticas › <org> › <repo> ou Políticas › <org> › Regras › <id>. */
function policyCrumbs(org?: string, kind?: string, id?: string): Crumb[] {
  const crumbs: Crumb[] = [{ label: POLICIES_ITEM.label, href: POLICIES_HOME }];
  if (!org) return crumbs;
  crumbs.push({ label: org, href: policyOrgHref(org) });
  if (kind === "repos" && id) crumbs.push({ label: id, href: policyRepoHref(org, id) });
  if (kind === "regras") {
    crumbs.push({ label: "Regras", href: policyRulesHref(org) });
    if (id) crumbs.push({ label: id, href: policyHref(org, id) });
  }
  return crumbs;
}

export function crumbsFor(pathname: string): Crumb[] {
  const [first, second, third, fourth] = segments(pathname);
  if (first === "politicas") return policyCrumbs(second, third, fourth);
  if (first === "metricas") {
    const home = { label: METRICS_ITEM.label, href: METRICS_HOME };
    return second ? [home, { label: second, href: metricsHref(second) }] : [home];
  }
  if (!first || first === "monorepos") {
    return second
      ? monorepoCrumbs(second, third, fourth)
      : [{ label: HOME_ITEM.label, href: MONOREPOS_HOME }];
  }
  return [{ label: first, href: `/${first}` }];
}
