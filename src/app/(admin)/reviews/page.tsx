import { Suspense } from "react";
import { Reviews } from "@/components/sales/directories";
export default function Page() {
  return (
    <Suspense>
      <Reviews />
    </Suspense>
  );
}
