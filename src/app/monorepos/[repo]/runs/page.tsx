import { redirect } from "next/navigation";
import { sectionHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string }>;
}

/** `/monorepos/<repo>/runs` sem id leva à lista da seção. */
export default async function RunsIndex({ params }: Props) {
  redirect(sectionHref(decodeURIComponent((await params).repo), "execucoes"));
}
