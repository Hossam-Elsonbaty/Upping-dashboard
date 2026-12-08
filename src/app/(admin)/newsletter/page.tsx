import { Suspense } from "react";
import { Newsletter } from "@/components/sales/directories";
export default function Page() {
  return (
    <Suspense>
      <Newsletter />
    </Suspense>
  );
}
