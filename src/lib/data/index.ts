import "server-only";

export type * from "./types";
/** A única porta para os dados: já vem com sessão e permissões conferidas. */
export { mayEnter, viewerRole, viewerSource, type ViewerRole } from "./viewer";
