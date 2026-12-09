/**
 * URLs do portal num lugar só. Tudo mora dentro do monorepo: `/monorepos` lista os monorepos e
 * `/monorepos/<repo>/<seção>` mostra uma característica dele (targets, ambientes, candidatas…).
 */
const enc = encodeURIComponent;

type Params = Record<string, string | string[] | undefined>;

export const MONOREPOS_HOME = "/monorepos";
/** Políticas por organização (só admins): org → monorepos com violação, regras e o detalhe. */
export const POLICIES_HOME = "/politicas";
/** Métricas DORA e trunk-based de cada monorepo (artefato `hermes-metricas`, engine v0.41.0). */
export const METRICS_HOME = "/metricas";
/** Pedido de repositório novo (wizard e pedidos; qualquer membro pede, um admin aceita). */
export const NEW_REPO_HOME = "/novo";
export const metricsHref = (monorepo: string) => `${METRICS_HOME}/${enc(monorepo)}`;
export const policyOrgHref = (org: string) => `${POLICIES_HOME}/${enc(org)}`;
export const policyRepoHref = (org: string, repo: string) =>
  `${policyOrgHref(org)}/repos/${enc(repo)}`;
export const policyRulesHref = (org: string) => `${policyOrgHref(org)}/regras`;
export const policyHref = (org: string, id: string) => `${policyRulesHref(org)}/${enc(id)}`;

/** Seções de um monorepo, na ordem da barra lateral e das abas. */
export type MonorepoSection =
  "visao" | "targets" | "ambientes" | "candidatas" | "prs" | "execucoes" | "releases";

export const MONOREPO_SECTIONS: ReadonlyArray<{
  id: MonorepoSection;
  label: string;
  /** Segmento depois de `/monorepos/<repo>` (vazio = visão geral). */
  segment: string;
}> = [
  { id: "visao", label: "Visão geral", segment: "" },
  { id: "targets", label: "Targets", segment: "targets" },
  { id: "ambientes", label: "Ambientes", segment: "ambientes" },
  { id: "candidatas", label: "Candidatas", segment: "candidatas" },
  { id: "prs", label: "Pull requests", segment: "prs" },
  { id: "execucoes", label: "Execuções", segment: "execucoes" },
  { id: "releases", label: "Releases", segment: "releases" },
];

export const SECTION_LABEL = Object.fromEntries(
  MONOREPO_SECTIONS.map((s) => [s.id, s.label]),
) as Record<MonorepoSection, string>;

export const monorepoHref = (monorepo: string) => `${MONOREPOS_HOME}/${enc(monorepo)}`;

export function sectionHref(monorepo: string, section: MonorepoSection): string {
  const segment = MONOREPO_SECTIONS.find((s) => s.id === section)?.segment ?? "";
  return segment ? `${monorepoHref(monorepo)}/${segment}` : monorepoHref(monorepo);
}

export const runHref = (monorepo: string, id: string) =>
  `${monorepoHref(monorepo)}/runs/${enc(id)}`;
export const prHref = (monorepo: string, n: number) => `${monorepoHref(monorepo)}/pr/${n}`;
export const releasesHref = (monorepo: string) => sectionHref(monorepo, "releases");
export const environmentsHref = (monorepo: string) => sectionHref(monorepo, "ambientes");
export const candidatesHref = (monorepo: string) => sectionHref(monorepo, "candidatas");
export const targetsHref = (monorepo: string) => sectionHref(monorepo, "targets");
export const targetHref = (monorepo: string, target: string) =>
  `${targetsHref(monorepo)}/${enc(target)}`;

function withQuery(path: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** Copia a query, menos as chaves indicadas (valores repetidos são preservados). */
function keep(query: Params, drop: readonly string[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (drop.includes(key) || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) params.append(key, v);
  }
  return params;
}

/** Abas antigas da página do monorepo (`?aba=`) e a seção que as substituiu. */
const LEGACY_TABS: Record<string, MonorepoSection> = {
  arvore: "visao",
  targets: "targets",
  ambientes: "ambientes",
  candidatas: "candidatas",
  prs: "prs",
  execucoes: "execucoes",
};

/**
 * Destino de `/monorepos/<repo>?aba=<aba>` (links antigos em PRs e na documentação), mantendo os
 * outros parâmetros (`amb`, `promover`, `promocao`…). `null` quando não há `?aba=`.
 */
export function legacyTabHref(monorepo: string, query: Params): string | null {
  if (query.aba === undefined) return null;
  const raw = Array.isArray(query.aba) ? query.aba[0] : query.aba;
  const section = LEGACY_TABS[raw ?? ""] ?? "visao";
  return withQuery(sectionHref(monorepo, section), keep(query, ["aba"]));
}

/** Páginas globais antigas, que agora vivem dentro de cada monorepo. */
export type LegacyGlobalPage =
  "/" | "/times" | "/targets" | "/candidatas" | "/execucoes" | "/releases";

/** Aviso mostrado na lista para quem chegou por uma página antiga (`?de=`). */
export const LEGACY_NOTICE: Readonly<Record<string, string>> = {
  execucoes: "As execuções agora ficam dentro de cada repositório: abra um e vá em Execuções.",
  releases: "As releases agora ficam dentro de cada repositório: abra um e vá em Releases.",
  targets: "Os targets agora ficam dentro de cada repositório: abra um e vá em Targets.",
  times: "Os times agora aparecem como filtro nesta lista e no cabeçalho de cada repositório.",
  candidatas:
    "As candidatas em andamento estão no painel abaixo e na seção Candidatas de cada repositório.",
};

/** Ancoragem do painel de candidatas em andamento na página de monorepos. */
export const CANDIDATES_PANEL_ID = "candidatas-em-andamento";

function onlyValue(value: string | string[] | undefined): string | null {
  const list = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  const unique = [...new Set(list.filter(Boolean))];
  return unique.length === 1 ? (unique[0] ?? null) : null;
}

/**
 * Destino das páginas globais antigas. O filtro de time (`?time=`) e a busca (`?q=`) seguem para
 * a lista de monorepos; `/targets?monorepo=<um só>` vai direto para os targets desse monorepo.
 */
export function legacyGlobalHref(page: LegacyGlobalPage, query: Params): string {
  const extra = Object.keys(query).filter((key) => key !== "time" && key !== "q");
  const params = keep(query, extra);
  // `?de=execucoes`: a lista explica para onde a página antiga foi (sem sumir em silêncio).
  if (page !== "/") params.set("de", page.slice(1));
  const home = withQuery(MONOREPOS_HOME, params);
  const monorepo = page === "/targets" ? onlyValue(query.monorepo) : null;
  if (monorepo) return withQuery(targetsHref(monorepo), keep(query, ["monorepo", "time"]));
  if (page === "/candidatas") return `${home}#${CANDIDATES_PANEL_ID}`;
  return home;
}
