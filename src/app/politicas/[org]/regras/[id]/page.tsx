import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { decodeParam, requireOrg } from "@/features/policies/pages";
import { PolicyRuleView } from "@/features/policies/PolicyRuleView";

interface Props {
  params: Promise<{ org: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Política ${decodeParam((await params).id)}` };
}

/** Detalhe de uma regra na org: só admins com a flag; regra fora do catálogo é 404. */
export default async function PolicyRulePage({ params }: Props) {
  const { org: orgParam, id } = await params;
  const { org, source } = await requireOrg(orgParam);
  const row = org.rows.find((r) => r.id === decodeParam(id));
  if (!row) notFound();
  return <PolicyRuleView org={org} source={source} row={row} />;
}
