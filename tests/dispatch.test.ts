import { webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAuthConfig } from "@/lib/auth/config";
import { newCsrfToken, sameToken } from "@/lib/auth/csrf";
import { readSession, readState, safeBack, seal, sessionKey, unseal } from "@/lib/auth/session";
import {
  canDispatch,
  dispatchBody,
  dispatchErrorCode,
  parseDispatchInput,
  runUrl,
  type PromoteCapability,
} from "@/lib/data/promotion";
import { dispatchPromotion } from "@/lib/github/promote";

const SECRET = "s".repeat(40);

afterEach(() => vi.unstubAllGlobals());

describe("sessão cifrada (AES-GCM)", () => {
  it("cifra, decifra e recusa adulteração, outra chave e prazo vencido", () => {
    const key = sessionKey(SECRET, "session");
    const exp = Math.floor(Date.now() / 1000) + 60;
    const sealed = seal({ login: "ana", token: "gho_x", exp }, key);
    expect(sealed).not.toContain("gho_x");
    expect(readSession(sealed, key)?.login).toBe("ana");
    const tampered = `${sealed.slice(0, -2)}${sealed.endsWith("A") ? "B" : "A"}A`;
    expect(unseal(tampered, key)).toBeNull();
    expect(readSession(sealed, sessionKey(SECRET, "state"))).toBeNull();
    expect(readSession(sealed, sessionKey("t".repeat(40), "session"))).toBeNull();
    expect(readSession(sealed, key, exp + 1)).toBeNull();
    expect(unseal("lixo", key)).toBeNull();
    expect(unseal(undefined, key)).toBeNull();
  });

  it("state do OAuth com volta segura", () => {
    const key = sessionKey(SECRET, "state");
    const exp = Math.floor(Date.now() / 1000) + 60;
    expect(readState(seal({ state: "abc", back: "/x", exp }, key), key)?.back).toBe("/x");
    expect(safeBack("/monorepos/a?aba=ambientes")).toBe("/monorepos/a?aba=ambientes");
    expect(safeBack("//evil.example")).toBe("/");
    expect(safeBack("https://evil.example")).toBe("/");
    expect(safeBack("/\\evil")).toBe("/");
    expect(safeBack(null)).toBe("/");
  });

  it("token anti-CSRF", () => {
    // O middleware roda no runtime edge (Web Crypto); no Node 18 dos testes, o global falta.
    if (!globalThis.crypto) vi.stubGlobal("crypto", webcrypto);
    const token = newCsrfToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(sameToken(token, token)).toBe(true);
    expect(sameToken(token, newCsrfToken())).toBe(false);
    expect(sameToken("", "")).toBe(false);
    expect(sameToken("curto", "curto")).toBe(false);
  });
});

describe("configuração do disparo", () => {
  it("OAuth só com as três variáveis e segredo longo; token de leitura nunca escreve", () => {
    const oauth = {
      HERMES_PORTAL_OAUTH_CLIENT_ID: "id",
      HERMES_PORTAL_OAUTH_CLIENT_SECRET: "segredo",
      HERMES_PORTAL_SESSION_SECRET: SECRET,
    };
    expect(readAuthConfig({ NODE_ENV: "test", ...oauth }).oauth?.clientId).toBe("id");
    const short = readAuthConfig({ NODE_ENV: "test", ...oauth, HERMES_PORTAL_SESSION_SECRET: "x" });
    expect(short.oauth).toBeNull();
    expect(short.errors.join()).toMatch(/32/);
    const partial = readAuthConfig({ NODE_ENV: "test", HERMES_PORTAL_OAUTH_CLIENT_ID: "id" });
    expect(partial.oauth).toBeNull();
    expect(partial.errors.join()).toMatch(/HERMES_PORTAL_OAUTH_CLIENT_SECRET/);
    expect(
      readAuthConfig({ NODE_ENV: "test", HERMES_PORTAL_DISPATCH_TOKEN: "w" }).dispatchToken,
    ).toBe("w");
    const same = readAuthConfig({
      NODE_ENV: "test",
      HERMES_PORTAL_TOKEN: "r",
      HERMES_PORTAL_DISPATCH_TOKEN: "r",
    });
    expect(same.dispatchToken).toBeNull();
    expect(same.notice).toMatch(/mesmo token de leitura/);
    const optIn = readAuthConfig({
      NODE_ENV: "test",
      HERMES_PORTAL_TOKEN: "r",
      HERMES_PORTAL_DISPATCH_USES_READ_TOKEN: "true",
    });
    expect(optIn.dispatchToken).toBe("r");
    expect(optIn.notice).toBeNull();
    expect(
      readAuthConfig({ NODE_ENV: "test", HERMES_PORTAL_DISPATCH_USES_READ_TOKEN: "true" })
        .dispatchToken,
    ).toBeNull();
    expect(readAuthConfig({ NODE_ENV: "test" })).toEqual({
      oauth: null,
      open: true,
      dispatchToken: null,
      errors: [],
      notice: null,
    });
  });

  it("botão só com workflow presente e alguém para disparar", () => {
    const base: PromoteCapability = {
      repo: "acme/estoque",
      workflow: "present",
      mode: "service-token",
      login: null,
      csrf: "x",
      simulated: false,
      notice: null,
    };
    expect(canDispatch(base)).toBe(true);
    expect(canDispatch({ ...base, workflow: "missing" })).toBe(false);
    expect(canDispatch({ ...base, mode: "link" })).toBe(false);
    expect(canDispatch({ ...base, mode: "oauth" })).toBe(false);
    expect(canDispatch({ ...base, mode: "oauth", login: "ana" })).toBe(true);
  });
});

