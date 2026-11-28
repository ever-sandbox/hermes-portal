# hermes-portal

Portal **somente leitura** do Hermes. Mostra o que está nos relatórios `hermes-report.json`
publicados pelo engine e os dados do GitHub (releases e implantações). Não age fora do Git: não
aprova, não promove e não dispara nada.

| Página                 | O que mostra                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `/`                    | Produtos (repositórios) e o veredito da execução mais recente                         |
| `/<produto>`           | Fluxo de ambientes (commit e digest em cada um, promoções pendentes), PRs e execuções |
| `/<produto>/pr/<n>`    | PR explicado: alvos selecionados e por quê, waves, gates e "como corrigir"            |
| `/<produto>/runs/<id>` | Linha do tempo da execução: waves, alvos, cache reaproveitado × executado             |
| `/<produto>/releases`  | Releases do GitHub (candidatas e liberadas)                                           |

## Rodar localmente (com exemplos)

Requer Node 18.18+ (o CI usa Node 22).

```bash
npm ci
npm run dev          # http://localhost:3000, lê os exemplos de fixtures/
```

Os exemplos usam a org fictícia `acme` e validam contra o schema (`npm test`).

## Variáveis de ambiente

| Variável                     | Padrão       | Uso                                                                                         |
| ---------------------------- | ------------ | ------------------------------------------------------------------------------------------- |
| `HERMES_PORTAL_SOURCE`       | `fixtures`   | `fixtures` (exemplos locais) ou `github`                                                    |
| `HERMES_PORTAL_FIXTURES_DIR` | `./fixtures` | Diretório dos exemplos                                                                      |
| `HERMES_PORTAL_TOKEN`        | —            | Token do GitHub **somente leitura** (Actions, Contents, Deployments: read). Só com `github` |
| `HERMES_PORTAL_REPOS`        | —            | Repositórios `<owner>/<nome>` separados por vírgula. Só com `github`                        |

O token só é lido no servidor; o navegador nunca fala com a API do GitHub.

## Qualidade

```bash
npm run lint && npm run format:check
npm run typecheck && npm run contracts:check
npm test
npm run build
npm run guard:size && npm run guard:workflows && npm run guard:literals
```

O check exigido no GitHub é `Hermes CI`, que só passa se todos os jobs passarem.

## Contrato

Os tipos de `src/lib/contracts/generated/` são gerados de `contracts/hermes-report.schema.json`
(cópia do schema do `hermes-engine`, veja `contracts/README.md`) com `npm run contracts:generate`.
Um teste reprova se os tipos estiverem desatualizados.

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md).
