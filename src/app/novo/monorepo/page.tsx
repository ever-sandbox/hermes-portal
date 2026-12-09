import type { Metadata } from "next";
import { WizardView } from "@/features/new-repo/WizardView";

export const metadata: Metadata = { title: "Criar monorepo" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function NewMonorepoPage({ searchParams }: Props) {
  return <WizardView tipo="monorepo" query={await searchParams} />;
}