describe("entradas e corpo do disparo", () => {
  it("valida ambiente, target e motivo", () => {
    const ok = { ambiente: "homolog", target: "", motivo: "  liberar teste  " };
    expect(parseDispatchInput(ok)).toEqual({
      ambiente: "homolog",
      target: "",
      motivo: "liberar teste",
    });
    expect(parseDispatchInput({ ...ok, target: "estoque-api" })?.target).toBe("estoque-api");
    expect(parseDispatchInput({ ...ok, ambiente: "../x" })).toBeNull();
    expect(parseDispatchInput({ ...ok, target: "a b" })).toBeNull();
    expect(parseDispatchInput({ ...ok, motivo: "x" })).toBeNull();
    expect(parseDispatchInput({ ...ok, motivo: "y".repeat(301) })).toBeNull();
    expect(parseDispatchInput({ ambiente: 1, target: null, motivo: "abc" })).toBeNull();
  });

  it("corpo do contrato, erros amigáveis e link da execução", () => {
    expect(dispatchBody("main", { ambiente: "prod", target: "", motivo: "m" })).toEqual({
      ref: "main",
      inputs: { ambiente: "prod", target: "", motivo: "m" },
    });
    expect([401, 403, 404, 422, 500].map(dispatchErrorCode)).toEqual([
      "session",
      "forbidden",
      "not-found",
      "rejected",
      "failed",
    ]);
    expect(runUrl("acme/estoque", "42")).toBe("https://github.com/acme/estoque/actions/runs/42");
    expect(runUrl("acme/estoque", "42/../x")).toBeNull();
  });
});

describe("disparo no GitHub (mock)", () => {
  function mockGitHub(dispatchStatus: number) {
    const calls: Array<{ method: string; url: string; body: unknown; auth: string | null }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        const headers = new Headers(init?.headers);
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        calls.push({ method, url, body, auth: headers.get("authorization") });
        const json = (status: number, data: unknown) =>
          new Response(status === 204 ? null : JSON.stringify(data), {
            status,
            headers: { "content-type": "application/json" },
          });
        if (url.endsWith("/repos/acme/estoque")) return json(200, { default_branch: "trunk" });
        if (url.includes("/dispatches")) {
          return dispatchStatus === 204 ? json(204, null) : json(dispatchStatus, { message: "x" });
        }
        if (url.includes("/runs")) {
          return json(200, {
            total_count: 1,
            workflow_runs: [{ id: 987, actor: { login: "ana" } }],
          });
        }
        return json(404, { message: "Not Found" });
      }),
    );
    return calls;
  }

  const input = { ambiente: "homolog", target: "estoque-api", motivo: "teste" };
  const repo = { owner: "acme", repo: "estoque" };

  it("dispara no branch padrão com o token de quem pediu e acha a execução", async () => {
    const calls = mockGitHub(204);
    const result = await dispatchPromotion("gho_user", repo, input, "ana");
    expect(result).toEqual({ ok: true, runId: "987", simulated: false });
    const dispatch = calls.find((c) => c.url.includes("/dispatches"));
    expect(dispatch?.method).toBe("POST");
    expect(dispatch?.url).toContain(
      "/repos/acme/estoque/actions/workflows/hermes-promover.yml/dispatches",
    );
    expect(dispatch?.body).toEqual({ ref: "trunk", inputs: input });
    expect(calls.every((c) => c.auth === "token gho_user")).toBe(true);
  });

  it("sem permissão de escrita vira mensagem amigável", async () => {
    mockGitHub(403);
    expect(await dispatchPromotion("gho_user", repo, input, "ana")).toEqual({
      ok: false,
      code: "forbidden",
      status: 403,
    });
  });
});
