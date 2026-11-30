import type { Metadata } from "next";
import { parsePolicyFilters } from "@/features/policies/merge";
import { decodeParam, requireOrg } from "@/features/policies/pages";
import { PolicyRulesView } from "@/features/policies/PolicyRulesView";

interface Props {
  params: Promise<{ org: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Regras de ${decodeParam((await params).org)}` };
}

/** Regras da org por domínio, com filtros: só admins com a flag. */
export default async function PolicyRulesPage({ params, searchParams }: Props) {
  const { org, source } = await requireOrg((await params).org);
  const filters = parsePolicyFilters(await searchParams);
  return <PolicyRulesView org={org} source={source} filters={filters} />;
}
