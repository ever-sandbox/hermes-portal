import { notFound } from "next/navigation";
import { getReportSource } from "@/lib/data";
import type { Monorepo } from "@/lib/data/types";

/** Monorepo da URL ou 404; só nomes conhecidos pela fonte são aceitos. */
export async function requireMonorepo(name: string): Promise<Monorepo> {
  const monorepos = await getReportSource().listMonorepos();
  const monorepo = monorepos.find((p) => p.name === decodeURIComponent(name));
  if (!monorepo) notFound();
  return monorepo;
}
