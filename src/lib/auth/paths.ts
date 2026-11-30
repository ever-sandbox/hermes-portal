/** Cabeçalho interno com o caminho pedido (o middleware grava; o layout lê). */
export const PATH_HEADER = "x-hermes-path";

/** Tela de login do portal. */
export const LOGIN_PAGE = "/entrar";

/** Endereço da tela de login que volta para `back` depois de entrar. */
export function loginPage(back: string, failed = false): string {
  const query = new URLSearchParams({ voltar: back });
  if (failed) query.set("login", "erro");
  return `${LOGIN_PAGE}?${query}`;
}

/** É a própria tela de login? */
export function isLoginPage(path: string): boolean {
  return path === LOGIN_PAGE || path.startsWith(`${LOGIN_PAGE}?`);
}
