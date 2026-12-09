import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { findLiterals, isLiteralExempt, parseTerms } from "../scripts/lib/literals";
import { checkSizes } from "../scripts/lib/size";
import { statusRequest, verdictFailures } from "../scripts/lib/verdict";
import { checkWorkflow } from "../scripts/lib/workflows";

describe("verdict", () => {
  it("aprova só quando todos os jobs passaram", () => {
    expect(verdictFailures({ lint: { result: "success" }, test: { result: "success" } })).toEqual(
      [],
    );
  });

  it("job pulado, cancelado ou ausente reprova", () => {
    expect(
      verdictFailures({ lint: { result: "skipped" }, test: { result: "cancelled" }, build: {} }),
    ).toEqual(["build: ausente", "lint: skipped", "test: cancelled"]);
  });

  it("sem jobs reprova", () => {
    expect(verdictFailures({})).toHaveLength(1);
  });
});

describe("literals", () => {
  it("normaliza termos e acha sem imprimir o termo", () => {
    const terms = parseTerms(" Foo ,bar\n\nfoo");
    expect(terms).toEqual(["bar", "foo"]);
    expect(
      findLiterals(
        [
          { path: "a.ts", text: "um FOO aqui" },
          { path: "b.ts", text: "ok" },
        ],
        terms,
      ),
    ).toEqual([{ file: "a.ts", count: 1 }]);
  });

  it("isenta só a lista local e o catalog-info.yaml da raiz", () => {
    expect(isLiteralExempt(".hermes-forbidden")).toBe(true);
    expect(isLiteralExempt("catalog-info.yaml")).toBe(true);
    expect(isLiteralExempt(".github/CODEOWNERS")).toBe(true);
    expect(isLiteralExempt("docs/catalog-info.yaml")).toBe(false);
    expect(isLiteralExempt("mkdocs.yml")).toBe(false);
  });
});

describe("workflows", () => {
  it("reprova encadeamento, pipe e multilinha", () => {
    const yml =
      "jobs:\n  a:\n    steps:\n      - run: npm ci && npm test\n      - run: |\n          echo 1\n          echo 2\n      - run: npm test\n";
    expect(checkWorkflow("x.yml", yml)).toHaveLength(2);
  });

  it("o ci.yml do repo segue a regra", async () => {
    const text = await readFile(".github/workflows/ci.yml", "utf-8");
    expect(checkWorkflow("ci.yml", text)).toEqual([]);
  });
});

describe("size", () => {
  it("avisa acima de 300 e falha acima de 500 linhas", () => {
    const lines = (n: number) => Array.from({ length: n }, () => "x").join("\n");
    expect(checkSizes([{ path: "a", text: lines(301) }])[0]?.blocking).toBe(false);
    expect(checkSizes([{ path: "b", text: lines(501) }])[0]?.blocking).toBe(true);
    expect(checkSizes([{ path: "c", text: lines(10) }])).toEqual([]);
  });
});

describe("commit status Hermes CI", () => {
  const env = { GITHUB_REPOSITORY: "acme/hermes-portal", GITHUB_TOKEN: "t" };
  it("só no PR (com o head) e só por https", () => {
    expect(statusRequest(env)).toBeNull();
    expect(statusRequest({ ...env, HERMES_CI_STATUS_SHA: "" })).toBeNull();
    const sha = "a".repeat(40);
    expect(
      statusRequest({ ...env, HERMES_CI_STATUS_SHA: sha, GITHUB_API_URL: "http://x" }),
    ).toBeNull();
    const request = statusRequest({ ...env, HERMES_CI_STATUS_SHA: sha });
    expect(request?.url).toBe(`https://api.github.com/repos/acme/hermes-portal/statuses/${sha}`);
    expect(JSON.parse(String(request?.init.body))).toMatchObject({
      state: "success",
      context: "Hermes CI",
    });
  });
});
