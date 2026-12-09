"use client";
import Link from "next/link";
import { useLanguage } from "@/components/providers";
import { secondaryButton } from "@/components/ui";
export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="mx-auto grid max-w-lg justify-items-start gap-4 p-6">
      <strong>404</strong>
      <h1 className="text-3xl font-bold">{t("notFoundTitle")}</h1>
      <Link className={secondaryButton} href="/">
        {t("backHome")}
      </Link>
    </main>
  );
}
