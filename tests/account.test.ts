import { describe, expect, it } from "vitest";
import { isBarePage, loginPage } from "@/lib/auth/paths";
import { safeBack } from "@/lib/auth/session";

describe("tela de login", () => {
  it("volta para a página pedida depois de entrar", () => {
    expect(loginPage("/monorepos/loja?aba=prs")).toBe(
      "/entrar?voltar=%2Fmonorepos%2Floja%3Faba%3Dprs",
    );
  });

  it("avisa quando o login falhou", () => {
    expect(loginPage("/monorepos", true)).toBe("/entrar?voltar=%2Fmonorepos&login=erro");
  });

  it("reconhece as telas abertas (sem moldura, sem redirecionar)", () => {
    expect(isBarePage("/entrar")).toBe(true);
    expect(isBarePage("/entrar?voltar=%2F")).toBe(true);
    expect(isBarePage("/entrarx")).toBe(false);
    expect(isBarePage("/sem-acesso")).toBe(true);
    expect(isBarePage("/monorepos")).toBe(false);
  });

  it("não volta para fora do portal", () => {
    expect(loginPage(safeBack("//evil.example"))).toBe("/entrar?voltar=%2F");
  });
});
