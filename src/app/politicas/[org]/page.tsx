import type { Metadata } from "next";
import { decodeParam, requireOrg } from "@/features/policies/pages";
import { PolicyOrgView } from "@/features/policies/PolicyOrgView";

interface Props {
  params: Promise<{ org: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Políticas de ${decodeParam((await params).org)}` };
}

/** Visão de uma org: só admins com a flag; org não auditada é 404. */
export default async function PolicyOrgPage({ params }: Props) {
  const { org, source } = await requireOrg((await params).org);
  return <PolicyOrgView org={org} source={source} />;
}
