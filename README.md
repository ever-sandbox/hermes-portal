# hermes-portal

Portal do Hermes. **Só lê, exceto disparar a promoção, que só abre PR.** Mostra o que está nos
relatórios `hermes-report.json` publicados pelo engine e, do GitHub, o `hermes.yml`, o digest e a
versão de cada overlay GitOps, os PRs de promoção e rollback e as releases. A única ação é pedir
ao Hermes (workflow `hermes-promover.yml`) que abra um PR de promoção: o portal não escreve no
Git, não aprova e não faz merge; todos os gates continuam no PR.

Hierarquia: **Monorepos → seções do monorepo** (targets, ambientes, candidatas, PRs, execuções,
releases). Tudo é característica de um monorepo: a barra lateral mostra "Monorepos" e, dentro de
um monorepo, as seções dele. Os targets são as unidades `apps/`, `libs/`, `services/` listadas em
`plan.targets` do relatório. Visual inspirado no Argo CD (código próprio).

| Página                               | O que mostra                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `/monorepos`                         | Início: monorepos em blocos ou lista (filtros de time, saúde e sincronia), promoções pendentes e candidatas em andamento |
| `/monorepos/<repo>`                  | Visão geral: resumo e árvore do plano (waves → targets → gates)                                                          |
| `/monorepos/<repo>/targets`          | Targets do monorepo, com filtros de stack e saúde                                                                        |
| `/monorepos/<repo>/targets/<target>` | Versão e digest por ambiente, para onde pode ser promovido; build, PR, smoke, gates e histórico                          |
| `/monorepos/<repo>/ambientes`        | Versões por ambiente; "pode receber" e o botão Promover (`?promover=`); PRs pendentes; "por quê" (`?amb=`)               |
| `/monorepos/<repo>/candidatas`       | Candidatas (UAT): número, de → para, digests, estado, quem aceitou, PRs de candidata e prod                              |
| `/monorepos/<repo>/prs`              | Pull requests do monorepo                                                                                                |
| `/monorepos/<repo>/pr/<n>`           | PR explicado em abas: resumo (por quê), árvore, gates, achados ("como corrigir")                                         |
| `/monorepos/<repo>/execucoes`        | Execuções do monorepo                                                                                                    |
| `/monorepos/<repo>/runs/<id>`        | Execução em abas: resumo, árvore, gates (segurança, nível e SBOM), achados, imagens (assinatura)                         |
| `/monorepos/<repo>/releases`         | Releases do GitHub (candidatas e liberadas)                                                                              |

Endereços antigos continuam funcionando por redirecionamento: `/monorepos/<repo>?aba=<aba>` vai
para a seção (mantendo `amb`, `promover`…); `/`, `/times`, `/execucoes` e `/releases` vão para
`/monorepos` (com `?time=`); `/candidatas` vai para o painel de candidatas em andamento;
`/targets?monorepo=<repo>` vai para os targets desse monorepo.

Login (OAuth) desligado por enquanto: "meus monorepos" é o filtro de time da URL. O gancho para
abrir nos times da pessoa logada é `viewerTeams()` em `src/features/monorepos/attention.ts`.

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

### Políticas por organização (só admins)

A área **Políticas** (`/politicas`) mostra as regras de uso do GitHub **por organização** e a
última auditoria de cada uma (`hermes politicas auditar`). Catálogo e relatório reais **nunca**
vêm do GitHub: ficam numa pasta local.

```text
<HERMES_PORTAL_POLICIES_DIR>/
├── catalogo.yml              # catálogo padrão (texto das regras)
├── <org>/conformidade.json   # auditoria da org
└── <org>/catalogo.yml        # opcional: troca o padrão para aquela org
```

Um `conformidade.json` na raiz (layout antigo) ainda vale, como a org do seu campo `org`. Pastas
fora de `^[A-Za-z0-9][A-Za-z0-9-]*$` são ignoradas.

| Rota                             | O que mostra                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| `/politicas`                     | Organizações auditadas: data, regras por status, achados e repos com violação      |
| `/politicas/<org>`               | Resumo da org, violações da org/times/pacotes e a tabela de monorepos com violação |
| `/politicas/<org>/repos/<repo>`  | Violações de um repositório, por regra                                             |
| `/politicas/<org>/regras[/<id>]` | Regras por domínio (com filtros) e o detalhe da regra, com achados por alvo        |

