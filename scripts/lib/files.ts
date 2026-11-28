import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** Arquivos versionados (o que vai para o repo público). */
export function trackedFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "-z"], { encoding: "utf-8" });
  return out.split("\0").filter(Boolean);
}

export function readText(path: string): string {
  try {
    return readFileSync(path, "utf-8");
  } catch {
    return "";
  }
}
