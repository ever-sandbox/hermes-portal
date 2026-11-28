# Contratos

`hermes-report.schema.json` é uma cópia fiel do schema publicado pelo `hermes-engine` na tag
**`hermes/v0.10.0`** (`schemas/hermes-report.schema.json`, gerado a partir de
`src/hermes/contracts/report.py`). Não edite à mão.

Para atualizar:

1. Copie o schema **da tag** (não da cópia de trabalho do engine, que pode ter mudanças ainda
   não publicadas) e atualize a tag acima e em `ENGINE_TAG` (`src/lib/contracts/engine-tag.ts`):

   ```bash
   git -C ../hermes-engine show hermes/vX.Y.Z:schemas/hermes-report.schema.json \
     > contracts/hermes-report.schema.json
   ```

2. Rode `npm run contracts:generate`.
3. Ajuste fixtures e testes (`npm test` valida tudo contra o schema).
