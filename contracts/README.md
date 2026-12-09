# Contratos

`hermes-report.schema.json` é uma cópia fiel do schema publicado pelo `hermes-engine` na tag
**`hermes/v0.45.0`** (`schemas/hermes-report.schema.json`, gerado a partir de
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
"Criar single repo" põe no bloco ```json da issue de pedido no `.github`). É uma cópia fiel de
`schemas/hermes-novo.schema.json` da mesma tag **`hermes/v0.45.0`** do `hermes-engine`, atualizada
pelo mesmo processo acima:

```bash
git -C ../hermes-engine show hermes/vX.Y.Z:schemas/hermes-novo.schema.json \
  > contracts/hermes-novo.schema.json
npm run contracts:generate
```

O título do schema é texto para gente; o tipo raiz gerado se chama `HermesNovoSpec` (ver
`scripts/contracts.ts`). As regras entre campos que o engine confere no modelo e o schema não
expressa (single repo com exatamente 1 target, Angular sem banco, IDs de target únicos, nome que é
target e bounded context na mesma categoria) ficam em `src/lib/contracts/validate-novo.ts` (servidor)
e `src/features/new-repo/validate.ts` (passo a passo no wizard). Repositório novo não oferece o
nível `wood`.

## Nomes das regras e dos gates (`hermes-rules.json`)

`hermes-rules.json` é o nome curto de cada regra (`RULE_TITLE`, em
`src/hermes/domain/rule_titles.py`) e o rótulo de cada gate (`GATE_LABEL`, em
`src/hermes/domain/gate_jobs.py`), copiados da tag do engine indicada em `engine_tag`. O portal
mostra `TBD001 · branch longa` com link para `<HERMES_PORTAL_DOCS_URL>/referencia/regras/#tbd001`,
o mesmo texto do comentário do PR. Não edite à mão; para atualizar:

```bash
npm run contracts:rules -- ../hermes-engine hermes/vX.Y.Z
```
