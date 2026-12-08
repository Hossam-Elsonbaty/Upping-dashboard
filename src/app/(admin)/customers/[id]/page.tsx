import { CustomerDetail } from "@/components/sales/directories";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CustomerDetail id={(await params).id} />;
}
