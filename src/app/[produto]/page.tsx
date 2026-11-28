import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { ProductTabs } from "@/components/ProductTabs";
import { Section } from "@/components/Section";
import { deriveEnvironmentFlow } from "@/features/environments/derive";
import { EnvironmentFlowView } from "@/features/environments/EnvironmentFlowView";
import { requireProduct } from "@/features/products/require-product";
import { listPullRequests } from "@/features/pull-requests/explain";
import { PullRequestList } from "@/features/pull-requests/PullRequestList";
import { RunList } from "@/features/runs/RunList";
import { getReportSource } from "@/lib/data";

interface Props {
  params: Promise<{ produto: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: decodeURIComponent((await params).produto) };
}

export default async function ProductPage({ params }: Props) {
  const product = await requireProduct((await params).produto);
  const source = getReportSource();
  const [runs, deployments] = await Promise.all([
    source.listRuns(product.name),
    source.listDeployments(product.name),
  ]);
  const flow = deriveEnvironmentFlow(runs, deployments);
  return (
    <>
      <PageHeader title={product.name} crumbs={[{ href: "/", label: "Produtos" }]}>
        {product.repo}
        {product.description && ` · ${product.description}`}
      </PageHeader>
      <ProductTabs product={product.name} active="" />
      <Section
        title="Fluxo de ambientes"
        hint="O que está em cada ambiente (implantações do GitHub) e as imagens por digest (relatórios do Hermes)."
      >
        <EnvironmentFlowView flow={flow} product={product.name} />
      </Section>
      <Section title="Pull requests">
        <PullRequestList pullRequests={listPullRequests(runs)} product={product.name} />
      </Section>
      <Section title="Execuções recentes">
        <RunList runs={runs} product={product.name} />
      </Section>
    </>
  );
}
