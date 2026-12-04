/** Cabeçalho interno com o caminho pedido (o middleware grava; o layout lê). */
export const PATH_HEADER = "x-hermes-path";

/** Tela de login do portal. */
export const LOGIN_PAGE = "/entrar";

/** Quem entrou no GitHub mas não pode usar o portal (fora da org/times configurados). */
export const NO_ACCESS_PAGE = "/sem-acesso";

/** Endereço da tela de login que volta para `back` depois de entrar. */
export function loginPage(back: string, failed = false): string {
  const query = new URLSearchParams({ voltar: back });
  if (failed) query.set("login", "erro");
  return `${LOGIN_PAGE}?${query}`;
}

const isPage = (path: string, page: string) => path === page || path.startsWith(`${page}?`);

/** Telas sem moldura e sem dados: login e "sem acesso". */
export function isBarePage(path: string): boolean {
  return isPage(path, LOGIN_PAGE) || isPage(path, NO_ACCESS_PAGE);
}

/** Únicas rotas abertas a quem não entrou; nenhuma lê dados. Comparação exata, sem prefixo. */
export const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  LOGIN_PAGE,
  NO_ACCESS_PAGE,
  "/auth/login",
  "/auth/callback",
  "/healthz",
  "/readyz",
]);
