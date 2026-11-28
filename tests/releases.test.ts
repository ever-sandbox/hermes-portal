import { describe, expect, it } from "vitest";
import { originFile, parseOriginFile, parseRepoConfig } from "@/lib/data/parse-delivery";
import {
  parseAcceptance,
  parseAcceptanceFile,
  parseCandidate,
  parseCandidateFile,
  parseOrigin,
  runIdFromUrl,
} from "@/lib/data/releases";
import { FixtureSource } from "@/lib/fixtures/fixture-source";

const MANIFEST = `# Candidata gerada pelo Hermes. Imutável depois do merge (REL001).
alvos:
  loja-api:
    digest: sha256:13d3
    imagem: ghcr.io/acme/loja-api
  catalogo-api:
    digest: sha256:abff
    imagem: ghcr.io/acme/catalogo-api
candidata: 1
commit: fe7dea7a9bf502c52ecc98760bf7db7b9be73940
de: homolog
para: prod
`;

describe("candidata e aceite", () => {
  it("reconhece os caminhos de infra/releases", () => {
    expect(parseCandidateFile("infra/releases/candidata-12.yaml")).toBe(12);
    expect(parseCandidateFile("infra/releases/aceite-candidata-12.yaml")).toBeNull();
    expect(parseAcceptanceFile("infra/releases/aceite-candidata-3.yaml")).toBe(3);
    expect(parseCandidateFile("infra/releases/candidata-0.yaml")).toBeNull();
  });

  it("lê o manifesto com os alvos em ordem", () => {
    const manifest = parseCandidate(MANIFEST, { merged: true, prNumber: 43 });
    expect(manifest).toMatchObject({ number: 1, from: "homolog", to: "prod", prNumber: 43 });
    expect(manifest?.targets.map((t) => t.target)).toEqual(["catalogo-api", "loja-api"]);
    expect(parseCandidate("alvos: {}", { merged: false, prNumber: null })).toBeNull();
  });

  it("lê o registro de aceite", () => {
    const yaml =
      "aceita_por: [ana]\ncandidata: 1\nmanifesto_sha256: abc\npr: 43\nresultado: aceita\n";
    expect(parseAcceptance(yaml, 44)).toEqual({
      number: 1,
      result: "aceita",
      manifestSha256: "abc",
      pr: 43,
      acceptedBy: ["ana"],
      prodPrNumber: 44,
    });
  });

  it("lê quem aceita no hermes.yml (aceite)", () => {
    const config = parseRepoConfig(
      "ciclo:\n  ambientes:\n    - nome: prod\n      producao: true\n      aceite: [bia]\n",
    );
    expect(config.environments[0]?.acceptors).toEqual(["bia"]);
  });
});

describe("origem do overlay", () => {
  it("caminho e conteúdo do hermes-origem.yaml", () => {
    const path = originFile("loja-api", "prod");
    expect(parseOriginFile(path)).toEqual({ target: "loja-api", environment: "prod" });
    const origin = parseOrigin(
      "alvo: loja-api\nimagem: ghcr.io/x\ndigest: sha256:1\ncommit: abc\nexecucao: https://github.com/a/b/actions/runs/77\nassinada: true\n",
    );
    expect(origin).toMatchObject({ commit: "abc", signed: true });
    expect(runIdFromUrl(origin.runUrl)).toBe("77");
    expect(parseOrigin("alvo: x").signed).toBeNull();
    expect(parseOrigin("alvo: x").candidate).toBeNull();
    expect(parseOrigin("alvo: x\ncandidata: 4\n").candidate).toBe(4);
    expect(runIdFromUrl(null)).toBeNull();
  });
});

describe("fixtures de candidatas", () => {
  it("cobrem candidata em prod, aberta e reprovada", async () => {
    const source = new FixtureSource("fixtures");
    const web = await source.getDelivery("loja-web");
    expect(web.acceptances[0]?.prodPrNumber).toBe(41);
    expect(web.promotions.filter((p) => p.kind === "candidate").map((p) => p.state)).toEqual([
      "closed",
      "merged",
    ]);
    const frota = await source.getDelivery("frota");
    expect(frota.candidates[0]).toMatchObject({ merged: false, prNumber: 20 });
    expect(frota.overlays.find((o) => o.environment === "dev")?.origin?.signed).toBe(true);
    expect((await source.getDelivery("loja")).candidates).toEqual([]);
  });
});

describe("origem do overlay", () => {
  it("só vale para o digest que descreve", async () => {
    const { originOf } = await import("@/features/delivery/cell");
    const origin = parseOrigin("alvo: x\ndigest: sha256:2\ncommit: bbb\ncandidata: 2\n");
    expect(originOf(origin, "sha256:2")?.candidate).toBe(2);
    expect(originOf(origin, "sha256:1")).toBeNull();
    expect(originOf(origin, null)).toBeNull();
  });
});

describe("versão liberada", () => {
  it("tag e link do GitHub Release por target", async () => {
    const { releaseTag, releaseUrl } = await import("@/lib/data/releases");
    expect(releaseTag("loja-api", "1.2.0")).toBe("loja-api/v1.2.0");
    expect(releaseTag("root", "0.1.0")).toBe("v0.1.0");
    expect(releaseUrl("https://github.com/acme/loja/actions/runs/9", "loja-api", "1.2.0")).toBe(
      "https://github.com/acme/loja/releases/tag/loja-api/v1.2.0",
    );
    expect(releaseUrl(null, "loja-api", "1.2.0")).toBeNull();
    expect(parseOrigin("alvo: x\nversao: 1.2.0\n").version).toBe("1.2.0");
  });
});
