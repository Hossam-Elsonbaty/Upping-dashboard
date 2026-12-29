"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "./providers";
import { EmptyState, ErrorState, LoadingState, panelStyles, secondaryButton } from "./ui";

export type Column<T> = { id: string; heading: ReactNode; cell: (row: T) => ReactNode };

export function DataTable<T>({ caption, columns, rows, rowKey, loading, error, retry, emptyAction, pagination, compact = false }: {
  caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string;
  loading?: boolean; error?: boolean; retry?: () => void; emptyAction?: ReactNode;
  pagination?: { page: number; pages: number; total: number; change: (page: number) => void };
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const padding = compact ? "px-2 sm:px-4" : "px-4";
  return (
    <div className={panelStyles + " min-w-0 overflow-hidden"}>
      {loading ? <LoadingState /> : error && retry ? <ErrorState retry={retry} /> : rows.length === 0 ? <EmptyState action={emptyAction} /> : (
        <div tabIndex={0} role="region" aria-label={caption} className="max-h-[70dvh] max-w-full overflow-auto focus-visible:outline-offset-[-3px]">
          <table className="w-full border-separate border-spacing-0 text-start text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="sticky top-0 z-10 bg-green-50 text-muted">
              <tr>{columns.map(({ id, heading }) => <th key={id} scope="col" className={"border-b border-sand-200 py-3 text-start font-semibold " + padding + (compact ? "" : " whitespace-nowrap")}>{heading}</th>)}</tr>
            </thead>
            <tbody>{rows.map((row) => <tr key={rowKey(row)} className="hover:bg-sand-50">
              {columns.map(({ id, cell }) => <td key={id} className={"border-b border-sand-200 py-2.5 text-start " + padding}>{cell(row)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      )}
      {pagination && pagination.total > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 px-4 py-3 text-sm">
        <span aria-live="polite">{t("page")} {pagination.page} {t("of")} {pagination.pages} · {pagination.total}</span>
        <div className="flex gap-2">
          <button type="button" aria-label={t("prev")} className={secondaryButton} disabled={pagination.page <= 1} onClick={() => pagination.change(pagination.page - 1)}><ChevronLeft size={16} className="rtl:rotate-180" /></button>
          <button type="button" aria-label={t("next")} className={secondaryButton} disabled={pagination.page >= pagination.pages} onClick={() => pagination.change(pagination.page + 1)}><ChevronRight size={16} className="rtl:rotate-180" /></button>
        </div>
      </div>}
    </div>
  );
}
