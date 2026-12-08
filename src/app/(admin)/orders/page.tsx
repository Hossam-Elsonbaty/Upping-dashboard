import { Suspense } from "react";
import { Orders } from "@/components/sales/orders";
export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
