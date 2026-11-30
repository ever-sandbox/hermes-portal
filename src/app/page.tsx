import { redirect } from "next/navigation";
import { legacyGlobalHref } from "@/lib/routes";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** O início do portal é a lista de monorepos (o filtro `?time=` segue junto). */
export default async function HomePage({ searchParams }: Props) {
  redirect(legacyGlobalHref("/", await searchParams));
}
