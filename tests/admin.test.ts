import { describe, expect, it, vi } from "vitest";
import { activeSection, crumbsFor, globalNav } from "@/components/shell/nav";
import { decideAdmin, type AdminInputs } from "@/features/account/admin";
import { requireAdmin } from "@/features/policies/guard";
import { parseAdminEntry, parseAdmins } from "@/lib/data/parse-delivery";
import type { AdminEntry, Governance } from "@/lib/data/types";
import { FixtureSource } from "@/lib/fixtures/fixture-source";
import { readTeamMembership } from "@/lib/github/teams";

function governance(admins: AdminEntry[]): Governance {
  return { devMode: null, repoDevModeAllowed: false, admins, source: null, error: null };
}

function inputs(overrides: Partial<AdminInputs> = {}, admins = parseAdmins(ADMINS)): AdminInputs {
  return {
    source: {
      kind: "github",
      getGovernance: async () => governance(admins),
      isTeamMember: async (org, team, login) =>
        org === "acme" && team === "plataforma" && login === "bia",
    },
    oauth: true,
    login: async () => "ana",
    devAdmin: undefined,
    warn: () => {},
    ...overrides,
  };
}

const ADMINS = "administradores: [Ana, acme*plataforma, 'a*b*c', '', 42]";

describe("administradores no hermes-org.yml", () => {
  it("aceita usuário e org*time; ignora o resto", () => {
    expect(parseAdmins(ADMINS)).toEqual([
      { kind: "user", login: "Ana" },
      { kind: "team", org: "acme", team: "plataforma" },
    ]);
    expect(parseAdmins("governanca: {}")).toEqual([]);
    expect(parseAdminEntry("*time")).toBeNull();
  });

  it("fixture: o time acme*plataforma administra", async () => {
    const source = new FixtureSource("fixtures");
    expect((await source.getGovernance()).admins).toEqual([
      { kind: "team", org: "acme", team: "plataforma" },
    ]);
    expect(await source.isTeamMember("acme", "plataforma", "BIA")).toBe(true);
    expect(await source.isTeamMember("acme", "plataforma", "carlos")).toBe(false);
  });
});

describe("quem é admin", () => {
  it("login listado diretamente (sem diferenciar caixa)", async () => {
    expect(await decideAdmin(inputs())).toBe(true);
  });

  it("membro de um time listado", async () => {
    expect(await decideAdmin(inputs({ login: async () => "bia" }))).toBe(true);
  });

  it("fora da lista não é admin", async () => {
    expect(await decideAdmin(inputs({ login: async () => "carlos" }))).toBe(false);
    expect(await decideAdmin(inputs({ login: async () => null }))).toBe(false);
  });

  it("sem OAuth ninguém é admin (nem consulta a sessão)", async () => {
    const login = vi.fn(async () => "ana");
    expect(await decideAdmin(inputs({ oauth: false, login }))).toBe(false);
    expect(login).not.toHaveBeenCalled();
  });

  it("erro vira 'não é admin' com aviso, sem lançar", async () => {
    const warn = vi.fn();
    const failing = inputs({ login: async () => "bia", warn });
    failing.source = {
      ...failing.source,
      isTeamMember: async () => {
        throw new Error("HTTP 403");
      },
    };
    expect(await decideAdmin(failing)).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/HTTP 403/));
    const broken = inputs({ warn });
    broken.source = {
      ...broken.source,
      getGovernance: async () => {
        throw new Error("rede");
      },
    };
    expect(await decideAdmin(broken)).toBe(false);
  });

  it("HERMES_PORTAL_DEV_ADMIN=true só vale com a fonte fixtures", async () => {
    const dev = { oauth: false, devAdmin: "true" };
    expect(await decideAdmin(inputs(dev))).toBe(false);
    const fixtures = inputs(dev);
    fixtures.source = { ...fixtures.source, kind: "fixtures" };
    expect(await decideAdmin(fixtures)).toBe(true);
    expect(await decideAdmin({ ...fixtures, devAdmin: "1" })).toBe(false);
  });
});

describe("participação em time no GitHub", () => {
  const octokit = (impl: () => Promise<unknown>) =>
    ({ rest: { teams: { getMembershipForUserInOrg: impl } } }) as never;

  it("só membro ativo conta; 404 é 'não é membro'; outros erros sobem", async () => {
    const ok = octokit(async () => ({ data: { state: "active" } }));
    expect(await readTeamMembership(ok, "acme", "plataforma", "bia")).toBe(true);
    const pending = octokit(async () => ({ data: { state: "pending" } }));
    expect(await readTeamMembership(pending, "acme", "plataforma", "bia")).toBe(false);
    const missing = octokit(async () =>
      Promise.reject(Object.assign(new Error("x"), { status: 404 })),
    );
    expect(await readTeamMembership(missing, "acme", "plataforma", "bia")).toBe(false);
    const denied = octokit(async () =>
      Promise.reject(Object.assign(new Error("y"), { status: 403 })),
    );
    await expect(readTeamMembership(denied, "acme", "plataforma", "bia")).rejects.toThrow("y");
  });
});

describe("menu e guarda das páginas de políticas", () => {
  it("'Políticas' aparece logo abaixo de 'Monorepos' só para admin", () => {
    expect(globalNav(false).map((i) => i.id)).toEqual(["inicio", "monorepos", "metricas", "novo"]);
    expect(globalNav(true).map((i) => i.label)).toEqual([
      "Início",
      "Monorepos",
      "Métricas",
      "Novo repositório",
      "Políticas",
    ]);
  });

  it("seção ativa e migalhas reconhecem /politicas", () => {
    expect(activeSection("/politicas")).toBe("politicas");
    expect(activeSection("/politicas/acme/regras/GOV-REPO-001")).toBe("politicas");
    expect(crumbsFor("/politicas/acme/regras/GOV-REPO-001")).toEqual([
      { label: "Políticas", href: "/politicas" },
      { label: "acme", href: "/politicas/acme" },
      { label: "Regras", href: "/politicas/acme/regras" },
      { label: "GOV-REPO-001", href: "/politicas/acme/regras/GOV-REPO-001" },
    ]);
  });

  it("quem não é admin recebe 404", async () => {
    await expect(requireAdmin(async () => false)).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
    await expect(requireAdmin(async () => true)).resolves.toBeUndefined();
  });
});

describe("flag da área Políticas", () => {
  it("vem desligada", async () => {
    const { policiesEnabled } = await import("@/features/policies/flag");
    expect(policiesEnabled({})).toBe(false);
    expect(policiesEnabled({ HERMES_PORTAL_POLICIES_ENABLED: "1" })).toBe(false);
    expect(policiesEnabled({ HERMES_PORTAL_POLICIES_ENABLED: "true" })).toBe(true);
  });

  it("precisa da flag e de admin", async () => {
    const { canSeePolicies } = await import("@/features/policies/flag");
    const yes = async () => true;
    const no = async () => false;
    expect(await canSeePolicies(() => false, yes)).toBe(false);
    expect(await canSeePolicies(() => true, no)).toBe(false);
    expect(await canSeePolicies(() => true, yes)).toBe(true);
  });
});
