import type { Metadata } from "next";
import { NewRepoHome } from "@/features/new-repo/NewRepoHome";

export const metadata: Metadata = { title: "Novo repositório" };

export default function NewRepoPage() {
  return <NewRepoHome />;
}
