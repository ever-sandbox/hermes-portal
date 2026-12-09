# Contratos

`hermes-report.schema.json` é uma cópia fiel do schema publicado pelo `hermes-engine` na tag
**`hermes/v0.38.2`** (`schemas/hermes-report.schema.json`, gerado a partir de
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

## Pedido de repositório (`hermes-novo.schema.json`)

`hermes-novo.schema.json` é o contrato do `hermes novo --spec` (o que o wizard "Criar monorepo" /
"Criar single repo" põe no bloco ```json da issue de pedido no `.github`). **Provisório:** foi escrito aqui a partir do
contrato combinado com o engine, antes da publicação; será trocado pela cópia fiel de
`schemas/hermes-novo.schema.json` da tag **`hermes/v0.43.0`** do `hermes-engine`, pelo mesmo
processo acima:

```bash
git -C ../hermes-engine show hermes/v0.43.0:schemas/hermes-novo.schema.json \
  > contracts/hermes-novo.schema.json
npm run contracts:generate
```

O Ajv roda em modo estrito: `if`/`then` precisam declarar `type`. As regras que um schema não
expressa (IDs de target únicos) ficam em `src/features/new-repo/validate.ts`.
