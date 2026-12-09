# hermes-portal

Portal do Hermes. **Só lê, exceto: disparar promoção e abrir a issue de pedido de repositório.** Mostra
o que está nos relatórios `hermes-report.json` publicados pelo engine e, do GitHub, o `hermes.yml`,
o digest e a versão de cada overlay GitOps, os PRs de promoção e rollback e as releases. As ações
são pedir ao Hermes (workflow `hermes-promover.yml`) que abra um PR de promoção e abrir a issue
`hermes: criar <nome>` de pedido de repositório novo no `.github`: o portal não escreve no Git, não
aprova e não faz merge.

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
| `/metricas`                          | Métricas DORA e trunk-based de cada monorepo (artefato `hermes-metricas`, engine v0.41.0+), com glossário                |
| `/metricas/<repo>`                   | Métricas do monorepo: mudanças (PR, lead time, linhas, "teria bloqueado") e eventos em produção                          |

Endereços antigos continuam funcionando por redirecionamento: `/monorepos/<repo>?aba=<aba>` vai
para a seção (mantendo `amb`, `promover`…); `/`, `/times`, `/execucoes` e `/releases` vão para
`/monorepos` (com `?time=`); `/candidatas` vai para o painel de candidatas em andamento;
`/targets?monorepo=<repo>` vai para os targets desse monorepo.

Entrega trunk-based (engine v0.40.0 e v0.41.0):

- **Métricas**: o job `metricas` de cada push no branch padrão publica `hermes-metricas.json`; o
  portal lê o artefato mais novo do branch padrão (mesmos limites do relatório). `null` é "não se
  sabe" e aparece como "—", nunca 0. Sem o artefato: "engine anterior à v0.41.0".
- **main vermelha**: se o status `Hermes CI` da ponta do branch padrão falhou (mesma regra do
  engine: até 10 commits pelo primeiro pai, `pending` é pulado), uma faixa nas páginas do monorepo
  e na lista diz desde qual commit e como destravar (`git revert`).
- **Caminho até produção**: a página do PR mostra o comentário `<!-- hermes:caminho -->` que o
  Hermes mantém no PR de código (só de bot ou de gente da org).
- **Esperando você**: com login, a matriz de versões e os PRs pendentes destacam o que só anda com
  uma ação sua (aceite, aprovação de produção ou merge manual), pelas mesmas regras do checklist.

"Meus monorepos" ainda é o filtro de time da URL. O gancho para abrir nos times da pessoa logada é `viewerTeams()` em `src/features/monorepos/attention.ts`.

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

| Variável                     | Padrão                  | Uso                                                                                                                                                                               |
| ---------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HERMES_PORTAL_SOURCE`       | `fixtures`              | `fixtures` (exemplos locais) ou `github`                                                                                                                                          |
| `HERMES_PORTAL_FIXTURES_DIR` | `./fixtures`            | Diretório dos exemplos                                                                                                                                                            |
| `HERMES_PORTAL_TOKEN`        | —                       | Token do GitHub **somente leitura** (Actions, Contents, Pull requests, Members: read). Só com `github`                                                                            |
| `HERMES_PORTAL_ORG_REPO`     | `<owner>/.github`       | Repositório com o `hermes-org.yml`: lista de repositórios, admins, modo dev e pedidos. Só com `github`                                                                            |
| `HERMES_PORTAL_REPOS`        | —                       | Opcional: repositórios `<owner>/<nome>` além dos da org. Só com `github`                                                                                                          |
| `HERMES_PORTAL_TEAMS_FILE`   | `<fixtures>/teams.json` | Times de reserva quando a API de times não serve. Só com `github`                                                                                                                 |
| `HERMES_PORTAL_DOCS_URL`     | —                       | URL https da documentação do Hermes da org. Com ela, cada ID de regra (`TBD001 · branch longa`) vira link para `<docs>/referencia/regras/#tbd001`, e a Ajuda aponta para os guias |
| `HERMES_BRAND_DIR`           | `brand/default`         | Pacote de marca usado por `npm run brand` (roda antes de `dev` e `build`)                                                                                                         |

O token só é lido no servidor; o navegador nunca fala com a API do GitHub. Repositórios homônimos
de orgs diferentes aparecem como `<org>~<repo>`.

