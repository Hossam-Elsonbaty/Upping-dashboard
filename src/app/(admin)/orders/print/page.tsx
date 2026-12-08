import { Suspense } from "react";
import { PrintOrders } from "@/components/sales/order-detail";
export default function Page() {
  return (
    <Suspense>
      <PrintOrders />
    </Suspense>
  );
}
