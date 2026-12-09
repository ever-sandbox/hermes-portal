import { describe, expect, it } from "vitest";
import rules from "../contracts/hermes-rules.json";
import { docsLink, docsUrl, gateLabel, ruleLabel, ruleTitle, ruleUrl } from "@/lib/rules";

const DOCS = { HERMES_PORTAL_DOCS_URL: "https://docs.acme.example/hermes/" };

describe("nomes das regras e dos gates (contracts/hermes-rules.json)", () => {
  it("vem de uma tag do engine e cobre as regras que o portal cita", () => {
    expect(rules.engine_tag).toMatch(/^hermes\/v\d+\.\d+\.\d+$/);
    for (const id of [
      "TBD001",
      "TBD002",
      "TBD003",
      "DEV001",
      "DEV002",
      "ACE001",
      "PRD001",
      "DB001",
    ]) {
      expect(ruleTitle(id), id).toBeTruthy();
    }
  });

  it("rótulo com nome, ou só o ID se o engine não nomear a regra", () => {
    expect(ruleLabel("TBD001")).toBe("TBD001 · branch longa");
    expect(ruleLabel("XYZ999")).toBe("XYZ999");
  });

  it("gate em português, como no job do engine", () => {
    expect(gateLabel("secrets")).toBe("Segredos");
    expect(gateLabel("vulnerability")).toBe("Vulnerabilidades");
    expect(gateLabel("novo-gate")).toBe("novo-gate");
  });
});

describe("links da documentação", () => {
  it("sem HERMES_PORTAL_DOCS_URL não há link", () => {
    expect(docsUrl({})).toBeNull();
    expect(ruleUrl("TBD001", {})).toBeNull();
  });

  it("só aceita https", () => {
    expect(docsUrl({ HERMES_PORTAL_DOCS_URL: "http://docs.acme.example" })).toBeNull();
    expect(docsUrl({ HERMES_PORTAL_DOCS_URL: "javascript:alert(1)" })).toBeNull();
  });

  it("âncora por regra, o ID em minúsculas", () => {
    expect(ruleUrl("TBD001", DOCS)).toBe(
      "https://docs.acme.example/hermes/referencia/regras/#tbd001",
    );
    expect(docsLink("/guias/ler-portal/", DOCS)).toBe(
      "https://docs.acme.example/hermes/guias/ler-portal/",
    );
  });
});
