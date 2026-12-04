import { describe, expect, it } from "vitest";
import { startAndExpectExit, startPortal } from "./portal";
import { GITHUB_ENV, OAUTH_ENV, worldState } from "./world";

const without = (...names: string[]) =>
  Object.fromEntries(Object.entries(GITHUB_ENV).filter(([name]) => !names.includes(name)));

const REFUSED: Record<string, Record<string, string>> = {
  "github sem OAuth": without(...Object.keys(OAUTH_ENV)),
  "github com OAuth pela metade": without("HERMES_PORTAL_OAUTH_CLIENT_SECRET"),
  "segredo de sessão curto": { ...GITHUB_ENV, HERMES_PORTAL_SESSION_SECRET: "curto" },
  "segredo anterior curto": { ...GITHUB_ENV, HERMES_PORTAL_SESSION_SECRET_PREVIOUS: "curto" },
  "escape de desenvolvimento em produção, sem OAuth": {
    ...without(...Object.keys(OAUTH_ENV)),
    HERMES_PORTAL_DEV_NO_AUTH: "true",
  },
  "escape de desenvolvimento em produção, com OAuth": {
    ...GITHUB_ENV,
    HERMES_PORTAL_DEV_NO_AUTH: "true",
  },
  "escape com NODE_ENV trocado num app compilado": {
    ...without(...Object.keys(OAUTH_ENV)),
    HERMES_PORTAL_DEV_NO_AUTH: "true",
    NODE_ENV: "development",
  },
  "exemplos com OAuth pela metade": {
    HERMES_PORTAL_SOURCE: "fixtures",
    HERMES_PORTAL_OAUTH_CLIENT_ID: "Iv1.teste",
  },
  "exemplos com pasta própria": {
    HERMES_PORTAL_SOURCE: "fixtures",
    HERMES_PORTAL_FIXTURES_DIR: "/tmp/outra",
  },
  "exemplos com admin de desenvolvimento": {
    HERMES_PORTAL_SOURCE: "fixtures",
    HERMES_PORTAL_DEV_ADMIN: "true",
  },
  "lista de acesso inválida": { ...GITHUB_ENV, HERMES_PORTAL_ACCESS: "acme, a*b*c" },
  "OAuth App quando só GitHub App vale": {
    ...GITHUB_ENV,
    HERMES_PORTAL_OAUTH_CLIENT_ID: "Ov23teste",
    HERMES_PORTAL_REQUIRE_GITHUB_APP: "true",
  },
  "fonte desconhecida": { ...GITHUB_ENV, HERMES_PORTAL_SOURCE: "s3" },
};

describe("configuração incompleta fecha", () => {
  it.each(Object.entries(REFUSED))("%s: recusa subir", async (_name, env) => {
    const result = await startAndExpectExit(env);
    expect(result.code, result.logs).toBe(1);
    expect(result.logs).toContain("startup.refused");
    expect(result.answered).toBe(false);
  });
});

describe("configuração que sobe", () => {
  it("OAuth App em produção sobe com aviso; token de disparo é ignorado com aviso", async () => {
    const env = {
      ...GITHUB_ENV,
      HERMES_PORTAL_OAUTH_CLIENT_ID: "Ov23teste",
      HERMES_PORTAL_DISPATCH_USES_READ_TOKEN: "true",
      HERMES_PORTAL_DISPATCH_TOKEN: "escrita",
    };
    const portal = await startPortal({ env, state: worldState() });
    expect(portal.logs()).toMatch(/OAuth App/);
    expect(portal.logs()).toMatch(/Token de disparo recusado/);
    const login = await portal.send("/auth/login");
    expect(new URL(String(login.headers.location)).searchParams.get("scope")).toBe("repo");
    expect((await portal.send("/monorepos")).status).toBe(307);
    await portal.stop();
  });

  it("http em localhost é opção explícita e não vale para outro endereço", async () => {
    const env = { ...GITHUB_ENV, HERMES_PORTAL_ALLOW_HTTP_LOCALHOST: "true" };
    const portal = await startPortal({ env, state: worldState() });
    const cookie = async (host: string) =>
      String((await portal.send("/auth/login", { headers: { host } })).headers["set-cookie"]);
    expect(await cookie("localhost:4000")).not.toMatch(/Secure/i);
    expect(await cookie("portal.acme.example")).toMatch(/Secure/i);
    await portal.stop();
  });

  it("exemplos sem login seguem abertos, com cabeçalhos de segurança e CSP com nonce", async () => {
    const portal = await startPortal({ env: { HERMES_PORTAL_SOURCE: "fixtures" } });
    const reply = await portal.send("/monorepos");
    expect(reply.status).toBe(200);
    const csp = String(reply.headers["content-security-policy"]);
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    const scripts = reply.body.match(/<script(?=[\s>])[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(3);
    for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
    const again = String((await portal.send("/monorepos")).headers["content-security-policy"]);
    expect(again).not.toContain(nonce);
    expect(reply.headers).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "same-origin",
      "strict-transport-security": expect.stringContaining("max-age="),
    });
    expect(String(reply.headers["cache-control"])).toContain("no-store");
    await portal.stop();
  });
});
