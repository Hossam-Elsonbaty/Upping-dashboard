"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers";
import { panelStyles, secondaryButton } from "@/components/ui";

export default function ModulePage() {
  const { t } = useLanguage();
  return <div className={panelStyles + " grid justify-items-start gap-3 p-6"}>
    <h1 className="text-2xl font-bold">{t("planned")}</h1>
    <p className="text-muted">{t("plannedBody")}</p>
    <Link href="/" className={secondaryButton}>{t("backHome")}</Link>
  </div>;
}
