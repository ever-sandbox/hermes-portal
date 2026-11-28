# Arquitetura do hermes-portal

## Princípio

O portal é uma **superfície de leitura**. A fonte de verdade é o `hermes-report.json` de cada
execução (o mesmo arquivo que alimenta o resumo do job e o comentário do PR) e os dados do GitHub.
Nada aqui decide, aprova ou promove: isso é do engine e de PRs no Git.

```
 GitHub Actions ── artefato "hermes-report" (hermes-report.json)
 GitHub API ────── releases, deployments, workflow runs
        │
        ▼
 ReportSource (servidor)          FixtureSource ── fixtures/ (exemplos acme)
        │                         GitHubSource  ── src/lib/github/ (Octokit, token do ambiente)
        ▼
 features/  (funções puras: fluxo de ambientes, PR explicado, linha do tempo)
        │
        ▼
 app/       (páginas React Server Components, sem JavaScript de dados no navegador)
```

## Pastas

| Pasta                | Responsabilidade                                                  |
| -------------------- | ----------------------------------------------------------------- |
| `contracts/`         | Schema copiado do engine (com a tag de origem)                    |
| `src/lib/contracts/` | Tipos gerados do schema e validação com ajv                       |
| `src/lib/data/`      | Interface `ReportSource` e escolha da fonte por ambiente          |
| `src/lib/fixtures/`  | `FixtureSource`: lê e valida os exemplos                          |
| `src/lib/github/`    | `GitHubSource`: único lugar que fala com o GitHub (`server-only`) |
| `src/features/`      | Regras de apresentação puras e componentes por funcionalidade     |
| `src/lib/brand/`     | Schema e geração do pacote de marca                               |
| `brand/default/`     | Pacote de marca neutro (o único versionado)                       |
| `src/components/`    | Componentes visuais pequenos e reutilizáveis                      |
| `scripts/`           | Geração de tipos, guards e veredito do CI                         |

O ESLint proíbe importar `@octokit/rest` ou `@/lib/github` fora de `src/lib/github` e
`src/lib/data`; os módulos do GitHub importam `server-only`, então o build falha se algum
componente de cliente tentar usá-los.

## Domínio

Hermes é feito para **monorepos**. Hierarquia: **Time → Monorepos → Targets**. Um time quase
sempre tem vários monorepos; cada monorepo tem vários targets (unidades construíveis em `apps/`,
`libs/`, `services/`), que o relatório lista em `plan.targets`. O `produto` do `hermes.yml` é só o
nome de exibição do monorepo.

- **Times:** `ReportSource.listTeams()`. Nos exemplos, `fixtures/teams.json`; no GitHub, ainda
  não implementado (TODO: times da org ou CODEOWNERS), então todos aparecem como "Sem time".
- **Saúde** (Saudável/Degradado/Desconhecido): veredito da última execução do monorepo; para um
  target, os gates dele na última execução em que entrou no plano.
- **Sincronia** por ambiente: sincronizado, promoção pendente (commit diferente do estágio
  anterior) ou sem dados.
- **Digest por ambiente de um target:** implantação do ambiente → relatório de push daquele
  commit → artefato do target. O overlay GitOps é
  `infra/kubernetes/kustomize/<target>/overlays/<ambiente>`.
- **Árvore do plano** (`features/tree/layout.ts`, função pura): colunas = execução + waves +
  fora do plano; arestas de dependência vêm de "depende de X" nos motivos (`--why`); sem isso,
  seguem a ordem das waves. Gates ficam pendurados abaixo do dono.

## Visual

- Design tokens em `src/styles/tokens.css` (espaço 4px, escala tipográfica 1.2, raios, sombras,
  movimento, cores de status no padrão do Argo CD) e temas claro/escuro (`data-theme`).
- Primitivas em `src/components/ui/` (Button, StatusPill, Panel, Tabs, Table, EmptyState,
  Skeleton, Tooltip, CopyText, StatCard, Facet) reutilizadas por todas as features.
- Abas e filtros são links (`?aba=`, `?time=`…): funcionam sem JavaScript e entram no histórico.
- Pacote de marca: veja [marca.md](marca.md).

## Como os dados são derivados

- **Fluxo de ambientes:** ordem `dev → homolog → prod` (ambientes extras vêm depois). Em cada
  ambiente, a implantação bem-sucedida mais recente dá o commit; o relatório de `push` desse
  commit dá as imagens por digest. A "main" é o último build aprovado com imagens. Se dois
  estágios vizinhos têm commits diferentes, há promoção pendente. Sem implantação: "sem dados".
- **PR explicado:** a execução mais recente do PR; alvos com `reasons` (o `--why` do engine),
  waves, gates (problemas primeiro) e todos os achados com o campo `fix` ("como corrigir").
- **Linha do tempo:** waves em ordem, cada alvo com o `cache` (`reused`/`executed`) e seus gates.

O GitHubSource lista artefatos `hermes-report` não expirados, baixa o zip, extrai
`hermes-report.json`, valida contra o schema (relatórios inválidos são ignorados com aviso no log)
e busca o número do PR na execução do workflow. Artefatos são imutáveis e ficam em cache no
processo.

## Regras de código

- TypeScript `strict`, ESLint (com `max-lines` 300 e complexidade 10), Prettier.
- Arquivos pequenos: `guard:size` avisa acima de 300 linhas e falha acima de 500.
- Identificadores em inglês; textos da interface e docs em pt-BR.
- Repositório público: termos proibidos vêm do secret `HERMES_FORBIDDEN_LITERALS` (ou do arquivo
  local ignorado `.hermes-forbidden`) e são verificados por `guard:literals`.
- Cada `run:` do workflow é uma única chamada (`guard:workflows`).
