import { describe, expect, it } from "vitest";
import { deriveDelivery } from "@/features/delivery/derive";
import { loadSecurityContext } from "@/features/security/load";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const source = new FixtureSource("fixtures");

describe("relatório v0.12 (com reserva para os antigos)", () => {
  it("smoke gravado no push que mergeou a promoção", async () => {
    const view = deriveDelivery(
      await source.listRuns("loja-web"),
      await source.getDelivery("loja-web"),
    );
    const [checkout, vitrine] = view.environments[0]?.cells ?? [];
    expect(checkout?.smokeResult).toMatchObject({ ok: true, environment: "dev" });
    expect(vitrine?.smokeResult).toBeNull();
    expect(view.environments[1]?.cells[0]?.smokeResult).toBeNull();
  });

  it("nível e SBOM: do relatório quando há, senão do hermes.yml", async () => {
    const v012 = await source.getRun("loja-web", "9004");
    expect(await loadSecurityContext(v012!)).toMatchObject({
      level: "silver",
      mode: "block",
      levelSource: "report",
      sbomPath: null,
    });
    const gold = await source.getRun("frota", "5103");
    expect(await loadSecurityContext(gold!)).toMatchObject({
      level: "gold",
      sbomPath: "hermes-sbom.cdx.json",
    });
    const old = await source.getRun("loja-web", "9003");
    expect(await loadSecurityContext(old!)).toMatchObject({
      level: "silver",
      levelSource: "config",
      sbomPath: undefined,
    });
  });

  it("ações de entrega gravadas pelo hermes promote", async () => {
    const run = await source.getRun("loja-web", "9004");
    expect(run?.report.delivery).toContain(
      "PR #46 aberto: https://github.com/acme/loja-web/pull/46",
    );
    expect((await source.getRun("loja-web", "9003"))?.report.delivery).toBeUndefined();
  });
});
