import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { DeliveryPanel } from "@/features/delivery/DeliveryPanel";
import { MonorepoFrame } from "@/features/monorepos/MonorepoFrame";
import { requireMonorepo } from "@/features/monorepos/require-monorepo";
import { sectionMetadata } from "@/features/monorepos/section-page";
import { parsePromotionQuery } from "@/features/promotion/query";

interface Props {
  params: Promise<{ repo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return sectionMetadata((await params).repo, "ambientes");
}

/**
 * Ambientes: versões por ambiente, o que pode receber e o botão Promover. A confirmação e o
 * resultado do pedido vêm na URL (`?promover=`, `?promocao=`); `?amb=` escolhe o "por quê".
 */
export default async function EnvironmentsPage({ params, searchParams }: Props) {
  const monorepo = await requireMonorepo((await params).repo);
  const query = await searchParams;
  const env = typeof query.amb === "string" ? query.amb : null;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MonorepoFrame monorepo={monorepo} section="ambientes">
        {(data) => (
          <DeliveryPanel data={data} requested={env} promotion={parsePromotionQuery(query)} />
        )}
      </MonorepoFrame>
    </Suspense>
  );
}
