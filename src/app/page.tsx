import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HomeView } from "@/features/home/HomeView";
import { legacyGlobalHref } from "@/lib/routes";

export const metadata: Metadata = { title: "Início" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Início: boas-vindas e "Meus repositórios". Endereços antigos com filtro (`?time=`) vão à lista. */
export default async function HomePage({ searchParams }: Props) {
  const query = await searchParams;
  if (Object.keys(query).length > 0) redirect(legacyGlobalHref("/", query));
  return <HomeView />;
}
