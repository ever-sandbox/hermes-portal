import { notFound } from "next/navigation";
import { getReportSource } from "@/lib/data";
import type { Product } from "@/lib/data/types";

/** Produto da URL ou 404; só nomes conhecidos pela fonte são aceitos. */
export async function requireProduct(name: string): Promise<Product> {
  const products = await getReportSource().listProducts();
  const product = products.find((p) => p.name === decodeURIComponent(name));
  if (!product) notFound();
  return product;
}
