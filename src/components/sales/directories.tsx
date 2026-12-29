"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCustomer, listCustomers, exportCustomers } from "@/lib/api/customers";
import { listReviews, moderateReviews } from "@/lib/api/reviews";
import { listSubscribers, unsubscribe, exportSubscribers } from "@/lib/api/newsletter";
import type { Review } from "@/lib/api/sales-types";
import { formatDate, formatCurrency } from "@/lib/i18n";
import { useLanguage } from "../providers";
import { CatalogHeading, PageControls, SearchBox, useListUrl } from "../catalog/common";
import { ConfirmDialog, ErrorState, LoadingState, primaryButton, secondaryButton } from "../ui";
import { card, row, Section, OrderPill, ExportButton, useSalesAction } from "./shared";
export function Customers() {
  const { locale, t } = useLanguage(),
    url = useListUrl(),
    filters = { page: url.page, q: url.query, limit: 12 };
  const query = useQuery({ queryKey: ["customers", "list", filters], queryFn: () => listCustomers(filters) });
  return (
    <>
      <CatalogHeading
        title={t("customers")}
        description={t("customerIntro")}
        action={<ExportButton name="customers" load={() => exportCustomers(filters)} />}
      />
      <SearchBox label={t("search")} value={url.search} onChange={url.setSearch} />
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : (
        <div className={card} data-testid="customers-list">
          {query.data.items.map((c) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 pb-3"
              key={c.id}
            >
              <div>
                <Link
                  className="inline-flex min-h-11 items-center font-bold text-green-900 underline"
                  href={"/customers/" + c.id}
                >
                  {c.name}
                </Link>
                <p>{c.email}</p>
                {c.phone && <bdi>{c.phone}</bdi>}
              </div>
              <div>
                <p>
                  {t("orders")} · {c.ordersCount}
                </p>
                <p>
                  {t("spent")} · {formatCurrency(c.totalSpent, locale, 2)}
                </p>
                <small>
                  {t("lastOrder")} · {c.lastOrder ? formatDate(c.lastOrder, locale) : "—"}
                </small>
              </div>
            </div>
          ))}
          {!query.data.items.length && <p>{t("noResults")}</p>}
          <PageControls {...query.data} change={(p) => url.update({ page: String(p) })} />
        </div>
      )}
    </>
  );
}
export function CustomerDetail({ id }: { id: string }) {
  const { locale, t } = useLanguage(),
    query = useQuery({ queryKey: ["customers", id], queryFn: () => getCustomer(id) });
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  const c = query.data;
  return (
    <>
      <Link href="/customers" className="text-green-900 underline">
        {t("customers")}
      </Link>
      <h1 className="text-3xl font-bold">{c.name}</h1>
      <Section title={t("contact")}>
        <p>{c.email}</p>
        {c.phone && <bdi>{c.phone}</bdi>}
        {c.address && <p>{c.address}</p>}
      </Section>
      <Section title={t("orderHistory")}>
        {c.orders.map((o) => (
          <div className={row} key={o.orderNumber}>
            <Link
              className="inline-flex min-h-11 items-center font-bold text-green-900 underline"
              href={"/orders/" + o.orderNumber}
            >
              {o.orderNumber}
            </Link>
            <OrderPill status={o.status} />
            <bdi>{formatCurrency(o.total, locale, 2)}</bdi>
          </div>
        ))}
      </Section>
    </>
  );
}
export function Reviews() {
  const { locale, t } = useLanguage(),
    url = useListUrl(),
    job = useSalesAction();
  const tab = url.params.get("status") || "pending",
    filters = { page: url.page, status: tab, limit: 12 };
  const [ids, setIds] = useState<string[]>([]);
  const query = useQuery({ queryKey: ["reviews", filters], queryFn: () => listReviews(filters) });
  function buttons(target: string[]) {
    return (["published", "hidden"] as const)
      .filter((s) => s !== tab)
      .map((s) => (
        <button
          key={s}
          className={secondaryButton}
          disabled={!target.length || job.isPending}
          onClick={() => job.mutate(() => moderateReviews(target, s), { onSuccess: () => setIds([]) })}
        >
          {t(s === "published" ? "approve" : "hide")}
        </button>
      ));
  }
  return (
    <>
      <CatalogHeading title={t("reviews")} description={t("reviewIntro")} />
      <div className={row}>
        {(["pending", "published", "hidden"] as Review["status"][]).map((s) => (
          <button
            key={s}
            aria-pressed={s === tab}
            className={s === tab ? primaryButton : secondaryButton}
            onClick={() => {
              setIds([]);
              url.update({ status: s });
            }}
          >
            {t(s)}
          </button>
        ))}
      </div>
      {ids.length > 0 && (
        <div className={row}>
          <strong>{ids.length}</strong>
          {buttons(ids)}
        </div>
      )}
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : (
        <div className={card} data-testid="reviews-list">
          {query.data.items.map((r) => (
            <article key={r.id} className="grid gap-2 border-b border-sand-200 pb-3">
              <label className="flex min-h-11 items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  checked={ids.includes(r.id)}
                  onChange={() =>
                    setIds(ids.includes(r.id) ? ids.filter((id) => id !== r.id) : [...ids, r.id])
                  }
                />
                {r.product[locale]}
              </label>
              <p>
                {r.authorName} · {r.rating}/5 {r.verifiedBuyer && " · " + t("verifiedBuyer")}
              </p>
              <p dir="auto">{r.body[locale] || r.body.en || r.body.ar}</p>
              <div className={row}>{buttons([r.id])}</div>
            </article>
          ))}
          {!query.data.items.length && <p>{t("noResults")}</p>}
          <PageControls {...query.data} change={(p) => url.update({ page: String(p) })} />
        </div>
      )}
    </>
  );
}
export function Newsletter() {
  const { locale, t } = useLanguage(),
    url = useListUrl(),
    job = useSalesAction(),
    [id, setId] = useState("");
  const filters = { q: url.query, page: url.page, limit: 12 };
  const query = useQuery({ queryKey: ["newsletter", filters], queryFn: () => listSubscribers(filters) });
  return (
    <>
      <CatalogHeading
        title={t("newsletter")}
        description={t("newsletterIntro")}
        action={<ExportButton name="newsletter" load={() => exportSubscribers(filters)} />}
      />
      <SearchBox label={t("search")} value={url.search} onChange={url.setSearch} />
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : (
        <div className={card} data-testid="newsletter-list">
          {query.data.items.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 pb-3"
            >
              <div>
                <strong>{s.email}</strong>
                <p>
                  {s.locale.toUpperCase()} · {formatDate(s.subscribedAt, locale)} ·{" "}
                  {t(s.unsubscribedAt ? "unsubscribed" : "subscribed")}
                </p>
              </div>
              {!s.unsubscribedAt && (
                <button className={secondaryButton} onClick={() => setId(s.id)}>
                  {t("unsubscribe")}
                </button>
              )}
            </div>
          ))}
          {!query.data.items.length && <p>{t("noResults")}</p>}
          <PageControls {...query.data} change={(p) => url.update({ page: String(p) })} />
        </div>
      )}
      {id && (
        <ConfirmDialog
          open
          title={t("unsubscribe")}
          description={query.data?.items.find((s) => s.id === id)?.email ?? ""}
          action={t("unsubscribe")}
          onOpenChange={(open) => {
            if (!open) setId("");
          }}
          onConfirm={() => job.mutate(() => unsubscribe(id), { onSuccess: () => setId("") })}
        />
      )}
    </>
  );
}
