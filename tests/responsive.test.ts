import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Celular (390 px): a página nunca rola para o lado. A medição de `scrollWidth` precisa de um
 * navegador, que o CI do portal não tem; aqui ficam as regras de código que a garantem.
 */

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const css = readFileSync("src/styles/responsive.css", "utf-8");

describe("celular sem rolagem lateral", () => {
  it("toda <table> fica dentro de um .table-wrap (a tabela rola, a página não)", () => {
    const loose = sources("src").flatMap((file) => {
      const lines = readFileSync(file, "utf-8").split("\n");
      return lines.flatMap((line, i) =>
        line.includes("<table") && !lines[i - 1]?.includes('"table-wrap"')
          ? [`${file}:${i + 1}`]
          : [],
      );
    });
    expect(loose).toEqual([]);
  });

  it(".table-wrap prende o que tem position:absolute (senão alarga a página)", () => {
    expect(css).toMatch(/\.table-wrap \{\s*position: relative;/);
  });

  it("abaixo de 640 px a barra lateral vira gaveta e os filtros recolhem", () => {
    const narrow = css.slice(css.indexOf("@media (max-width: 640px)"));
    expect(narrow).toContain(':root[data-drawer="open"] .sidebar');
    expect(narrow).toContain(".menu-button");
    expect(readFileSync("src/components/ui/Facet.tsx", "utf-8")).toContain("<FilterFold");
    expect(readFileSync("src/components/shell/AppShell.tsx", "utf-8")).toContain("<MenuButton");
  });
});
