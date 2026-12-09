import { PageSkeleton } from "@/components/ui/PageSkeleton";

/** Execução, PR e target carregam tudo antes de pintar: o esqueleto evita a tela vazia. */
export default function Loading() {
  return <PageSkeleton />;
}
