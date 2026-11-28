# Contratos

`hermes-report.schema.json` é uma cópia fiel do schema publicado pelo `hermes-engine` na tag
**`hermes/v0.4.0-rc.2`** (`schemas/hermes-report.schema.json`, gerado a partir de
`src/hermes/contracts/report.py`). Não edite à mão.

Para atualizar:

1. Copie o schema da nova tag do engine para este diretório e atualize a tag acima e em
   `ENGINE_TAG` (`src/lib/contracts/engine-tag.ts`).
2. Rode `npm run contracts:generate`.
3. Ajuste fixtures e testes (`npm test` valida tudo contra o schema).
