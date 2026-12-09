import { Suspense } from "react";
import { AuditPage } from "@/components/admin/audit-page";
export default function Page() {
  return (
    <Suspense>
      <AuditPage />
    </Suspense>
  );
}
