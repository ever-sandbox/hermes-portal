import { PageHeader } from "@/components/PageHeader";
import { ProductList } from "@/features/products/ProductList";
import { summarizeProduct } from "@/features/products/summary";
import { getReportSource } from "@/lib/data";

export default async function HomePage() {
  const source = getReportSource();
  const products = await source.listProducts();
  const summaries = await Promise.all(
    products.map(async (product) => summarizeProduct(product, await source.listRuns(product.name))),
  );
  return (
    <>
      <PageHeader title="Produtos">
        O que o Hermes registrou em cada repositório (fonte:{" "}
        {source.kind === "github" ? "GitHub" : "exemplos locais"}).
      </PageHeader>
      <ProductList summaries={summaries} />
    </>
  );
}
