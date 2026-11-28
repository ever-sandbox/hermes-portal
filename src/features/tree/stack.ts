const KNOWN: Record<string, string> = {
  node: "JS",
  javascript: "JS",
  typescript: "TS",
  java: "JV",
  kotlin: "KT",
  dotnet: ".N",
  angular: "NG",
  react: "RE",
  python: "PY",
  go: "GO",
  rust: "RS",
  docker: "DK",
};

/** Sigla curta (2 caracteres) da stack para o ícone do nó; nada de logos de terceiros. */
export function stackAbbr(stack: string): string {
  const key = stack.trim().toLowerCase();
  return (
    KNOWN[key] ??
    (key
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 2)
      .toUpperCase() ||
      "?")
  );
}
