import type { Metadata } from "next";
import { RequestsView } from "@/features/new-repo/RequestsView";
import { parseSent } from "@/features/new-repo/routes";

export const metadata: Metadata = { title: "Pedidos de repositório" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RequestsPage({ searchParams }: Props) {
  return <RequestsView sent={parseSent(await searchParams)} />;
}
