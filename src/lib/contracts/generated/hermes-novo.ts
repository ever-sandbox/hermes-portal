/* eslint-disable */
/**
 * GERADO por `npm run contracts:generate` a partir de contracts/hermes-novo.schema.json.
 * Não edite à mão: altere o schema (vindo do hermes-engine) e gere de novo.
 */

/**
 * Pedido de repositório novo (hermes novo --spec): o que o portal põe no bloco json da issue de pedido no .github.
 */
export type HermesNovoSpec = {
  [k: string]: unknown;
} & {
  version: 1;
  tipo: Tipo;
  /**
   * Nome do repositório: <bu>-<vertical>-<produto>.
   */
  nome: string;
  produto: Kebab;
  descricao: string;
  visibilidade: Visibilidade;
  times: Times;
  /**
   * @minItems 1
   * @maxItems 20
   */
  alvos: Alvo[];
  seguranca: Seguranca;
  /**
   * Login de quem pediu (o portal preenche a partir da sessão).
   */
  pedido_por: string;
};
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Tipo".
 */
export type Tipo = "monorepo" | "single";
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Kebab".
 */
export type Kebab = string;
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Visibilidade".
 */
export type Visibilidade = "private" | "internal";
/**
 * Slug de time do GitHub.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Slug".
 */
export type Slug = string;

/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Times".
 */
export interface Times {
  squad: Slug;
  lead: Slug;
  release_manager: Slug;
}
/**
 * Target. ID = bc ? <bc>-<nome> : <nome>; caminho apps/<categoria>/<bc?>/<nome> (single: raiz, ID root).
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Alvo".
 */
export interface Alvo {
  categoria: "backend" | "frontend" | "services";
  nome: Kebab;
  bc: Kebab | null;
  stack: "dotnet" | "java" | "angular";
  banco: boolean;
  porta: number;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "Seguranca".
 */
export interface Seguranca {
  nivel: "wood" | "bronze" | "silver" | "gold";
  modo: "warn" | "block";
}
