import type { Metadata } from "next";
import { WizardView } from "@/features/new-repo/WizardView";

export const metadata: Metadata = { title: "Criar single repo" };

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function NewSingleRepoPage({ searchParams }: Props) {
  return <WizardView tipo="single" query={await searchParams} />;
}
