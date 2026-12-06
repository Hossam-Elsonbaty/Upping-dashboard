import { Suspense } from "react";
import { ProductsPage } from "@/components/catalog/products-page";

export default function ProductsListPage() {
  return <Suspense><ProductsPage /></Suspense>;
}
