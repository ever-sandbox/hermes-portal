/**
 * Resultado do pedido de repositório novo e as mensagens para a interface (puro). Os códigos do
 * GitHub são os mesmos da promoção; os demais são do próprio pedido.
 */
import type { DispatchErrorCode } from "./promotion";

/**
 * O pedido que vai no bloco ```json da issue (`contracts/hermes-novo.schema.json`). Tipo (não
 * interface) para caber no tipo gerado do schema.
 */
export type NewRepoSpec = {
  version: 1;
  tipo: "monorepo" | "single";
  nome: string;
  produto: string;
  descricao: string;
  visibilidade: "private" | "internal";
  times: { squad: string; lead: string; release_manager: string };
  alvos: Array<{
    categoria: "backend" | "frontend" | "services";
    nome: string;
    bc: string | null;
    stack: "dotnet" | "java" | "angular";
    banco: boolean;
    porta: number;
  }>;
  seguranca: { nivel: "bronze" | "silver" | "gold"; modo: "warn" | "block" };
  /** Ausente = a merge queue da org. */
  fila_de_merge?: boolean;
  pedido_por: string;
};

export type NewRepoErrorCode = DispatchErrorCode | "exists" | "too-large" | "no-org";

export type NewRepoResult =
  | { ok: true; issue: number | null; simulated: boolean }
  | { ok: false; code: NewRepoErrorCode; status?: number };

export const NEW_REPO_ERROR_MESSAGE: Record<NewRepoErrorCode, string> = {
  "not-allowed": "Este pedido não pode ser feito agora. Recarregue a página.",
  csrf: "A página ficou velha ou o pedido não veio do portal. Recarregue e peça de novo.",
  invalid: "Algum campo não confere. Volte aos passos marcados, corrija e peça de novo.",
  exists:
    "Já existe um repositório (ou um pedido aberto) com este nome. Troque o produto, a BU ou a vertical.",
  "too-large": "O pedido ficou grande demais para o GitHub. Tire alguns targets e peça de novo.",
  "no-org": "O portal não sabe qual é o repositório da org (HERMES_PORTAL_ORG_REPO).",
  "no-auth": "Entre com o GitHub para pedir o repositório.",
  session: "Sua sessão do GitHub expirou. Entre de novo e repita o pedido.",
  forbidden:
    "O GitHub recusou abrir a issue do pedido no repositório da org. Confira se você é membro da org e se as issues estão ligadas lá.",
  "not-found": "O GitHub não encontrou o repositório da org, ou você não tem acesso a ele.",
  rejected:
    "O GitHub recusou os dados da issue do pedido. Tente de novo ou fale com o time da plataforma.",
  "too-many": "Muitos pedidos em sequência. Espere um minuto e tente de novo.",
  failed: "O GitHub não respondeu como esperado. Tente de novo em instantes.",
};

export const isNewRepoError = (code: string): code is NewRepoErrorCode =>
  code in NEW_REPO_ERROR_MESSAGE;
