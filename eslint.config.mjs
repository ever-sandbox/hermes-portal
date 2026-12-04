import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "src/lib/contracts/generated/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      complexity: ["error", 10],
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // Carregado com `node --require`, antes de qualquer transpilação.
    files: ["tests/e2e/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Código do GitHub só roda no servidor e só dentro de src/lib/github.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/github/**", "src/lib/data/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "@octokit/rest", message: "Use apenas em src/lib/github/." }],
          patterns: [
            { group: ["@/lib/github/*"], message: "Use a interface ReportSource de @/lib/data." },
            {
              group: ["@/lib/data/source", "@/lib/data/scoped-source", "@/lib/data/viewer"],
              message:
                "Dados só por viewerSource() de @/lib/data (sessão e permissões conferidas).",
            },
            { group: ["@/lib/fixtures/*"], message: "Use viewerSource() de @/lib/data." },
          ],
        },
      ],
    },
  },
];

export default config;