Na visão geral de cada monorepo, admins com a flag ligada veem também o painel **Políticas** com
as violações daquele repositório.

| Variável                         | Padrão                 | Uso                                                                                                                            |
| -------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `HERMES_PORTAL_POLICIES_ENABLED` | desligada              | `true` liga a área Políticas (só para admins). Desligada, ninguém vê o menu e as páginas dão 404                               |
| `HERMES_PORTAL_POLICIES_DIR`     | `<fixtures>/politicas` | Pasta local no layout acima. Com `github`, sem ela a página explica como configurar                                            |
| `HERMES_PORTAL_DEV_ADMIN`        | —                      | **Só desenvolvimento**: `true` faz todo mundo ser admin, e só vale com `HERMES_PORTAL_SOURCE=fixtures` (ignorada com `github`) |

Quem é admin vem de `administradores` na raiz do `hermes-org.yml`: logins (`ana`) ou times no
formato `org*time` (`acme*plataforma`). O portal confere, no servidor, que há login com GitHub
(OAuth), que a pessoa entrou e que o login está na lista ou é membro ativo do time (com o token de
leitura, `teams.getMembershipForUserInOrg`, que precisa de Members: read; cache de 5 min). Sem
OAuth ninguém é admin; qualquer erro conta como "não é admin". Para quem não é admin, o item some
do menu e as páginas respondem 404. Na fonte `fixtures`, os membros dos times vêm de
`fixtures/membros-times.json`.

### Promover pelo portal (opcional)

O botão **Promover** dispara `POST /repos/{owner}/{repo}/actions/workflows/hermes-promover.yml/dispatches`
com `{ ref: <branch padrão>, inputs: { ambiente, target, motivo } }`. O Hermes abre o PR; aprovação,
CI e merge continuam no PR. Antes de mostrar o botão, o portal confere (com o token de leitura) se o
workflow existe; se não existe, avisa "atualize o engine".

| Variável                                 | Uso                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `HERMES_PORTAL_OAUTH_CLIENT_ID`          | Login com GitHub (OAuth web flow). Callback registrado no app: `https://<portal>/auth/callback`                                |
| `HERMES_PORTAL_OAUTH_CLIENT_SECRET`      | Segredo do app OAuth (ou GitHub App). Só no servidor                                                                           |
| `HERMES_PORTAL_SESSION_SECRET`           | 32+ caracteres. Chave (HKDF) do cookie de sessão cifrado com AES-256-GCM (httpOnly, `SameSite=Lax`, 8 h)                       |
| `HERMES_PORTAL_DISPATCH_TOKEN`           | **Só desenvolvimento**, usado quando não há OAuth: token com Actions: write. A interface mostra "disparo com token de serviço" |
| `HERMES_PORTAL_DISPATCH_USES_READ_TOKEN` | **Só desenvolvimento**: `true` faz o `HERMES_PORTAL_TOKEN` também disparar, quando há um só token (precisa de Actions: write)  |

- **Com OAuth** (as três variáveis): o portal só abre depois do login (tela `/entrar`, que volta
  para a página pedida); a barra superior mostra a foto e o login do GitHub, com o botão Sair. O
  disparo sai em nome de quem clicou, com o token da pessoa (fica
  só no servidor). Quem não tem escrita no repositório recebe 403 do GitHub e uma mensagem clara.
  Com OAuth App, o escopo pedido é `repo`; com GitHub App, dê só **Actions: write** (o escopo é
  ignorado e o token da pessoa vale a interseção com o que ela pode).
- **Sem OAuth, com `HERMES_PORTAL_DISPATCH_TOKEN`**: o disparo sai em nome do token (faixa de aviso).
  Se for igual a `HERMES_PORTAL_TOKEN`, é ignorado: o token de leitura só escreve com a opção explícita
  `HERMES_PORTAL_DISPATCH_USES_READ_TOKEN=true` (desenvolvimento local com um só token).
- **Sem nenhum dos dois**: o botão vira um link para o workflow no GitHub, com a instrução "Run workflow".
- **Com `HERMES_PORTAL_SOURCE=fixtures`**: o disparo é simulado (nada sai do portal).

CSRF: o `state` do OAuth vai cifrado num cookie e é conferido na volta; os formulários levam um token
igual ao do cookie `hermes_csrf` (double submit), além da checagem de origem das Server Actions.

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
