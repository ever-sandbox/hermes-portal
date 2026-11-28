import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BrandManifest } from "./brand";

/** Usado se `npm run brand` ainda não rodou: só texto, sem imagens. */
export const FALLBACK_BRAND: BrandManifest = {
  name: "Hermes",
  tagline: "portal somente leitura",
  organization: null,
  logos: { onDark: "", onLight: "", mark: "", organization: null },
  favicon: "",
  backgroundVideo: null,
  accentGraphic: null,
};

let cached: BrandManifest | null = null;

/** Marca publicada em `public/brand/manifest.json` (gerado no build pelo pacote escolhido). */
export function getBrand(): BrandManifest {
  if (cached) return cached;
  try {
    const path = join(process.cwd(), "public", "brand", "manifest.json");
    cached = JSON.parse(readFileSync(path, "utf-8")) as BrandManifest;
  } catch {
    cached = FALLBACK_BRAND;
  }
  return cached;
}
