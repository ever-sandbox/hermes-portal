import type { Metadata } from "next";
import { decodeParam, requireRepo } from "@/features/policies/pages";
import { PolicyRepoView } from "@/features/policies/PolicyRepoView";

interface Props {
  params: Promise<{ org: string; repo: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { org, repo } = await params;
  return { title: `Políticas de ${decodeParam(org)}/${decodeParam(repo)}` };
}

/** Violações de um repositório da org: só admins com a flag. */
export default async function PolicyRepoPage({ params }: Props) {
  const { org, repo } = await params;
  return <PolicyRepoView {...await requireRepo(org, repo)} />;
}
