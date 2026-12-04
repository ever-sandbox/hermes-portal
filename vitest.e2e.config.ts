import { mergeConfig } from "vitest/config";
import base from "./vitest.config";

/** Testes do app compilado (`npm run build` antes): sobem servidores em portas livres. */
export default mergeConfig(
  { ...base, test: { environment: "node" } },
  {
    test: {
      include: ["tests/e2e/**/*.e2e.ts"],
      testTimeout: 120_000,
      hookTimeout: 120_000,
      fileParallelism: false,
    },
  },
);
