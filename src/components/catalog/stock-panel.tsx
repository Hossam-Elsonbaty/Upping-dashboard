"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { adjustStock, listStockMovements } from "@/lib/api/inventory";
import type { ProductDetail, StockAdjustment } from "@/lib/api/catalog-types";
import type { ApiError } from "@/lib/api/client";
import { adjustmentSchema } from "@/lib/catalog-validation";
import { formatDate } from "@/lib/i18n";
import { DataTable } from "../data-table";
import { useLanguage, useToast } from "../providers";
import { Dialog, fieldStyles, FormField, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, messageKey, StatusPill } from "./common";

type Variant = ProductDetail["variants"][number];

function AdjustmentDialog({ variant, close }: { variant: Variant; close: () => void }) {
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const form = useForm<StockAdjustment>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { variantId: variant.id, qtyDelta: 0, reason: "" },
  });
  const mutation = useMutation({
    mutationFn: adjustStock,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["products"] });
      void client.invalidateQueries({ queryKey: ["inventory"] });
      void client.invalidateQueries({ queryKey: ["dashboard"] });
      notify(t("stockSaved"));
      close();
    },
    onError: (error: ApiError) => {
      const key = error.fields?.qtyDelta ? "qtyDelta" : error.fields?.reason ? "reason" : null;
      if (key) form.setError(key, { message: error.fields?.[key] });
      else notify(t(apiMessage(error)));
    },
  });
  const error = (message?: string) => message ? t(messageKey(message, "checkForm")) : undefined;
  return <Dialog open title={t("adjustStock")} description={variant.label[locale] + " · " + variant.sku} onOpenChange={(open) => { if (!open && !mutation.isPending) close(); }}>
    <form noValidate onSubmit={(event) => {
      event.stopPropagation();
      void form.handleSubmit((input) => mutation.mutate(input))(event);
    }} className="grid gap-4">
      <p className="text-sm text-muted">{t("stockChangeHint")}</p>
      <FormField label={t("stockChange")} required error={error(form.formState.errors.qtyDelta?.message)}>{(attributes) =>
        <input {...attributes} {...form.register("qtyDelta", { setValueAs: (value) => Number(value) })} type="number" step="1" dir="ltr" className={fieldStyles} />}</FormField>
      <FormField label={t("reason")} required error={error(form.formState.errors.reason?.message)}>{(attributes) =>
        <textarea {...attributes} {...form.register("reason")} rows={3} className={fieldStyles} />}</FormField>
      <div className="flex justify-end gap-2">
        <button type="button" className={secondaryButton} onClick={close}>{t("cancel")}</button>
        <button className={primaryButton} disabled={mutation.isPending}>{t(mutation.isPending ? "saving" : "adjustStock")}</button>
      </div>
    </form>
  </Dialog>;
}

function Ledger({ variantId }: { variantId: string }) {
  const { locale, t } = useLanguage();
  const [page, setPage] = useState(1);
  const result = useQuery({ queryKey: ["inventory", "ledger", variantId, page], queryFn: () => listStockMovements(variantId, page) });
  return <DataTable caption={t("movements")} rows={result.data?.items ?? []} rowKey={(item) => item.id} loading={result.isPending} error={result.isError} retry={() => void result.refetch()}
    pagination={result.data && { ...result.data, change: setPage }}
    columns={[
      { id: "date", heading: t("date"), cell: (item) => formatDate(item.occurredAt, locale) },
      { id: "delta", heading: t("stockChange"), cell: (item) => <bdi>{item.qtyDelta > 0 ? "+" : ""}{item.qtyDelta}</bdi> },
      { id: "reason", heading: t("reason"), cell: (item) => item.reason },
      { id: "after", heading: t("stockAfter"), cell: (item) => item.onHand },
    ]} />;
}

export function StockPanel({ product, canAdjust }: { product?: ProductDetail; canAdjust: boolean }) {
  const { locale, t } = useLanguage();
  const [adjustment, setAdjustment] = useState<Variant | null>(null);
  const [ledger, setLedger] = useState<string | null>(null);
  if (!product) return <p className="rounded-lg bg-green-50 p-4 text-sm text-muted">{t("saveBeforeStock")}</p>;

  return <div className="grid gap-4">
    {product.variants.map((variant) => <section className={panelStyles + " grid gap-3 p-3 sm:p-4"} key={variant.id} aria-label={variant.label[locale]}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-bold">{variant.label[locale]}</h3><bdi className="text-sm text-muted">{variant.sku}</bdi></div>
        <StatusPill tone={variant.onHand === 0 ? "danger" : variant.onHand <= variant.reorderLevel ? "warning" : "positive"}>
          {t(variant.onHand === 0 ? "outOfStock" : variant.onHand <= variant.reorderLevel ? "lowStock" : "inStock")}
        </StatusPill>
      </div>
      <div className="flex flex-wrap gap-3">
        <span className="rounded-md bg-sand-50 px-2.5 py-2 text-sm">{t("onHand")} <strong className="ms-1">{variant.onHand}</strong></span>
        <span className="rounded-md bg-sand-50 px-2.5 py-2 text-sm">{t("reorderLevel")} <strong className="ms-1">{variant.reorderLevel}</strong></span>
      </div>
      {!!variant.batches?.length && <section className="grid min-w-0 gap-2">
        <h4 className="text-sm font-bold">{t("batches")}</h4>
        <DataTable caption={t("batches") + " · " + variant.label[locale]} rows={variant.batches} rowKey={(batch) => batch.batchNo}
          columns={[
            { id: "batch", heading: t("batch"), cell: (batch) => <bdi>{batch.batchNo}</bdi> },
            { id: "expiry", heading: t("expiry"), cell: (batch) => formatDate(batch.expiryDate, locale) },
            { id: "quantity", heading: t("onHand"), cell: (batch) => batch.quantityRemaining },
          ]} />
      </section>}
      {canAdjust && <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryButton} onClick={() => setAdjustment(variant)}>{t("adjustStock")}</button>
        <button type="button" className={secondaryButton} aria-expanded={ledger === variant.id} onClick={() => setLedger(ledger === variant.id ? null : variant.id)}>{t("movements")}</button>
      </div>}
      {ledger === variant.id && <Ledger key={variant.id} variantId={variant.id} />}
    </section>)}
    {adjustment && <AdjustmentDialog variant={adjustment} close={() => setAdjustment(null)} />}
  </div>;
}
