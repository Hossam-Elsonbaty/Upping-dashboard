import { Suspense } from "react";
import { SettingsPage } from "@/components/admin/settings-page";
export default function Page() {
  return (
    <Suspense>
      <SettingsPage />
    </Suspense>
  );
}
