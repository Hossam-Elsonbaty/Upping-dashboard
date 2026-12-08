"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useLanguage, useToast } from "../providers";
import { panelStyles, secondaryButton } from "../ui";
import { StatusPill } from "../catalog/common";
import type { OrderStatus } from "@/lib/api/dashboard";
export const row = "flex flex-wrap items-center gap-2";
export const card = panelStyles + " grid min-w-0 gap-4 p-4 sm:p-5";
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
export function OrderPill({ status }: { status: OrderStatus }) {
  const { t } = useLanguage();
  return (
    <StatusPill tone={status === "delivered" ? "positive" : status === "placed" ? "warning" : "neutral"}>
      {t(status)}
    </StatusPill>
  );
}
export function ExportButton({ load, name }: { load: () => Promise<Blob>; name: string }) {
  const { t } = useLanguage(),
    notify = useToast();
  const job = useMutation({
    mutationFn: load,
    onSuccess: (file) => {
      const href = URL.createObjectURL(file),
        link = document.createElement("a");
      link.href = href;
      link.download = name + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    },
    onError: () => notify(t("requestError")),
  });
  return (
    <button className={secondaryButton} disabled={job.isPending} onClick={() => job.mutate()}>
      {t("csvExport")}
    </button>
  );
}
export function useSalesAction() {
  const client = useQueryClient(),
    notify = useToast(),
    { t } = useLanguage();
  return useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await Promise.all(
        ["orders", "customers", "reviews", "newsletter", "products", "inventory", "dashboard"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
      notify(t("savedAction"));
    },
    onError: () => notify(t("requestError")),
  });
}
