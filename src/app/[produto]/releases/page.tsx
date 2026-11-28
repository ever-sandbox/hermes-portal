import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { ProductTabs } from "@/components/ProductTabs";
import { Section } from "@/components/Section";
import { requireProduct } from "@/features/products/require-product";
import { ReleaseList } from "@/features/releases/ReleaseList";
import { getReportSource } from "@/lib/data";

interface Props {
  params: Promise<{ produto: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Releases · ${decodeURIComponent((await params).produto)}` };
}

export default async function ReleasesPage({ params }: Props) {
  const product = await requireProduct((await params).produto);
  const releases = await getReportSource().listReleases(product.name);
  return (
    <>
      <PageHeader title={product.name} crumbs={[{ href: "/", label: "Produtos" }]}>
        {product.repo}
      </PageHeader>
      <ProductTabs product={product.name} active="/releases" />
      <Section title="Releases" hint="Releases do GitHub: candidatas (rc) e versões liberadas.">
        <ReleaseList releases={releases} />
      </Section>
    </>
  );
}
