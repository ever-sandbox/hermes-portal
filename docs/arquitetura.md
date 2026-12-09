# Arquitetura do hermes-portal

## Princípio

**O portal só lê, exceto: disparar promoção e abrir a issue de pedido de repositório.** As fontes de verdade são o
`hermes-report.json` de cada execução (o mesmo arquivo que alimenta o resumo do job e o comentário
do PR) e o Git: o `hermes.yml`, os overlays GitOps e os PRs que o Hermes abre.
Nada aqui decide, aprova ou faz merge: isso é do engine e de PRs no Git. As duas exceções, bem
delimitadas, são **pedidos** ao Hermes por `workflow_dispatch`: abrir um PR de promoção (veja
"Disparo da promoção") e abrir a issue de aceite de um repositório novo (veja "Pedido de
repositório novo"). Nos dois casos quem decide continua fora do portal (o PR e um admin na issue).

```
 GitHub Actions ── artefato "hermes-report" (hermes-report.json)
 GitHub API ────── hermes.yml, overlays (Contents API), PRs hermes:*, releases, workflow runs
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

| Pasta                | Responsabilidade                                                 |
| -------------------- | ---------------------------------------------------------------- |
| `contracts/`         | Schemas copiados do engine (relatório e pedido de repositório)   |
| `src/lib/contracts/` | Tipos gerados do schema e validação com ajv                      |
| `src/lib/data/`      | Interface `ReportSource` e escolha da fonte por ambiente         |
| `src/lib/fixtures/`  | `FixtureSource`: lê e valida os exemplos                         |
| `src/lib/github/`    | `GitHubSource`, OAuth e o disparo: únicos que falam com o GitHub |
| `src/lib/auth/`      | Sessão cifrada (AES-GCM), `state` do OAuth e token anti-CSRF     |
| `src/features/`      | Regras de apresentação puras e componentes por funcionalidade    |
| `src/lib/brand/`     | Schema e geração do pacote de marca                              |
| `brand/default/`     | Pacote de marca neutro (o único versionado)                      |
| `src/components/`    | Componentes visuais pequenos e reutilizáveis                     |
| `scripts/`           | Geração de tipos, guards e veredito do CI                        |

O ESLint proíbe importar `@octokit/rest` ou `@/lib/github` fora de `src/lib/github` e
`src/lib/data`; os módulos do GitHub importam `server-only`, então o build falha se algum
componente de cliente tentar usá-los. O disparo e o OAuth também moram em `src/lib/github`; o
resto do app chega neles por `@/lib/data/dispatch` e `@/lib/data/auth`.

## Login, permissões e caches

Duas barreiras independentes; nenhuma resposta sem sessão carrega dados:

1. **Middleware** (`src/middleware.ts`, runtime Node.js): decifra a sessão e confere prazo e
   encerramento antes de página, RSC, prefetch, Server Action ou rota. Sem sessão: GET vai para
   `/entrar` (redirecionamento sem página), outros métodos recebem 401. Só uma lista exata de rotas
   é aberta (`PUBLIC_PATHS`), e nenhuma lê dados.
2. **Camada de dados** (`src/lib/data/viewer.ts`): a única porta é `viewerSource()`, que confere a
   sessão de novo, a participação na org/times (token do servidor) e o que a pessoa lê, repositório
   por repositório (token dela). O resultado é um `ScopedSource`: repositório fora da lista responde
   como inexistente **antes** de tocar na fonte e nos caches compartilhados. O ESLint proíbe
   importar a fonte sem escopo fora de `src/lib/data`.

O cache de acesso é por login e sessão (1 min); falha ao conferir fecha e não fica em cache; um 401
encerra a sessão. A exceção é a área Políticas: a auditoria cobre a org inteira e só admins a veem
(`loadPolicies` confere de novo). `npm run test:e2e` sobe o app compilado com e sem o middleware e
tenta cada rota de `src/app` de várias formas.

A configuração é conferida na subida (`src/instrumentation.ts`): login pela metade, fonte `github`
sem login ou opção de desenvolvimento em produção encerram o processo com o motivo no log.

## Domínio

Hermes é feito para **monorepos**. Hierarquia: **Time → Monorepos → Targets**. Um time quase
sempre tem vários monorepos; cada monorepo tem vários targets (unidades construíveis em `apps/`,
`libs/`, `services/`), que o relatório lista em `plan.targets`. O `produto` do `hermes.yml` é só o
nome de exibição do monorepo.

- **Times:** `ReportSource.listTeams()` devolve os times e a origem (`github`, `file`, `none`)
  com um aviso quando degrada. Nos exemplos, `fixtures/teams.json`. No GitHub, a API de times
  da(s) org(s) dos repositórios configurados (cada time e os repos a que tem acesso; só os
  monorepos configurados contam). Sem permissão (403), org sem times ou nenhum time cobrindo os
  monorepos: reserva em `HERMES_PORTAL_TEAMS_FILE` e o motivo aparece na interface; nunca é erro
  de página. Cache de 5 min.
- **Saúde** (Saudável/Degradado/Desconhecido): veredito da última execução do monorepo; para um
  target, os gates dele na última execução em que entrou no plano.
- **Sincronia** por ambiente: sincronizado, promoção pendente (PR aberto ou digest diferente
  do ambiente anterior) ou sem dados (nenhum overlay com digest).
- **Digest por ambiente de um target:** lido de
  `infra/kubernetes/kustomize/<target>/overlays/<ambiente>/kustomization.yaml` (`images[].digest`),
  como o engine grava na promoção.
- **Árvore do plano** (`features/tree/layout.ts`, função pura): colunas = execução + waves +
  fora do plano; arestas de dependência vêm de "depende de X" nos motivos (`--why`); sem isso,
  seguem a ordem das waves. Gates ficam pendurados abaixo do dono.

## Segurança e modo desenvolvimento

- **Gates de cadeia de suprimentos** (`lib/security.ts`, puro): `vulnerability`, `sca`, `sbom` e
  `signature` resumidos por execução (o pior resultado entre repositório e targets, achados
  juntos), comparados com o que o **nível de segurança** do `hermes.yml` atual
  (`seguranca.nivel`: wood → bronze → silver → gold) exige, pela mesma matriz do engine
  (`domain/levels.py`). Aparece no topo da aba Gates de execuções e PRs; o nível também aparece
  no cabeçalho do monorepo.
- **SBOM:** o GitHubSource lista também os artefatos `hermes-sbom` e liga cada execução ao link
  de download do seu artefato (CycloneDX). Expirado ou ausente: a interface diz.
- **Modo desenvolvimento:** `governanca.modo_dev.expira` do `hermes-org.yml` (repositório
  `HERMES_PORTAL_ORG_REPO`) vira uma faixa global "Modo desenvolvimento da organização ativo até
  <data>" com a mesma regra do engine (ativo só até a data e por no máximo 90 dias; expirado =
  DEV002, longo demais = DEV003, ambos ignorados). Cada repo também pode ter o próprio
  (`modo_dev` no `hermes.yml`, ADR 0022 do engine), que só vale se a org permitir
  (`governanca.modo_dev_no_repo: true`; sem permissão = DEV004). O da org vale primeiro. O
  cabeçalho do monorepo e a lista de monorepos mostram a pílula "modo desenvolvimento até
  <data>" ou, se o bloco é ignorado, uma nota discreta com o motivo
  (`src/features/governance/dev-mode.ts`, função pura testada). Cada execução mostra os avisos
  DEV001 a DEV004 que o engine gravou no relatório.

### Campos do relatório v0.12 (opcionais)

Relatórios antigos não têm estes campos e o portal mantém o comportamento anterior:

- `security` (`level`, `mode`): nível e modo **aplicados na execução**. A aba Gates compara com
  eles; sem o campo, compara com o `hermes.yml` atual e diz isso.
- `sbom` (`artifact`, `path`): `null` = a execução não gerou SBOM (a interface diz); presente,
  o link do artefato mostra o caminho do arquivo.
- `smoke` (`target`, `environment`, `ok`, `detail`): gravado pelo push que mergeou a promoção.
  A célula do ambiente mostra "passou"/"falhou" (com o detalhe) no lugar de "on/off".
- `delivery`: ações do `hermes promote` naquele commit, no resumo da execução.

## Visual

- Design tokens em `src/styles/tokens.css` (espaço 4px, escala tipográfica 1.2, raios, sombras,
  movimento, cores de status no padrão do Argo CD) e temas claro/escuro (`data-theme`).
- Primitivas em `src/components/ui/` (Button, StatusPill, Panel, Tabs, Table, EmptyState,
  Skeleton, Tooltip, CopyText, StatCard, Facet) reutilizadas por todas as features.
- Navegação: tudo é característica de um monorepo. A barra lateral mostra "Monorepos" e, dentro
  de um monorepo, as seções dele (rotas `/monorepos/<repo>/<seção>`, espelhadas em abas com
  contagem no cabeçalho). URLs e migalhas ficam em `src/lib/routes.ts` e
  `src/components/shell/nav.ts`; links antigos (`?aba=` e as páginas globais) redirecionam.
- Abas e filtros são links (rotas, `?aba=` na execução e no PR, `?time=`…): funcionam sem
  JavaScript e entram no histórico.
- Estados: `Suspense` nas páginas do monorepo e na lista de monorepos dão o esqueleto enquanto os dados chegam (não há `loading.tsx` na raiz
  para que monorepo, target, PR ou execução inexistente responda 404 antes do streaming);
  `app/error.tsx` cobre falha da fonte; falhas parciais (overlays/PRs, times, `hermes.yml`,
  modo dev) viram avisos na própria página, sem derrubar o resto; listas vazias usam
  `EmptyState` com o que fazer.
- Acessibilidade: cor nunca é a única pista (pílulas com ícone e texto), áreas de tabela
  roláveis são focáveis e nomeadas, cabeçalhos de linha (`th scope="row"`), links que abrem o
  GitHub avisam "nova aba" para leitores de tela, contraste AA nos avisos em claro e escuro.
- Responsivo: em telas estreitas os cartões de ambiente empilham e as tabelas rolam dentro do
  painel, sem rolagem lateral da página.
- Pacote de marca: veja [marca.md](marca.md).

## Disparo da promoção

A exceção ao "só lê". O portal nunca escreve no Git nem aprova: só pede ao Hermes que abra o PR.

```
 botão Promover ─► confirmação (?promover=<amb>&alvo=<target>, renderizada no servidor)
        │  motivo + token CSRF
        ▼
 Server Action (features/promotion/actions.ts)
        │  CSRF (double submit) · entradas validadas · destino recalculado (pode receber?)
        ▼
 lib/data/dispatch.ts ── escolhe o token: o da sessão (OAuth) ou HERMES_PORTAL_DISPATCH_TOKEN
        ▼                 (nunca HERMES_PORTAL_TOKEN)
 lib/github/promote.ts ── POST …/actions/workflows/hermes-promover.yml/dispatches
        │                 { ref: <branch padrão>, inputs: { ambiente, target, motivo } }
        ▼
 volta com ?promocao=ok&execucao=<id> (link da execução) ou ?promocao=<erro> (mensagem amigável)
```

- **Versões por ambiente** (`features/promotion/matrix.ts`, puro): matriz target × ambiente com a
  versão, o digest curto e quando/por qual PR entrou. A versão vem de `hermes-origem.yaml`
  (`versao`) ou do artefato do build. Rótulos: `v1.4.0` (liberada, em produção), `v1.5.0` (build),
  `v1.5.0-rc.2` ou `rc.2` (o digest está numa candidata ainda não liberada) e "sem versão" (engine
  antigo; vale o digest).
- **Pode receber** (`features/promotion/eligibility.ts`, puro): para cada ambiente com
  `promove_de`, os targets cujo digest na origem difere do destino (de → para). Estado, nesta
  ordem: congelado (`ciclo.entrega.pausar`, sem botão), PR aberto (promoção ou candidata para o
  destino: mostra o PR no lugar do botão), em dia, pode receber. Produção (`producao: true`)
  recebe uma **candidata**, e a interface diz isso.
- **Workflow:** `ReportSource.getPromoteWorkflow` (leitura, cache de 60 s) confere se o
  `hermes-promover.yml` existe; nos exemplos, `fixtures/<monorepo>/workflows.json`. Ausente:
  "atualize o engine" e nenhum botão.
- **Quem dispara:** com OAuth (`/auth/login` → GitHub → `/auth/callback`), o token de quem clicou,
  guardado num cookie httpOnly `SameSite=Lax` cifrado com AES-256-GCM (chave HKDF de
  `HERMES_PORTAL_SESSION_SECRET`, 8 h); o `state` do OAuth vai cifrado em outro cookie (10 min).
  Sem OAuth, o token de desenvolvimento (faixa de aviso; recusado em produção). Sem nenhum, o botão vira link para o
  "Run workflow" do GitHub. Com fixtures, o disparo é simulado.
- **CSRF:** o middleware garante o cookie `hermes_csrf`; cada formulário leva o mesmo valor
  escondido e a action compara em tempo constante. As Server Actions do Next também conferem a
  origem.
- **Erros:** 401 (sessão expirou), 403 (sem escrita no repositório), 404 (workflow ausente ou sem
  acesso) e 422 (workflow desatualizado) viram mensagens em pt-BR.
- **Depois do pedido:** o portal procura a execução recém-criada (até ~4 s) e mostra o link; sem
  ela, o link da lista de execuções do workflow. O PR aparece em "PRs de promoção pendentes"
  quando o cache de 60 s vencer.

## Pedido de repositório novo

A segunda exceção ao "só lê": abrir a issue do pedido. Qualquer membro da org pede (abrir issue no
`.github` não exige escrita, ao contrário de disparar um workflow); o repositório só nasce depois
do aceite de um admin da plataforma, na própria issue (`HERMES_PORTAL_ORG_REPO`, o `.github`).

````
 Criar monorepo / Criar single repo (/novo/monorepo, /novo/single)
        │  wizard de 5 passos; estado na URL (?passo=N&spec=<base64url>), cada botão é um GET
        ▼  (funciona sem JavaScript; com JavaScript, prévias ao vivo do nome, do ID e da pasta)
 features/new-repo/{spec,validate,draft,wizard}.ts ── puros: validação por passo, navegação
        │  "Pedir criação" (Server Action, features/new-repo/actions.ts)
        ▼  CSRF · rascunho revalidado · nome já usado (repositório ou pedido aberto) recusado
 lib/data/new-repo.ts ── token da sessão (nunca o de leitura) · pedido_por = login da sessão ·
        │                 Ajv contra contracts/hermes-novo.schema.json · corpo ≤ 60 KB · limite por
        ▼                 pessoa · log repo.requested
 lib/github/new-repo.ts ── POST {org}/.github/issues
        │                  { title: "hermes: criar <nome>", labels: ["hermes-novo-repo"],
        │                    body: resumo + ```json <pedido> ``` }  (sem triagem: sem a etiqueta)
        ▼
 /novo/pedidos/<n> ── o pedido; o workflow hermes-novo-repo põe a etiqueta e publica o plano
````

- **Na issue:** o workflow `hermes-novo-repo` do `.github` (do engine, ADR 0038) reconhece o pedido
  pela etiqueta ou pelo título, troca `pedido_por` pelo autor da issue, publica o plano (ou o erro,
  com `invalido`) e trata `/aprovar` e `/recusar <motivo>` de um admin; quem pediu não aprova.

- **Rastreio:** `ReportSource.listRepoRequests()`/`getRepoRequest(n)` leem as issues com a
  etiqueta `hermes-novo-repo` (token de leitura; cache de 15 s). Estado pelas etiquetas:
  `recusado` (ou fechada sem `pronto`) → Recusado; `pronto` → Pronto; `aprovado`/`criando` →
  Criando; `invalido` → Pedido inválido; senão Aguardando aceite. O detalhe também abre uma issue
  `hermes: criar <nome>` que ainda não tem a etiqueta (logo depois do envio). O spec vem do primeiro bloco ` ```json ` do corpo da issue; a
  linha do tempo, dos eventos de etiqueta. Quem não lê o repositório da org não vê pedido algum.
- **Contrato:** `contracts/hermes-novo.schema.json` é o mesmo do `hermes novo --spec` do engine.
  O wizard espelha o schema em funções puras (mensagens por campo) e o servidor confere o spec
  final com o Ajv antes do disparo.
- **Lista de repositórios:** o portal mostra os repositórios de `governanca.repositorios` do
  `hermes-org.yml` (cache de 5 min) mais os de `HERMES_PORTAL_REPOS` (opcional). Quando o Hermes
  acrescenta o repositório novo à lista, ele aparece no portal sem mudar a configuração; cada
  pessoa continua vendo só o que ela lê no GitHub.

## Como os dados são derivados

- **Entrega (o que está em cada ambiente e por quê)** — `features/delivery/derive.ts`, puro:
  - ambientes e ordem vêm de `ciclo.ambientes` do `hermes.yml` (com `smoke`, `producao`,
    `automatico` e `entrega.pausar` = congelado); sem `hermes.yml`, `dev → homolog → prod` e os
    ambientes extras que aparecem nos overlays;
  - **digest** de cada overlay pela Contents API (árvore do branch padrão para achar os overlays);
  - **build:** a execução de `push` cujo relatório lista aquele digest em `artifacts` (se o
    artefato expirou ou está fora da janela lida, "execução não encontrada");
  - **chegou por:** o último commit que mexeu no overlay; o número do PR vem do `(#N)` do
    squash (ou da API de PRs do commit). O PR diz se foi promoção ou rollback (título
    `hermes: promover <env> (<sha7>)` / `hermes: rollback …`), quem fez merge e quem aprovou:
    revisões APPROVED e a etiqueta `hermes:aprovado` (quem a colocou e não a tirou depois, como
    o engine conta);
  - **origem:** `hermes-origem.yaml` ao lado do kustomization (engine v0.12+: alvo, imagem,
    digest, commit e execução do build, assinada) é a fonte primária do build; sem ele, a busca
    nos relatórios;
  - **candidatas (UAT, ADR 0012):** manifestos `infra/releases/candidata-<N>.yaml` e registros
    `infra/releases/aceite-candidata-<N>.yaml` do branch padrão (as 20 mais recentes), cada um
    com o PR de onde veio (último commit no arquivo); o manifesto de um PR de candidata aberto é
    lido da branch do PR. PRs `hermes: candidata N para <env> (<sha7>)` são do tipo `candidate`;
    `aceite` do ambiente de produção diz quem aceita (vazio = `aprovadores`);
  - **assinatura:** `artifacts[].signed` do relatório do build (cosign keyless, engine
    v0.10+); sem build conhecido, "assinatura desconhecida";
  - **smoke** de um target num ambiente: `smoke: true` no ambiente e o target em `alvos.smoke`.

- **Candidatas** (`features/releases/candidates.ts`, puro): uma linha por PR de candidata (o
  número só fica fixo depois do merge) mais manifestos sem PR conhecido. Estado: aguardando
  aceite (PR aberto), aceita (mergeada, PR de produção ainda não entrou), em prod (registro de
  aceite gravado e os digests do manifesto são os atuais do ambiente de destino), liberada
  (esteve em prod, já substituída), substituída (fechada com uma candidata mais nova para o
  mesmo ambiente) ou reprovada (fechada sem merge). "Aceita por" vem do registro de aceite;
  antes dele, de quem aprovou o PR. Cada célula de produção aponta a candidata aceita que
  levou aquele digest; o fluxo de ambientes mostra o passo "candidata → prod" antes da
  produção; o PR de candidata aberto entra nos pendentes com o checklist do aceite (ACE001:
  APPROVED de quem está em `aceite`, ou `aprovadores`; o autor não conta; etiqueta no modo dev).
- **PRs de promoção pendentes** (`features/delivery/requirements.ts`, puro): para cada PR
  aberto do Hermes, o que falta, na ordem do engine: `Hermes CI` (status do commit; com jobs do
  workflow rodando, "rodando"), rascunho, aprovação de produção (revisão APPROVED de um
  aprovador que não seja o autor; no modo dev ativo, o autor e a etiqueta `hermes:aprovado`
  também valem), ambiente congelado, conflito/desatualizado e, por fim, o merge (ou auto-merge
  em ambiente `automatico`). Os targets que o PR leva vêm dos arquivos de overlay alterados.

  O GitHub só é detalhado (aprovações, quem fez merge, CI) para PRs abertos, os que explicam um
  overlay atual, o último de cada ambiente e os rollbacks recentes. Overlays e PRs ficam 60 s em
  cache por processo; o modo dev (`hermes-org.yml`), 5 min.

- **PR explicado:** a execução mais recente do PR; alvos com `reasons` (o `--why` do engine),
  waves, gates (problemas primeiro) e todos os achados com o campo `fix` ("como corrigir").
- **Linha do tempo:** waves em ordem, cada alvo com o `cache` (`reused`/`executed`) e seus gates.

O GitHubSource lista artefatos `hermes-report` não expirados, baixa o zip, extrai
`hermes-report.json`, valida contra o schema (relatórios inválidos são ignorados, com o motivo no log)
e busca o número do PR na execução do workflow. Artefatos são imutáveis e ficam em cache no
processo.

## Regras de código

- TypeScript `strict`, ESLint (com `max-lines` 300 e complexidade 10), Prettier.
- Arquivos pequenos: `guard:size` avisa acima de 300 linhas e falha acima de 500.
- Identificadores em inglês; textos da interface e docs em pt-BR.
- Repositório público: termos proibidos vêm do secret `HERMES_FORBIDDEN_LITERALS` (ou do arquivo
  local ignorado `.hermes-forbidden`) e são verificados por `guard:literals`.
- Cada `run:` do workflow é uma única chamada (`guard:workflows`).
