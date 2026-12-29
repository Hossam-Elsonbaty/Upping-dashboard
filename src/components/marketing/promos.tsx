"use client";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useOwnerDeletion } from "../owner-deletion";
import { listPromoRedemptions, listPromos, savePromo } from "@/lib/api/promos";
import type { Promo, PromoInput } from "@/lib/api/marketing-types";
import type { ApiError } from "@/lib/api/client";
import { promoSchema } from "@/lib/marketing-validation";
import { formatCurrency, formatDate } from "@/lib/i18n";
import { DataTable } from "../data-table";
import { useLanguage, useToast } from "../providers";
import { ConfirmDialog, Dialog, fieldStyles, FormField, iconButton, primaryButton, secondaryButton } from "../ui";
import { apiMessage, messageKey } from "../catalog/common";
import { DiscountText, MarketingList, MarketingPair, ScheduleBadge, ScheduleCell, ScheduleFields, useFormGuard, useMarketingList } from "./shared";

const numericFields = ["value", "minSubtotal", "maxDiscount", "usageLimit", "perUserLimit"] as const;

function PromoForm({ current, close }: { current?: Promo; close: () => void }) {
  const { t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const [discard, setDiscard] = useState(false);
  const form = useForm<PromoInput>({
    resolver: zodResolver(promoSchema),
    defaultValues: current ?? {
      code: "", description: { en: "", ar: "" }, type: "percent", value: 0, minSubtotal: null, maxDiscount: null,
      usageLimit: null, perUserLimit: null, startsAt: null, endsAt: null, isActive: true,
    },
  });
  useFormGuard(form.formState.isDirty);
  const save = useMutation({
    mutationFn: (input: PromoInput) => savePromo(input, current?.id),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["promo-codes"] }); notify(t("saved")); close(); },
    onError: (error: ApiError) => {
      for (const field of ["code", ...numericFields, "description.en", "description.ar", "startsAt", "endsAt"] as const) {
        if (error.fields?.[field]) form.setError(field, { message: error.fields[field] });
      }
      notify(t(apiMessage(error)));
    },
  });
  const error = (message?: string) => message ? t(messageKey(message, "checkForm")) : undefined;
  const requestClose = () => {
    if (save.isPending) return;
    if (form.formState.isDirty) setDiscard(true);
    else close();
  };
  return <>
    <Dialog open title={t(current ? "editPromo" : "addPromo")} onOpenChange={(open) => { if (!open) requestClose(); }}>
      <FormProvider {...form}><form className="grid gap-4" noValidate onSubmit={form.handleSubmit((input) => save.mutate(input))}>
        <FormField label={t("promoCode")} required error={error(form.formState.errors.code?.message)}>{(attributes) =>
          <input {...attributes} className={fieldStyles + " uppercase"} dir="ltr" {...form.register("code")} />}</FormField>
        <MarketingPair<PromoInput> name="description" label="description" multiline />
        <FormField label={t("discountType")} required>{(attributes) => <select {...attributes} className={fieldStyles} {...form.register("type")}>
          <option value="percent">{t("percent")}</option><option value="fixed">{t("fixed")}</option>
        </select>}</FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          {numericFields.map((field) => <FormField key={field} label={t(field === "value" ? "discountValue" : field)} required={field === "value"} error={error(form.formState.errors[field]?.message)}>
            {(attributes) => <input {...attributes} className={fieldStyles} type="number" dir="ltr" min="0" step={field === "perUserLimit" || field === "usageLimit" ? "1" : "0.01"}
              {...form.register(field, { setValueAs: (value) => value === "" || value === null ? (field === "value" ? 0 : null) : Number(value) })} />}
          </FormField>)}
        </div>
        <ScheduleFields<PromoInput> />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={requestClose}>{t("cancel")}</button>
          <button className={primaryButton} disabled={save.isPending}>{t(save.isPending ? "saving" : "save")}</button>
        </div>
      </form></FormProvider>
    </Dialog>
    <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={close} />
  </>;
}

function UsageDialog({ promo, close }: { promo: Promo; close: () => void }) {
  const [page, setPage] = useState(1);
  const { locale, t } = useLanguage();
  const usage = useQuery({ queryKey: ["promo-codes", "usage", promo.id, page], queryFn: () => listPromoRedemptions(promo.id, page) });
  return <Dialog open title={t("promoOrders")} description={promo.code + " · " + promo.usedCount} onOpenChange={(open) => { if (!open) close(); }}>
    <DataTable caption={t("promoOrders")} rows={usage.data?.items ?? []} rowKey={(item) => item.orderNumber} error={usage.isError} loading={usage.isPending} retry={() => void usage.refetch()}
      pagination={usage.data && { ...usage.data, change: setPage }} columns={[
        { id: "order", heading: t("order"), cell: (item) => <bdi>{item.orderNumber}</bdi> },
        { id: "date", heading: t("date"), cell: (item) => formatDate(item.placedAt, locale) },
        { id: "discount", heading: t("discountValue"), cell: (item) => <bdi className="whitespace-nowrap">{formatCurrency(item.discount, locale, 2)}</bdi> },
      ]} />
  </Dialog>;
}

export function PromoCodesPage() {
  const deletion = useOwnerDeletion("promo-codes");
  const { locale, t } = useLanguage();
  const [form, setForm] = useState<Promo | "new" | null>(null);
  const [usage, setUsage] = useState<Promo | null>(null);
  const list = useMarketingList("promo-codes", listPromos);
  return <>
    <MarketingList title="promos" intro="promoIntro" list={list} rowKey={(item) => item.id}
      action={<button className={primaryButton} onClick={() => setForm("new")}><Plus size={17} />{t("addPromo")}</button>}
      columns={[
        { id: "code", heading: t("promoCode"), cell: (item) => <div className="min-w-[10rem]"><bdi className="font-bold text-green-900">{item.code}</bdi><p className="text-muted">{item.description[locale]}</p></div> },
        { id: "value", heading: t("discountValue"), cell: (item) => <DiscountText {...item} /> },
        { id: "schedule", heading: t("schedule"), cell: (item) => <ScheduleCell {...item} /> },
        { id: "uses", heading: t("uses"), cell: (item) => <bdi className="whitespace-nowrap">{item.usedCount}{item.usageLimit !== null && " / " + item.usageLimit}</bdi> },
        { id: "status", heading: t("status"), cell: (item) => <ScheduleBadge status={item.status} /> },
        { id: "actions", heading: t("actions"), cell: (item) => <div className="flex">
          <button className={iconButton} aria-label={t("edit") + " · " + item.code} onClick={() => setForm(item)}><Pencil size={17} /></button>
          <button className={iconButton} aria-label={t("viewUsage") + " · " + item.code} onClick={() => setUsage(item)}><ClipboardList size={17} /></button>
          {deletion.owner && <button className={iconButton + " text-error"} disabled={deletion.busy} aria-label={t("delete") + " · " + item.code} onClick={() => void deletion.request(item.id, item.code)}><Trash2 size={17} /></button>}
        </div> },
      ]} />
    {form && <PromoForm current={form === "new" ? undefined : form} close={() => setForm(null)} />}
    {usage && <UsageDialog promo={usage} close={() => setUsage(null)} />}
    {deletion.dialog}
  </>;
}
