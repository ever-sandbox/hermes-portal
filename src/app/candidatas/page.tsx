import { redirect } from "next/navigation";
import { legacyGlobalHref } from "@/lib/routes";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Página global antiga: agora é uma seção de cada monorepo (veja `legacyGlobalHref`). */
export default async function LegacyPage({ searchParams }: Props) {
  redirect(legacyGlobalHref("/candidatas", await searchParams));
}
