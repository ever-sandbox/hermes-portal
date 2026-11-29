# hermes-portal

Portal do Hermes. **Só lê, exceto disparar a promoção, que só abre PR.** Mostra o que está nos
relatórios `hermes-report.json` publicados pelo engine e, do GitHub, o `hermes.yml`, a versão e o
digest de cada overlay GitOps, os PRs de promoção e rollback, as candidatas (UAT) e as releases. A
única ação é pedir ao Hermes que abra um PR de promoção; aprovação, gates e merge continuam no PR.

Hierarquia: **Time → Monorepos → Targets**.

| Quero...                                                              | Leia                          |
| --------------------------------------------------------------------- | ----------------------------- |
| Entender fontes de dados, pastas, domínio e como cada tela é derivada | [Arquitetura](arquitetura.md) |
| Trocar a identidade visual sem versionar marca corporativa            | [Pacote de marca](marca.md)   |

## Rodar localmente

```bash
npm ci
npm run dev          # http://localhost:3000, lê os exemplos de fixtures/ (org fictícia acme)
```

Para ler dados reais, use `HERMES_PORTAL_SOURCE=github` com um token **somente leitura**. O botão
Promover usa outro token (o de quem entrou com GitHub, ou um de desenvolvimento). As variáveis
estão no `README.md` da raiz do repositório.

A documentação de uso da plataforma inteira (tutorial, guias e explicações) fica no repositório
`hermes-docs`.
