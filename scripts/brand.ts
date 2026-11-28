/**
 * npm run brand — publica o pacote de marca em `public/brand/` (ignorado pelo git).
 *
 * Pacote: `HERMES_BRAND_DIR` (fora do repo, para identidades corporativas) ou o neutro
 * `brand/default/`. Valida o brand.json, confere os arquivos, copia e gera brand.css e
 * manifest.json. Nunca imprime o conteúdo do pacote.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { brandFiles, renderBrandCss, toManifest, validateBrand } from "../src/lib/brand/brand";

const DEFAULT_DIR = "brand/default";
const OUT_DIR = join("public", "brand");

function fail(message: string): never {
  process.stderr.write(`ERRO brand: ${message}\n`);
  process.exit(1);
}

const custom = process.env.HERMES_BRAND_DIR?.trim();
const packDir = resolve(custom || DEFAULT_DIR);
const manifestPath = join(packDir, "brand.json");
if (!existsSync(manifestPath))
  fail(`brand.json não encontrado em ${custom ? "HERMES_BRAND_DIR" : DEFAULT_DIR}`);

const result = validateBrand(JSON.parse(readFileSync(manifestPath, "utf-8")));
if (!result.ok) fail(`brand.json inválido: ${result.errors.join("; ")}`);
const brand = result.brand;

const files = brandFiles(brand);
const missing = files.filter((file) => !existsSync(join(packDir, file)));
if (missing.length > 0) fail(`arquivos ausentes no pacote: ${missing.join(", ")}`);

rmSync(OUT_DIR, { recursive: true, force: true });
for (const file of files) {
  const target = join(OUT_DIR, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(packDir, file), target);
}
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "brand.css"), renderBrandCss(brand));
writeFileSync(join(OUT_DIR, "manifest.json"), `${JSON.stringify(toManifest(brand), null, 2)}\n`);

const origin = custom ? "HERMES_BRAND_DIR" : DEFAULT_DIR;
process.stdout.write(
  `brand: pacote de ${origin} publicado em ${OUT_DIR} (${files.length} arquivos)\n`,
);
