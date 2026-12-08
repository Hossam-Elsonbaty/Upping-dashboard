import { Suspense } from "react";
import { Customers } from "@/components/sales/directories";
export default function Page() {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}
