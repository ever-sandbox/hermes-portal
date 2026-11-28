import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  brandFiles,
  renderBrandCss,
  toManifest,
  validateBrand,
  type BrandPack,
} from "@/lib/brand/brand";

const pack = (): BrandPack => JSON.parse(readFileSync("brand/default/brand.json", "utf-8"));

describe("pacote de marca", () => {
  it("o pacote neutro do repo valida contra o schema", () => {
    const result = validateBrand(pack());
    expect(result.ok ? [] : result.errors).toEqual([]);
  });

  it("todo arquivo referenciado pelo pacote neutro existe", () => {
    for (const file of brandFiles(pack())) {
      expect(() => readFileSync(`brand/default/${file}`), file).not.toThrow();
    }
  });

  it("rejeita caminhos que escapam do pacote e valores CSS perigosos", () => {
    const base = pack();
    expect(validateBrand({ ...base, favicon: "../segredo.svg" }).ok).toBe(false);
    expect(validateBrand({ ...base, favicon: "/etc/passwd" }).ok).toBe(false);
    expect(validateBrand({ ...base, tokens: { base: { accent: "red; } body {" } } }).ok).toBe(
      false,
    );
    expect(validateBrand({ ...base, tokens: { base: { "Bad Name": "red" } } }).ok).toBe(false);
    expect(validateBrand({ ...base, extra: true }).ok).toBe(false);
  });

  it("gera CSS com fontes e tokens por tema, mais específico que o padrão", () => {
    const css = renderBrandCss({
      ...pack(),
      fonts: [{ family: "Marca", file: "fonts/marca.woff2", weight: 700 }],
      tokens: { base: { "font-sans": '"Marca", sans-serif' }, dark: { accent: "#ff8800" } },
    });
    expect(css).toContain('src: url("/brand/fonts/marca.woff2") format("woff2")');
    expect(css).toContain("font-weight: 700");
    expect(css).toContain(':root:root {\n  --font-sans: "Marca", sans-serif;\n}');
    expect(css).toContain(':root:root[data-theme="dark"] {\n  --accent: #ff8800;\n}');
    expect(css).not.toContain('[data-theme="light"]');
  });

  it("manifesto expõe URLs públicas e deixa vazios os espaços opcionais", () => {
    const manifest = toManifest(pack());
    expect(manifest.logos.onDark).toBe("/brand/logo-on-dark.svg");
    expect(manifest.organization).toBeNull();
    expect(manifest.backgroundVideo).toBeNull();
    expect(manifest.accentGraphic).toBeNull();
    expect(brandFiles({ ...pack(), backgroundVideo: "media/fundo.mp4" })).toContain(
      "media/fundo.mp4",
    );
  });
});

describe("guard:brand", () => {
  it("só o pacote neutro pode ser versionado", async () => {
    const { brandViolations } = await import("../scripts/lib/brand-guard");
    expect(
      brandViolations([
        "brand/brand.schema.json",
        "brand/default/brand.json",
        "brand/default/mark.svg",
        "src/app/page.tsx",
      ]),
    ).toEqual([]);
    expect(
      brandViolations([
        "brand/corporate/brand.json",
        "public/brand/brand.css",
        "assets/Fonte-Bold.woff2",
        "media/fundo.mp4",
      ]),
    ).toHaveLength(4);
  });
});
