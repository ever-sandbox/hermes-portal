import { describe, expect, it } from "vitest";
import { isLoginPage, loginPage } from "@/lib/auth/paths";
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

  it("reconhece a própria tela (sem moldura, sem redirecionar)", () => {
    expect(isLoginPage("/entrar")).toBe(true);
    expect(isLoginPage("/entrar?voltar=%2F")).toBe(true);
    expect(isLoginPage("/entrarx")).toBe(false);
    expect(isLoginPage("/monorepos")).toBe(false);
  });

  it("não volta para fora do portal", () => {
    expect(loginPage(safeBack("//evil.example"))).toBe("/entrar?voltar=%2F");
  });
});
