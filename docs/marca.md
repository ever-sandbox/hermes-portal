# Pacote de marca

O portal não traz identidade corporativa. Cores, fontes, logos e textos de marca vêm de um
**pacote** escolhido no build por `HERMES_BRAND_DIR` (padrão: `brand/default/`, neutro).
`npm run brand` (roda antes de `dev` e `build`) valida o pacote, confere os arquivos e publica
em `public/brand/` (ignorado pelo git) o `brand.css` e o `manifest.json`.

> Repositório público: pacotes corporativos (nome da empresa, logos, fontes com licença
> comercial, vídeos) ficam **fora** do repo. `guard:brand` reprova fontes, vídeos, `public/brand/`
> e qualquer pacote além de `brand/default/`; `.gitignore` também os bloqueia.

## Formato

```
meu-pacote/
├── brand.json
├── logos/…   (onDark, onLight, mark, organization)
├── favicon.svg
├── fonts/…   (opcional)
└── media/…   (opcional: backgroundVideo, accentGraphic)
```

`brand.json` valida contra [`brand/brand.schema.json`](../brand/brand.schema.json):

| Campo                      | Uso                                                                     |
| -------------------------- | ----------------------------------------------------------------------- |
| `name`, `tagline`          | Nome do portal (título, rodapé) e subtítulo                             |
| `organization`             | Nome da organização exibido na barra lateral (`null` no pacote neutro)  |
| `logos.onDark` / `onLight` | Logo para fundo escuro (barra lateral) e claro                          |
| `logos.mark`               | Ícone da barra lateral recolhida                                        |
| `logos.organization`       | Logo da organização (opcional)                                          |
| `favicon`                  | Ícone da aba                                                            |
| `fonts[]`                  | `@font-face` (`family`, `file`, `weight`, `style`)                      |
| `backgroundVideo`          | Vídeo mudo em loop atrás da faixa da visão geral (opcional)             |
| `accentGraphic`            | Grafismo decorativo no rodapé da barra lateral (opcional)               |
| `tokens.base/light/dark`   | Variáveis CSS (nome sem `--`) de `src/styles/tokens.css` a sobrescrever |

Caminhos são relativos ao pacote (sem `..`); valores de token não aceitam `;`, chaves nem `<`.

Exemplo de tokens:

```json
{
  "base": { "font-sans": "\"Minha Fonte\", system-ui, sans-serif", "brand-rule-width": "3px" },
  "light": { "accent": "#0b5cad", "sidebar-bg": "#101828", "brand-rule": "#0b5cad" },
  "dark": { "accent": "#7cb6f2" }
}
```

Para trocar a marca de um servidor já construído, rode `npm run brand` com o novo
`HERMES_BRAND_DIR` e reinicie o processo (o manifesto é lido na inicialização).