**Quais repositórios aparecem:** os de `governanca.repositorios` do `hermes-org.yml` (em
`HERMES_PORTAL_ORG_REPO`; `nome` vira `<org>/<nome>`, cache de 5 min) mais os extras de
`HERMES_PORTAL_REPOS`. Defina pelo menos uma das duas variáveis; sem `HERMES_PORTAL_ORG_REPO`, o
padrão é `<owner do 1º repositório>/.github`. Cada pessoa continua vendo só o que ela lê.

### Login e acesso

Com a fonte `github`, o login é obrigatório: sem as três variáveis de OAuth válidas o portal
**recusa subir**. Só entra quem é membro ativo de uma org ou time de `HERMES_PORTAL_ACCESS`, e cada
pessoa só vê os repositórios que ela lê no GitHub (conferido com o token dela, cache de 1 min). Quem
está fora vê a tela `/sem-acesso`.

| Variável                                | Uso                                                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `HERMES_PORTAL_OAUTH_CLIENT_ID`         | Login com GitHub. Callback registrado no app: `https://<portal>/auth/callback`                                                            |
| `HERMES_PORTAL_OAUTH_CLIENT_SECRET`     | Segredo do app. Só no servidor                                                                                                            |
| `HERMES_PORTAL_SESSION_SECRET`          | 32+ caracteres. Chave (HKDF) do cookie de sessão cifrado com AES-256-GCM (httpOnly, `Secure`, `SameSite=Lax`, 8 h)                        |
| `HERMES_PORTAL_SESSION_SECRET_PREVIOUS` | Rotação: o segredo antigo, só para ler sessões. Apague depois de 8 h                                                                      |
| `HERMES_PORTAL_ACCESS`                  | Quem entra: `org` ou `org*time`, por vírgula. Padrão: as orgs donas de `HERMES_PORTAL_REPOS`. O token de leitura precisa de Members: read |
| `HERMES_PORTAL_REQUIRE_GITHUB_APP`      | `true` recusa OAuth App (recomendado em produção)                                                                                         |
| `HERMES_PORTAL_ALLOW_HTTP_LOCALHOST`    | `true` tira o `Secure` dos cookies quando o portal é aberto por http em localhost                                                         |
| `HERMES_PORTAL_TRUSTED_PROXIES`         | Quantos proxies de confiança há na frente (padrão 0). Com 1 ou mais, o limite de logins é por endereço; com 0, é um só para o portal      |
| `HERMES_PORTAL_DEV_NO_AUTH`             | **Só `next dev`**: `true` abre a fonte `github` sem login, com faixa de aviso. Um app compilado recusa subir com ela                      |

Prefira um **GitHub App** ao OAuth App: permissões de repositório Actions (leitura e escrita) e
Metadata (leitura), instalado nos repositórios do portal, com tokens de usuário que expiram. O token
da pessoa vale a interseção entre o app e o que ela pode. Com OAuth App o portal funciona, mas pede o
escopo `repo` inteiro e avisa na subida. Sair encerra a sessão e revoga o token no GitHub.

Para trocar o segredo de sessão sem derrubar ninguém: ponha o atual em
`HERMES_PORTAL_SESSION_SECRET_PREVIOUS`, um novo em `HERMES_PORTAL_SESSION_SECRET`, reinicie e apague
o anterior depois de 8 h. Se o segredo vazou, troque direto: todos entram de novo.

### Produção

```bash
docker build -t hermes-portal .
docker run --read-only --tmpfs /app/.next/cache -p 3000:3000 --env-file portal.env hermes-portal
```

A imagem roda sem root (uid 65532), sem shell, com bases fixadas por digest. Um pacote de marca
próprio entra montado em `/app/public/brand` (a saída de `npm run brand`). Ponha TLS no proxy,
encaminhe `Host` e `X-Forwarded-Proto` e apague o `X-Forwarded-For` que vier de fora.

- `/healthz`: o processo responde. `/readyz`: configuração válida e token de leitura aceito. Nenhum
  dos dois mostra dados.
- Log: uma linha JSON por evento (`auth.login`, `auth.denied`, `auth.logout`, `promotion.requested`
  com quem pediu o quê, `report.invalid` com o motivo), sem tokens.
- Limites por processo: login (20/min por endereço, ou 60/min no total sem proxy de confiança),
  disparo (6/min por pessoa) e 10 chamadas simultâneas ao GitHub. Caches com tamanho máximo.
