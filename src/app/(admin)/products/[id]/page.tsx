import { EditProductPage } from "@/components/catalog/product-editor";

export default async function ProductDetailPage({ params }: PageProps<"/products/[id]">) {
  const { id } = await params;
  return <EditProductPage id={id} />;
}
