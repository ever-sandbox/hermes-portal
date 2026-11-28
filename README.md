# hermes-portal

Portal **somente leitura** do Hermes. Mostra o que está nos relatórios `hermes-report.json`
publicados pelo engine e, do GitHub, o `hermes.yml`, o digest de cada overlay GitOps, os PRs de
promoção e rollback e as releases. Não age fora do Git: não aprova, não promove e não dispara
nada.

Hierarquia: **Time → Monorepos → Targets** (as unidades `apps/`, `libs/`, `services/` de cada
monorepo, listadas em `plan.targets` do relatório). Visual inspirado no Argo CD (código próprio).

| Página                                               | O que mostra                                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `/`                                                  | Visão geral: promoções pendentes, times e monorepos, execuções recentes (`?time=`)               |
| `/times`                                             | Cada time e os monorepos dele                                                                    |
| `/monorepos`                                         | Monorepos em blocos ou lista, com filtros de time, saúde e sincronia                             |
| `/monorepos/<repo>`                                  | Resumo, árvore do plano (waves → targets → gates), targets, ambientes, PRs, execuções            |
| `/monorepos/<repo>?aba=ambientes`                    | PRs pendentes e o que falta; cadeia de ambientes; "o que está em `<amb>` e por quê" (`&amb=`)    |
| `/monorepos/<repo>?aba=candidatas`                   | Candidatas (UAT): número, de → para, digests, estado, quem aceitou, PRs de candidata e prod      |
| `/monorepos/<repo>/targets/<target>`                 | Digest por ambiente com build, PR, merge, aprovação e smoke; gates e histórico                   |
| `/monorepos/<repo>/pr/<n>`                           | PR explicado em abas: resumo (por quê), árvore, gates, achados ("como corrigir")                 |
| `/monorepos/<repo>/runs/<id>`                        | Execução em abas: resumo, árvore, gates (segurança, nível e SBOM), achados, imagens (assinatura) |
| `/monorepos/<repo>/releases`                         | Releases do GitHub (candidatas e liberadas)                                                      |
| `/targets`, `/candidatas`, `/execucoes`, `/releases` | Visões cruzadas de todos os monorepos                                                            |

## Rodar localmente (com exemplos)

Requer Node 18.18+ (o CI usa Node 22).

```bash
npm ci
npm run dev          # http://localhost:3000, lê os exemplos de fixtures/
```

Os exemplos usam a org fictícia `acme` (3 times, 5 monorepos; um deles com relatórios reais do
engine) e validam contra o schema (`npm test`). Times vêm de `fixtures/teams.json`.

Com a fonte `github`, os times vêm da API de times da org (`GET /orgs/{org}/teams` e os repos
de cada time). Se o token não puder ler times (precisa de **Members: read**), se a org não tiver
times ou se nenhum time cobrir os monorepos, o portal usa `HERMES_PORTAL_TEAMS_FILE` e mostra o
motivo nas páginas de times e na visão geral.

## Marca (pacote de identidade visual)

O visual usa tokens CSS. A identidade vem de um **pacote de marca** escolhido no build:

```bash
npm run build                                   # pacote neutro brand/default/
HERMES_BRAND_DIR=/caminho/fora/do/repo npm run build   # pacote corporativo
```

O pacote é copiado para `public/brand/` (ignorado pelo git). Identidade corporativa (nome da
empresa, logos, fontes licenciadas, vídeos) **nunca** entra neste repositório: fica num diretório
externo apontado por `HERMES_BRAND_DIR`. Formato em [docs/marca.md](docs/marca.md).

## Variáveis de ambiente

| Variável                     | Padrão                  | Uso                                                                                                    |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `HERMES_PORTAL_SOURCE`       | `fixtures`              | `fixtures` (exemplos locais) ou `github`                                                               |
| `HERMES_PORTAL_FIXTURES_DIR` | `./fixtures`            | Diretório dos exemplos                                                                                 |
| `HERMES_PORTAL_TOKEN`        | —                       | Token do GitHub **somente leitura** (Actions, Contents, Pull requests, Members: read). Só com `github` |
| `HERMES_PORTAL_REPOS`        | —                       | Repositórios `<owner>/<nome>` separados por vírgula. Só com `github`                                   |
| `HERMES_PORTAL_ORG_REPO`     | `<owner>/.github`       | Repositório com o `hermes-org.yml` (modo desenvolvimento). Só com `github`                             |
| `HERMES_PORTAL_TEAMS_FILE`   | `<fixtures>/teams.json` | Times de reserva quando a API de times não serve. Só com `github`                                      |
| `HERMES_BRAND_DIR`           | `brand/default`         | Pacote de marca usado por `npm run brand` (roda antes de `dev` e `build`)                              |

O token só é lido no servidor; o navegador nunca fala com a API do GitHub.

## Qualidade

```bash
npm run lint && npm run format:check
npm run typecheck && npm run contracts:check
npm test
npm run build
npm run guard:size && npm run guard:workflows && npm run guard:brand && npm run guard:literals
```

O check exigido no GitHub é `Hermes CI`, que só passa se todos os jobs passarem.

## Contrato

Os tipos de `src/lib/contracts/generated/` são gerados de `contracts/hermes-report.schema.json`
(cópia do schema do `hermes-engine`, veja `contracts/README.md`) com `npm run contracts:generate`.
Um teste reprova se os tipos estiverem desatualizados.

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md).
