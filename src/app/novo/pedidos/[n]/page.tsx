import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequestDetailView } from "@/features/new-repo/RequestDetailView";

interface Props {
  params: Promise<{ n: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Pedido #${(await params).n}` };
}

export default async function RequestPage({ params }: Props) {
  const { n } = await params;
  if (!/^[1-9]\d{0,8}$/.test(n)) notFound();
  return <RequestDetailView number={Number(n)} />;
}
