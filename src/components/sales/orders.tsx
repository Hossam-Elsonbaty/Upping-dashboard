"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listOrders, exportOrders } from "@/lib/api/orders";
import { statuses } from "@/lib/sales";
import { formatCurrency, formatDate } from "@/lib/i18n";
import { rowsToggled, selectRows } from "@/store/table-selection";
import { soundChanged } from "@/store/order-badge";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useLanguage } from "../providers";
import { CatalogHeading, PageControls, SearchBox, useListUrl } from "../catalog/common";
import { ErrorState, LoadingState, fieldStyles, secondaryButton, primaryButton } from "../ui";
import { card, row, ExportButton, OrderPill } from "./shared";
import { enableSound } from "./order-badge";
export function Orders() {
  const { t, locale } = useLanguage(),
    url = useListUrl(),
    dispatch = useAppDispatch();
  const selected = useAppSelector((s) => selectRows(s, "orders")),
    sound = useAppSelector((s) => s.orderBadge.sound);
  const [showFilters, setShowFilters] = useState(false);
  const filters = { ...Object.fromEntries(url.params), q: url.query, page: url.page, limit: 10 };
  const query = useQuery({
    queryKey: ["orders", "list", filters],
    queryFn: () => listOrders(filters),
    refetchInterval: 60000,
  });
  return (
    <>
      <CatalogHeading
        title={t("orders")}
        description={t("ordersIntro")}
        action={<ExportButton name="orders" load={() => exportOrders(filters)} />}
      />
      <section className={card}>
        <div className={row}>
          {(["all", ...statuses] as const).map((s) => {
            const active = (url.params.get("status") || "all") === s;
            return (
              <button
                className={active ? primaryButton : secondaryButton}
                aria-pressed={active}
                key={s}
                onClick={() => url.update({ status: s === "all" ? null : s })}
              >
                {t(s)}{" "}
                {query.data &&
                  (s === "all"
                    ? Object.values(query.data.counts).reduce((a, b) => a + b, 0)
                    : query.data.counts[s])}
              </button>
            );
          })}
        </div>
        <SearchBox label={t("orderSearch")} value={url.search} onChange={url.setSearch} />
        <button className={secondaryButton + " justify-self-start sm:hidden"} aria-controls="order-filters" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>{t("filters")}</button>
        <div id="order-filters" className={(showFilters ? "grid" : "hidden") + " gap-3 sm:grid sm:grid-cols-2 xl:grid-cols-4"}>
          {(["channel", "paymentStatus", "from", "to"] as const).map((k) => (
            <label key={k} className="grid min-w-0 gap-1 text-sm font-semibold">
              {t(k === "from" ? "fromDate" : k === "to" ? "toDate" : k)}
              {k === "from" || k === "to" ? (
                <input
                  className={fieldStyles}
                  type="date"
                  value={url.params.get(k) ?? ""}
                  onChange={(e) => url.update({ [k]: e.target.value })}
                />
              ) : (
                <select
                  className={fieldStyles}
                  value={url.params.get(k) ?? ""}
                  onChange={(e) => url.update({ [k]: e.target.value })}
                >
                  <option value="">{t("all")}</option>
                  {(k === "channel"
                    ? (["online", "pos"] as const)
                    : (["pending", "collected", "refunded"] as const)
                  ).map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              )}
            </label>
          ))}
        </div>
        <div className={row}>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => {
                if (e.target.checked) enableSound();
                dispatch(soundChanged(e.target.checked));
              }}
            />
            {t("sound")}
          </label>
          {url.params.size > 0 && (
            <button className={secondaryButton} onClick={url.reset}>
              {t("resetFilters")}
            </button>
          )}
        </div>
      </section>
      {selected.length > 0 && (
        <div className={row}>
          <strong>
            {t("selectedOrders")} ({selected.length})
          </strong>
          {(["invoice", "packing"] as const).map((kind) => (
            <Link
              key={kind}
              className={secondaryButton}
              href={"/orders/print?kind=" + kind + "&ids=" + selected.join(",")}
            >
              {t(kind)}
            </Link>
          ))}
        </div>
      )}
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : (
        <section className={card} data-testid="orders-list">
          {!query.data.items.length && <p>{t("noResults")}</p>}
          {query.data.items.map((o) => (
            <div
              key={o.orderNumber}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-sand-200 pb-3 last:border-0"
            >
              <label className="grid size-11 place-items-center">
                <input
                  aria-label={o.orderNumber}
                  type="checkbox"
                  checked={selected.includes(o.orderNumber)}
                  onChange={() => dispatch(rowsToggled({ table: "orders", ids: [o.orderNumber] }))}
                />
              </label>
              <div className="min-w-0">
                <Link
                  className="inline-flex min-h-11 items-center font-bold text-green-900 underline"
                  href={"/orders/" + o.orderNumber}
                >
                  {o.orderNumber}
                </Link>
                <p>{o.contactName}</p>
                <small>{formatDate(o.placedAt, locale)}</small>
              </div>
              <div className="grid justify-items-end gap-2">
                <OrderPill status={o.status} />
                <strong>{formatCurrency(o.total, locale, 2)}</strong>
              </div>
            </div>
          ))}
          <PageControls {...query.data} change={(p) => url.update({ page: String(p) })} />
        </section>
      )}
    </>
  );
}
