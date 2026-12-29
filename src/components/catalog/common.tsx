"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { CircleCheck, CircleX, Info, TriangleAlert, ImageIcon, Search } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { listBrands } from "@/lib/api/brands";
import { listCategories } from "@/lib/api/categories";
import type { ApiError, Page } from "@/lib/api/client";
import type { TaxonomyRow } from "@/lib/api/catalog-types";
import { messages } from "@/lib/i18n";
import { useLanguage } from "../providers";
import { fieldStyles, secondaryButton } from "../ui";

export function CatalogHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0"><h1 className="text-[clamp(1.65rem,4vw,2.15rem)] leading-tight font-bold tracking-tight">{title}</h1><p className="mt-1.5 text-muted">{description}</p></div>
    {action}
  </div>;
}

export function CatalogImage({ src, alt = "", className = "size-11 rounded-md", sizes = "48px", eager = false }: { src?: string; alt?: string; className?: string; sizes?: string; eager?: boolean }) {
  return <div className={"relative grid shrink-0 place-items-center overflow-hidden bg-green-50 text-muted " + className}>
    {src ? <Image src={src} alt={alt} fill sizes={sizes} loading={eager ? "eager" : undefined} unoptimized className="object-cover" /> : <ImageIcon size={19} aria-hidden="true" />}
  </div>;
}

export function StatusPill({ children, tone = "neutral" }: { children: ReactNode; tone?: "positive" | "warning" | "danger" | "neutral" }) {
  const Icon = { positive: CircleCheck, warning: TriangleAlert, danger: CircleX, neutral: Info }[tone];
  const colors = {
    positive: "bg-success-bg text-success", warning: "bg-warning-bg text-warning",
    danger: "bg-error-bg text-error", neutral: "bg-green-50 text-muted",
  };
  return <span className={"inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold whitespace-nowrap " + colors[tone]}><Icon size={15} aria-hidden="true" />{children}</span>;
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return <div className="relative min-w-0">
    <label htmlFor={id} className="sr-only">{label}</label>
    <Search size={17} className="pointer-events-none absolute start-3 top-3.5 text-muted" aria-hidden="true" />
    <input id={id} type="search" className={fieldStyles + " ps-10"} value={value} placeholder={label} onChange={(event) => onChange(event.target.value)} />
  </div>;
}

export function useListUrl() {
  const params = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const currentQuery = params.get("q") ?? "";
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [draft, setDraft] = useState<{ origin: string; value: string } | null>(null);
  const update = useCallback((updates: Record<string, string | null | undefined>) => {
    const url = new URL(location.href);
    if (!Object.hasOwn(updates, "page")) url.searchParams.delete("page");
    for (const [name, value] of Object.entries(updates)) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    window.history.replaceState(null, "", url.href);
  }, []);
  useEffect(() => {
    // A delayed replaceState during a slow navigation can cancel the link transition.
    const cancelSearch = () => { if (timeout.current) clearTimeout(timeout.current); };
    const onLink = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]") &&
          !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) cancelSearch();
    };
    document.addEventListener("click", onLink, true);
    return () => {
      document.removeEventListener("click", onLink, true);
      cancelSearch();
    };
  }, []);
  return {
    params, page, query: currentQuery, search: draft?.origin === currentQuery ? draft.value : currentQuery,
    setSearch(value: string) {
      setDraft({ origin: currentQuery, value });
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = setTimeout(() => update({ q: value.trim() }), 300);
    },
    update,
    reset() {
      if (timeout.current) clearTimeout(timeout.current);
      setDraft(null);
      window.history.replaceState(null, "", location.pathname);
    },
  };
}

export function PageControls({ page, pages, total, change }: { page: number; pages: number; total: number; change: (page: number) => void }) {
  const { t } = useLanguage();
  if (total === 0) return null;
  return <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
    <span aria-live="polite">{t("page")} {page} {t("of")} {pages} · {total}</span>
    <div className="flex gap-2">
      <button type="button" className={secondaryButton} disabled={page <= 1} onClick={() => change(page - 1)}>{t("prev")}</button>
      <button type="button" className={secondaryButton} disabled={page >= pages} onClick={() => change(page + 1)}>{t("next")}</button>
    </div>
  </div>;
}

async function listTaxonomy(load: typeof listCategories) {
  const first: Page<TaxonomyRow> = await load({ page: 1, limit: 100 });
  const rest = await Promise.all(Array.from({ length: first.pages - 1 }, (_, index) => load({ page: index + 2, limit: 100 })));
  return first.items.concat(rest.flatMap((result) => result.items));
}

export function useTaxonomies(enabled = true) {
  const categories = useQuery({ enabled, queryKey: ["categories", "options"], queryFn: () => listTaxonomy(listCategories) });
  const brands = useQuery({ enabled, queryKey: ["brands", "options"], queryFn: () => listTaxonomy(listBrands) });
  return { categories, brands };
}

export function messageKey(value: string | undefined, fallback: keyof typeof messages.en = "requestError") {
  return value && Object.hasOwn(messages.en, value) ? value as keyof typeof messages.en : fallback;
}

export function apiMessage(error: ApiError) {
  if (error.status === 403) return "forbidden";
  if (error.status === 429) return "rateLimited";
  if (error.fields?.usedIn) return "mediaUsed";
  return messageKey(Object.values(error.fields ?? {})[0], error.status === 422 ? "checkForm" : "requestError");
}

export const storefrontBase = process.env.NEXT_PUBLIC_STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3001";
