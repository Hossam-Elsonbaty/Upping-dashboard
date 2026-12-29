"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { Controller, useFormContext, type FieldPath, type FieldValues } from "react-hook-form";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Page } from "@/lib/api/client";
import type { DiscountKind, MarketingFilters, Schedule, ScheduleStatus } from "@/lib/api/marketing-types";
import { formatCurrency } from "@/lib/i18n";
import { DataTable, type Column } from "../data-table";
import { useLanguage, useNavigationGuard } from "../providers";
import { BilingualField, fieldStyles, FormField, panelStyles, secondaryButton } from "../ui";
import { CatalogHeading, messageKey, SearchBox, StatusPill, useListUrl } from "../catalog/common";
import { fromCairoInput, toCairoInput, type LabelKey } from "../catalog/product-form-fields";

const statuses = ["active", "scheduled", "ended", "inactive"] as const;

export function useMarketingList<T>(key: string, fetch: (filters: MarketingFilters) => Promise<Page<T>>) {
  const url = useListUrl();
  const status = statuses.find((option) => option === url.params.get("status"));
  const filters = { page: url.page, limit: 12, q: url.query, status };
  const query = useQuery({ queryKey: [key, "list", filters], queryFn: () => fetch(filters) });
  return { url, query, status };
}

export function MarketingList<T>({ title, intro, action, list, columns, rowKey, includeInactive = true }: {
  title: LabelKey; intro: LabelKey; action?: ReactNode; list: ReturnType<typeof useMarketingList<T>>;
  columns: Column<T>[]; rowKey: (row: T) => string; includeInactive?: boolean;
}) {
  const { t } = useLanguage();
  const { query, url, status } = list;
  const filterActive = Boolean(url.query || status);
  return <>
    <CatalogHeading title={t(title)} description={t(intro)} action={action} />
    <div className={panelStyles + " flex flex-wrap items-center gap-3 p-3 sm:p-4"}>
      <div className="w-full max-w-sm"><SearchBox label={t("search") + " · " + t(title)} value={url.search} onChange={url.setSearch} /></div>
      <select className={fieldStyles + " w-full sm:w-auto"} aria-label={t("status")} value={status ?? ""} onChange={(event) => url.update({ status: event.target.value })}>
        <option value="">{t("allStatuses")}</option>
        {statuses.filter((value) => value !== "inactive" || includeInactive).map((value) => <option key={value} value={value}>{t(value)}</option>)}
      </select>
      {filterActive && <button className={secondaryButton} type="button" onClick={url.reset}>{t("resetFilters")}</button>}
    </div>
    <DataTable caption={t(title)} columns={columns} rows={query.data?.items ?? []} rowKey={rowKey} loading={query.isPending} error={query.isError} retry={() => void query.refetch()}
      emptyAction={filterActive ? <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button> : action}
      pagination={query.data && { ...query.data, change: (page) => url.update({ page: String(page) }) }} />
  </>;
}

export function MarketingBreadcrumb({ area, current }: { area: "banners" | "offers"; current: string }) {
  const { t } = useLanguage();
  return <nav className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-muted" aria-label={t("marketingNav")}>
    <Link href={"/" + area} className="inline-flex min-h-11 items-center font-semibold hover:underline">{t(area)}</Link>
    <ChevronRight aria-hidden="true" className="rtl:rotate-180" size={15} /><span aria-current="page" className="break-words">{current}</span>
  </nav>;
}

export function ScheduleBadge({ status }: { status: ScheduleStatus }) {
  const { t } = useLanguage();
  return <StatusPill tone={status === "active" ? "positive" : status === "scheduled" ? "warning" : "neutral"}>{t(status)}</StatusPill>;
}

export function ScheduleCell({ startsAt, endsAt }: Pick<Schedule, "startsAt" | "endsAt">) {
  const { locale, t } = useLanguage();
  if (!startsAt && !endsAt) return <span className="text-muted">{t("noSchedule")}</span>;
  const formatter = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo", numberingSystem: "latn",
  });
  return <div className="min-w-[10rem] text-muted">
    {startsAt && <time dateTime={startsAt} className="relative block"><span className="sr-only">{t("startsAt")} </span>{formatter.format(new Date(startsAt))}</time>}
    {endsAt && <time dateTime={endsAt} className="relative block"><span className="sr-only">{t("endsAt")} </span>{formatter.format(new Date(endsAt))}</time>}
  </div>;
}

export function DiscountText({ type, value }: { type: DiscountKind; value: number }) {
  const { locale } = useLanguage();
  const percent = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { numberingSystem: "latn", style: "percent", maximumFractionDigits: 2 });
  return <bdi className="whitespace-nowrap font-semibold">{type === "percent" ? percent.format(value / 100) : formatCurrency(value, locale)}</bdi>;
}

export function useFormGuard(dirty: boolean) {
  const { setDirty } = useNavigationGuard();
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
}

export function MarketingPair<T extends FieldValues>({ name, label, required, multiline }: {
  name: keyof T & string; label: LabelKey; required?: boolean; multiline?: boolean;
}) {
  const { t } = useLanguage();
  const form = useFormContext<T>();
  const path = (language: "en" | "ar") => (name + "." + language) as FieldPath<T>;
  const error = (language: "en" | "ar") => {
    const message = form.getFieldState(path(language), form.formState).error?.message;
    return message ? t(messageKey(message, "checkForm")) : undefined;
  };
  return <BilingualField label={t(label)} errors={{ en: error("en"), ar: error("ar") }} required={required}>
    {(language, attributes) => {
      const props = { ...attributes, ...form.register(path(language)), lang: language, dir: language === "ar" ? "rtl" : "ltr", className: fieldStyles };
      return multiline ? <textarea {...props} rows={3} /> : <input {...props} />;
    }}
  </BilingualField>;
}

export function DateInput({ label, value, onChange, required, error }: {
  label: string; value: string | null; onChange: (value: string | null) => void; required?: boolean; error?: string;
}) {
  const { locale } = useLanguage();
  return <FormField label={label} required={required} error={error}>{(attributes) =>
    <input {...attributes} className={fieldStyles + " max-w-full"} lang={locale} type="datetime-local" dir="ltr" value={toCairoInput(value)}
      onChange={(event) => onChange(fromCairoInput(event.target.value))} />
  }</FormField>;
}

export function ScheduleFields<T extends Schedule>() {
  const { t } = useLanguage();
  const form = useFormContext<T>();
  return <fieldset className="grid min-w-0 gap-3">
    <legend className="mb-2 font-bold">{t("schedule")}</legend>
    <p className="text-sm text-muted">{t("scheduleIntro")}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {(["startsAt", "endsAt"] as const).map((label) => <Controller key={label} control={form.control} name={label as FieldPath<T>}
        render={({ field, fieldState }) => <DateInput label={t(label)} value={field.value as string | null} onChange={field.onChange}
          error={fieldState.error?.message ? t(messageKey(fieldState.error.message, "invalidSchedule")) : undefined} />} />)}
    </div>
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-green-900" {...form.register("isActive" as FieldPath<T>)} />{t("active")}</label>
  </fieldset>;
}
