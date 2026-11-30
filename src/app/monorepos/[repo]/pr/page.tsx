import { redirect } from "next/navigation";
import { sectionHref } from "@/lib/routes";

interface Props {
  params: Promise<{ repo: string }>;
}

/** `/monorepos/<repo>/pr` sem número leva à lista da seção. */
export default async function PullRequestIndex({ params }: Props) {
  redirect(sectionHref(decodeURIComponent((await params).repo), "prs"));
}
