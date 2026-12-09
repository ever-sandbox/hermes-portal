/* eslint-disable */
/**
 * GERADO por `npm run contracts:generate` a partir de contracts/hermes-novo.schema.json.
 * Não edite à mão: altere o schema (vindo do hermes-engine) e gere de novo.
 */

/**
 * Migrações Liquibase (ADR 0037) em infra/database/liquibase/<ID>/.
 */
export type Banco = boolean;
/**
 * Bounded context: agrupa subtargets em apps/<categoria>/<bc>/<nome>/ (ID <bc>-<nome>). Ignorado no single repo.
 */
export type Bc = string | null;
/**
 * Pasta em apps/. Ignorada no single repo.
 */
export type Categoria = "backend" | "frontend" | "services";
/**
 * Nome do target (ou do subtarget). Ignorado no single repo.
 */
export type Nome = string;
/**
 * Porta HTTP do contêiner.
 */
export type Porta = number;
/**
 * Stacks com suporte no MVP. Adicionar uma é mudança de contrato (ADR).
 *
 * This interface was referenced by `HermesNovoSpec`'s JSON-Schema
 * via the `definition` "Stack".
 */
export type Stack = "dotnet" | "java" | "angular";
/**
 * @minItems 1
 * @maxItems 20
 */
export type Alvos = NewRepoTarget[];
/**
 * Uma linha sobre o produto.
 */
export type Descricao = string;
/**
 * Fila de merge do repositório (vai para o hermes.yml; ADR 0040). Ausente: a da org. Dá para começar sem e ligar depois, no hermes.yml.
 */
export type FilaDeMerge = boolean | null;
/**
 * Nome do repositório em kebab-case, 3 a 63 caracteres. No monorepo, o padrão recomendado é <bu>-<vertical>-<produto>.
 */
export type Nome1 = string;
/**
 * Quem pediu (login do GitHub).
 */
export type PedidoPor = string;
/**
 * Nome em kebab-case (minúsculas, dígitos e hífens; começa com letra).
 */
export type Produto = string;
/**
 * warn avisa nos gates de segurança; block reprova. Segredos sempre bloqueiam.
 */
export type Modo = "warn" | "block";
/**
 * Nível de segurança do hermes.yml (nomes do engine: bronze, silver, gold; wood não é oferecido para repositório novo).
 */
export type Nivel = "bronze" | "silver" | "gold";
/**
 * Padrão: squad-<produto>-lead.
 */
export type Lead = string | null;
/**
 * Padrão: squad-<produto>-release-manager.
 */
export type ReleaseManager = string | null;
/**
 * Padrão: squad-<produto>.
 */
export type Squad = string | null;
export type Tipo = "monorepo" | "single";
export type Version = 1;
export type Visibilidade = "private" | "internal";

/**
 * Pedido de repositório novo, como o portal o envia.
 */
export interface HermesNovoSpec {
  alvos: Alvos;
  descricao?: Descricao;
  fila_de_merge?: FilaDeMerge;
  nome: Nome1;
  pedido_por: PedidoPor;
  produto: Produto;
  seguranca?: NewRepoSecurity;
  times?: NewRepoTeams;
  tipo: Tipo;
  version: Version;
  visibilidade?: Visibilidade;
}
/**
 * Um target do repositório novo.
 *
 * This interface was referenced by `HermesNovoSpec`'s JSON-Schema
 * via the `definition` "NewRepoTarget".
 */
export interface NewRepoTarget {
  banco?: Banco;
  bc?: Bc;
  categoria?: Categoria;
  nome?: Nome;
  porta?: Porta;
  stack: Stack;
}
/**
 * Nível e modo de segurança iniciais. Os padrões são os seguros para começar.
 */
export interface NewRepoSecurity {
  modo?: Modo;
  nivel?: Nivel;
}
/**
 * Times do produto. Vazio usa o padrão do monorepo a partir do produto.
 */
export interface NewRepoTeams {
  lead?: Lead;
  release_manager?: ReleaseManager;
  squad?: Squad;
}
/**
 * Nível e modo de segurança iniciais. Os padrões são os seguros para começar.
 *
 * This interface was referenced by `HermesNovoSpec`'s JSON-Schema
 * via the `definition` "NewRepoSecurity".
 */
export interface NewRepoSecurity1 {
  modo?: Modo;
  nivel?: Nivel;
}
/**
 * Times do produto. Vazio usa o padrão do monorepo a partir do produto.
 *
 * This interface was referenced by `HermesNovoSpec`'s JSON-Schema
 * via the `definition` "NewRepoTeams".
 */
export interface NewRepoTeams1 {
  lead?: Lead;
  release_manager?: ReleaseManager;
  squad?: Squad;
}
