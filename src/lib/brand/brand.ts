/**
 * Pacote de marca ("brand pack"): `brand.json` + arquivos (logos, favicon, fontes, mídia).
 * Funções puras, usadas pelo script `npm run brand` e pelos testes. A identidade de cada
 * empresa vive fora deste repositório e entra só na hora do build (`HERMES_BRAND_DIR`).
 */
import Ajv2020 from "ajv/dist/2020";
import schema from "../../../brand/brand.schema.json";

export type TokenSet = Record<string, string>;

export interface BrandFont {
  family: string;
  file: string;
  weight?: number;
  style?: "normal" | "italic";
}

export interface BrandPack {
  name: string;
  tagline?: string;
  organization?: string | null;
  logos: { onDark: string; onLight: string; mark: string; organization?: string | null };
  favicon: string;
  backgroundVideo?: string | null;
  accentGraphic?: string | null;
  fonts?: BrandFont[];
  tokens: { base?: TokenSet; light?: TokenSet; dark?: TokenSet };
}

/** O que o portal lê em tempo de execução (`public/brand/manifest.json`). URLs já resolvidas. */
export interface BrandManifest {
  name: string;
  tagline: string;
  organization: string | null;
  logos: { onDark: string; onLight: string; mark: string; organization: string | null };
  favicon: string;
  backgroundVideo: string | null;
  accentGraphic: string | null;
}

/** Onde o pacote é publicado dentro de `public/` (ignorado pelo git). */
export const BRAND_URL_PREFIX = "/brand/";

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validator = ajv.compile<BrandPack>(schema);

export type BrandValidation = { ok: true; brand: BrandPack } | { ok: false; errors: string[] };

export function validateBrand(data: unknown): BrandValidation {
  if (validator(data)) return { ok: true, brand: data };
  const errors = (validator.errors ?? []).map(
    (error) => `${error.instancePath || "/"} ${error.message ?? "inválido"}`,
  );
  return { ok: false, errors };
}

/** Todos os arquivos que o pacote referencia (cada um precisa existir e é copiado). */
export function brandFiles(brand: BrandPack): string[] {
  const files = [
    brand.logos.onDark,
    brand.logos.onLight,
    brand.logos.mark,
    brand.logos.organization,
    brand.favicon,
    brand.backgroundVideo,
    brand.accentGraphic,
    ...(brand.fonts ?? []).map((font) => font.file),
  ];
  return [...new Set(files.filter((file): file is string => Boolean(file)))].sort();
}

function url(file: string | null | undefined): string | null {
  return file ? `${BRAND_URL_PREFIX}${file}` : null;
}

export function toManifest(brand: BrandPack): BrandManifest {
  return {
    name: brand.name,
    tagline: brand.tagline ?? "portal somente leitura",
    organization: brand.organization ?? null,
    logos: {
      onDark: `${BRAND_URL_PREFIX}${brand.logos.onDark}`,
      onLight: `${BRAND_URL_PREFIX}${brand.logos.onLight}`,
      mark: `${BRAND_URL_PREFIX}${brand.logos.mark}`,
      organization: url(brand.logos.organization),
    },
    favicon: `${BRAND_URL_PREFIX}${brand.favicon}`,
    backgroundVideo: url(brand.backgroundVideo),
    accentGraphic: url(brand.accentGraphic),
  };
}

function block(selector: string, tokens: TokenSet | undefined): string {
  const entries = Object.entries(tokens ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return "";
  const body = entries.map(([name, value]) => `  --${name}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}\n`;
}

const FONT_FORMAT: Record<string, string> = {
  woff2: "woff2",
  woff: "woff",
  ttf: "truetype",
  otf: "opentype",
};

function fontFace(font: BrandFont): string {
  const ext = font.file.split(".").pop()?.toLowerCase() ?? "";
  const format = FONT_FORMAT[ext] ?? "woff2";
  return [
    "@font-face {",
    `  font-family: "${font.family}";`,
    `  src: url("${BRAND_URL_PREFIX}${font.file}") format("${format}");`,
    `  font-weight: ${font.weight ?? 400};`,
    `  font-style: ${font.style ?? "normal"};`,
    "  font-display: swap;",
    "}\n",
  ].join("\n");
}

/**
 * CSS do pacote. `:root:root` dobra a especificidade para vencer os tokens padrão do portal
 * independentemente da ordem em que as folhas de estilo carregam.
 */
export function renderBrandCss(brand: BrandPack): string {
  return [
    "/* Gerado por `npm run brand`. Não edite: altere o brand.json do pacote. */\n",
    ...(brand.fonts ?? []).map(fontFace),
    block(":root:root", brand.tokens.base),
    block(':root:root[data-theme="light"]', brand.tokens.light),
    block(':root:root[data-theme="dark"]', brand.tokens.dark),
  ]
    .filter(Boolean)
    .join("\n");
}
