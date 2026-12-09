import { describe, expect, it } from "vitest";
import { deliveryLine } from "@/features/runs/delivery-lines";

describe("ações de entrega em frases (UX-P1-14)", () => {
  it("PR aberto vira frase com o link do PR", () => {
    expect(deliveryLine("PR #46 aberto: https://github.com/acme/loja-web/pull/46")).toEqual({
      kind: "opened",
      text: "Abriu o PR #46",
      href: "https://github.com/acme/loja-web/pull/46",
      pr: 46,
    });
  });

  it("PR fechado mantém o motivo", () => {
    expect(deliveryLine("PR #12 fechado (substituído pelo hotfix 13)")).toMatchObject({
      kind: "closed",
      text: "Fechou o PR #12 (substituído pelo hotfix 13)",
    });
    expect(deliveryLine("PR #7 fechado").text).toBe("Fechou o PR #7");
  });

  it("smoke diz target e ambiente", () => {
    expect(deliveryLine("smoke checkout-api@dev: HTTP 200 em /health")).toMatchObject({
      kind: "smoke",
      text: "Teste rápido (smoke) de checkout-api em dev: HTTP 200 em /health",
    });
  });

  it("formato desconhecido aparece como veio", () => {
    const line = "candidata-3 congelada: https://github.com/acme/loja/pull/9";
    expect(deliveryLine(line)).toEqual({ kind: "other", text: line, href: null, pr: null });
  });
});