- Cada réplica tem os próprios caches, limites e sessões encerradas. Uma sessão encerrada numa
  réplica cai nas outras quando o cache de acesso vence (1 min), porque o token já foi revogado.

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

| Variável                                 | Uso                                                                                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HERMES_PORTAL_DISPATCH_TOKEN`           | **Só desenvolvimento**, usado quando não há OAuth: token com Actions: write. Recusado em produção. A interface mostra "disparo com token de serviço" |
| `HERMES_PORTAL_DISPATCH_USES_READ_TOKEN` | **Só desenvolvimento**: `true` faz o `HERMES_PORTAL_TOKEN` também disparar, quando há um só token (precisa de Actions: write)                        |

- **Com login** (veja "Login e acesso"): o portal só abre depois do login (tela `/entrar`, que volta
  para a página pedida); a barra superior mostra a foto e o login do GitHub, com o botão Sair. O
  disparo sai em nome de quem clicou, com o token da pessoa (fica
  só no servidor). Quem não tem escrita no repositório recebe 403 do GitHub e uma mensagem clara.
- **Sem OAuth, com `HERMES_PORTAL_DISPATCH_TOKEN`**: o disparo sai em nome do token (faixa de aviso).
  Se for igual a `HERMES_PORTAL_TOKEN`, é ignorado: o token de leitura só escreve com a opção explícita
  `HERMES_PORTAL_DISPATCH_USES_READ_TOKEN=true` (desenvolvimento local com um só token).
- **Sem nenhum dos dois**: o botão vira um link para o workflow no GitHub, com a instrução "Run workflow".
- **Com `HERMES_PORTAL_SOURCE=fixtures`**: o disparo é simulado (nada sai do portal).

CSRF: o `state` do OAuth vai cifrado num cookie e é conferido na volta; os formulários levam um token
igual ao do cookie `hermes_csrf` (double submit), além da checagem de origem das Server Actions.

### Pedir repositório novo

**Novo repositório** (barra lateral) e os botões **Criar monorepo** / **Criar single repo** da lista
de monorepos abrem um wizard de 5 passos: produto (nome `<bu>-<vertical>-<produto>`), times,
targets (ou a stack, no single repo), segurança e revisão (com a prévia dos arquivos, inclusive
`AGENTS.md`, `CLAUDE.md` e `.claude/skills/`). O estado fica na URL; funciona sem JavaScript.

"Pedir criação" abre a issue `hermes: criar <nome>` no repositório da org
(`POST /repos/{org}/.github/issues`, com a etiqueta `hermes-novo-repo` quando a pessoa pode
etiquetar): um resumo para gente e o pedido no primeiro bloco ` ```json ` (o JSON de
`contracts/hermes-novo.schema.json`, até 60 KB; `pedido_por` vem da sessão, e o Hermes confia no
autor da issue). Basta ser membro da org: qualquer membro abre issue no `.github`. Mesmas proteções
da promoção: CSRF, limite por pessoa, token de quem clicou e log `repo.requested`. O portal leva
para `/novo/pedidos/<n>`. O workflow `hermes-novo-repo` do `.github` (instalado pelo
`hermes setup org`) publica o plano na issue; um admin da plataforma comenta `/aprovar` (ou
`/recusar <motivo>`) e o Hermes cria o repositório. Em `/novo/pedidos` cada pedido aparece com o
estado (aguardando aceite, pedido inválido, criando, pronto, recusado), a linha do tempo e o link
do repositório novo. Com fixtures, o pedido é simulado e os exemplos de pedidos vêm de
`fixtures/pedidos.json`.

## Qualidade

```bash
npm run lint && npm run format:check
npm run typecheck && npm run contracts:check
npm test
npm run build && npm run test:e2e   # sobe o app compilado em portas livres
npm run guard:size && npm run guard:workflows && npm run guard:brand && npm run guard:literals
```

O check exigido no GitHub é `Hermes CI`, que só passa se todos os jobs passarem.

## Contrato

Os tipos de `src/lib/contracts/generated/` são gerados de `contracts/hermes-report.schema.json` e
`contracts/hermes-novo.schema.json` (cópias dos schemas do `hermes-engine`, veja
`contracts/README.md`) com `npm run contracts:generate`.
Um teste reprova se os tipos estiverem desatualizados.

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md).
