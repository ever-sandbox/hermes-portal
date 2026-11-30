import { describe, expect, it } from "vitest";
import { repoDevMode, type DevModeSources } from "@/features/governance/dev-mode";
import type { DevMode } from "@/lib/data/delivery";
import { parseDevMode, parseRepoConfig, parseRepoDevModeAllowed } from "@/lib/data/parse-delivery";
import { DEV_MODE_RULES } from "@/lib/security";

const TODAY = "2026-11-30";
const dev = (expires: string, selfApproval = true): DevMode => ({
  expires,
  reason: null,
  selfApproval,
});
const sources = (patch: Partial<DevModeSources>): DevModeSources => ({
  org: null,
  repo: null,
  repoAllowed: false,
  ...patch,
});
const kind = (patch: Partial<DevModeSources>) => repoDevMode(sources(patch), TODAY);

describe("modo desenvolvimento no repositório (ADR 0022 do engine)", () => {
  it("lê modo_dev do hermes.yml e a permissão da org", () => {
    const config = parseRepoConfig(
      "version: 2\nmodo_dev:\n  expira: 2027-02-28\n  motivo: projeto novo\n  autoaprovacao: false",
    );
    expect(config.devMode).toEqual({
      expires: "2027-02-28",
      reason: "projeto novo",
      selfApproval: false,
    });
    expect(parseRepoConfig("version: 2").devMode).toBeNull();
    expect(parseRepoDevModeAllowed("governanca:\n  modo_dev_no_repo: true")).toBe(true);
    expect(parseRepoDevModeAllowed("governanca:\n  modo_dev_no_repo: 'true'")).toBe(false);
    expect(parseRepoDevModeAllowed("governanca: {}")).toBe(false);
    // O modo_dev do repo não confunde a leitura do da org.
    expect(parseDevMode("modo_dev:\n  expira: 2027-02-28")).toBeNull();
  });

  it("sem bloco no repo, só a org decide", () => {
    expect(kind({})).toMatchObject({ kind: "none", rule: null, effective: false });
    expect(kind({ org: dev("2026-12-31") })).toMatchObject({ kind: "none", effective: true });
  });

  it("modo da org ativo vale primeiro", () => {
    const state = kind({ org: dev("2026-12-31"), repo: dev("2027-01-31") });
    expect(state).toMatchObject({ kind: "org", rule: null, effective: true });
  });

  it("sem permissão da org, ignora com DEV004", () => {
    const state = kind({ repo: dev("2027-01-31") });
    expect(state).toMatchObject({ kind: "not-allowed", rule: "DEV004", effective: false });
    // Org com modo expirado não liga nada, e o do repo continua dependendo da permissão.
    expect(kind({ org: dev("2026-01-01"), repo: dev("2027-01-31") }).rule).toBe("DEV004");
  });

  it("com permissão: ativo até 90 dias, expirado (DEV002) ou longo demais (DEV003)", () => {
    const allowed = { repoAllowed: true };
    expect(kind({ ...allowed, repo: dev("2027-02-28") })).toMatchObject({
      kind: "active",
      rule: "DEV001",
      effective: true,
    });
    expect(kind({ ...allowed, repo: dev(TODAY) }).kind).toBe("active");
    expect(kind({ ...allowed, repo: dev("2026-11-29") })).toMatchObject({
      kind: "expired",
      rule: "DEV002",
      effective: false,
    });
    expect(kind({ ...allowed, repo: dev("2027-03-01") })).toMatchObject({
      kind: "too-long",
      rule: "DEV003",
      effective: false,
    });
  });

  it("autoaprovacao: false conta como não declarado", () => {
    expect(kind({ repoAllowed: true, repo: dev("2027-01-31", false) }).kind).toBe("none");
    expect(kind({ org: dev("2026-12-31", false) }).effective).toBe(false);
  });

  it("DEV004 aparece entre os avisos do modo dev das execuções", () => {
    expect(DEV_MODE_RULES).toContain("DEV004");
  });
});
