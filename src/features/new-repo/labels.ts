/** Textos do wizard (pt-BR, para quem não é de DevOps). */
import type { Categoria, Fila, Modo, Nivel, Stack, Tipo, Visibilidade } from "./spec";

export const TIPO_TITLE: Record<Tipo, string> = {
  monorepo: "Criar monorepo",
  single: "Criar single repo",
};

export const TIPO_LABEL: Record<Tipo, string> = { monorepo: "Monorepo", single: "Single repo" };

export const STACK_LABEL: Record<Stack, string> = {
  dotnet: ".NET",
  java: "Java",
  angular: "Angular",
};

export const STACK_TEXT: Record<Stack, string> = {
  dotnet: "API ou worker em .NET: solução na raiz do target, src/ e tests/.",
  java: "API ou worker em Java com Maven: pom.xml na raiz do target.",
  angular: "Frontend Angular com PrimeNG: package-lock.json no target (sem banco).",
};

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  backend: "Backend",
  frontend: "Frontend",
  services: "Services",
};

export const VISIBILIDADE_TEXT: Record<Visibilidade, { label: string; text: string }> = {
  private: { label: "Privado", text: "Só quem o time dono liberar vê o código. Recomendado." },
  internal: { label: "Interno", text: "Toda a org lê o código (inner source); só o time escreve." },
};

/** O que cada nível liga (a matriz de gates do engine, domain/levels.py). */
export const NIVEL_TEXT: Record<Nivel, { label: string; text: string }> = {
  bronze: {
    label: "Bronze",
    text: "Mais análise estática (SAST) e testes bloqueando; dependências em observação.",
  },
  silver: {
    label: "Silver",
    text: "Mais vulnerabilidades, assinatura de imagem e dependências bloqueando.",
  },
  gold: { label: "Gold", text: "Tudo bloqueia, inclusive SBOM e teste dinâmico (DAST)." },
};

export const MODO_TEXT: Record<Modo, { label: string; text: string }> = {
  warn: {
    label: "Avisar (adoção)",
    text: "Gate que falha vira aviso no PR. Segredos e conformidade bloqueiam sempre.",
  },
  block: { label: "Bloquear", text: "Gate que falha bloqueia o merge. Para times já adaptados." },
};

/** Merge queue (ADR 0040 do engine): dá para trocar depois no hermes.yml (fila_de_merge). */
export const FILA_TEXT: Record<Fila, { label: string; text: string }> = {
  org: {
    label: "Padrão da org",
    text: "Segue a configuração da organização. Nada é escrito no hermes.yml.",
  },
  ligada: {
    label: "Ligada",
    text: "O GitHub testa a main atual com o seu PR antes do merge. Um merge por vez.",
  },
  desligada: {
    label: "Desligada por enquanto",
    text: "O PR entra direto depois do Hermes CI verde. Ligue depois com fila_de_merge: true no hermes.yml.",
  },
};

/** O travado em uma linha (revisão do pedido). */
export const LOCKED_SHORT =
  "só squash, Hermes CI obrigatório, secret scanning com push protection, Dependabot, CODEOWNERS e aprovação de outra pessoa";

/** O que vem travado em todo repositório novo (não é escolha do pedido). */
export const LOCKED: ReadonlyArray<{ title: string; text: string }> = [
  {
    title: "Só squash merge",
    text: "Um commit por PR na main: histórico linear, fácil de reverter.",
  },
  {
    title: "Hermes CI obrigatório",
    text: "Nada entra na main sem passar no check Hermes CI.",
  },
  {
    title: "Secret scanning e push protection",
    text: "Ligados no primeiro commit: o GitHub recusa o push que traz um segredo.",
  },
  {
    title: "Dependabot",
    text: "Alertas e PRs de correção de dependências vulneráveis.",
  },
  {
    title: "CODEOWNERS",
    text: "O time dono revisa o código; lead e release manager, ciclo e infraestrutura.",
  },
  {
    title: "Aprovação de outra pessoa",
    text: "Quem escreve não aprova a própria mudança; produção exige candidata aceita.",
  },
];
