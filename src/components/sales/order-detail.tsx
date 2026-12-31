"use client";
import { Logo } from "@/components/logo";
import { getSettings } from "@/lib/api/settings";
import { printLogoUrlSchema } from "@/lib/admin-validation";
import Link from "next/link";
import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { changeOrderStatus, collectOrderPayment, getInvoice, getOrder, saveOrderNote } from "@/lib/api/orders";
import type { Order, StatusChange } from "@/lib/api/sales-types";
import type { OrderStatus } from "@/lib/api/dashboard";
import { messages, formatDate, formatCurrency, type Locale } from "@/lib/i18n";
import { contactLinks, nextStatuses, statuses } from "@/lib/sales";
import { hasPermission } from "@/lib/permissions";
import { useAuth } from "../auth-provider";
import { CatalogImage } from "../catalog/common";
import { useLanguage } from "../providers";
import { Dialog, ErrorState, LoadingState, fieldStyles, destructiveButton, primaryButton, secondaryButton } from "../ui";
import { card, row, OrderPill, Section, useSalesAction } from "./shared";

function Lines({ order, locale, packing = false }: { order: Order; locale: Locale; packing?: boolean }) {
  const m = messages[locale];
  return (
    <Section title={m.items}>
      {order.items.map((line) => (
        <div className="flex flex-wrap items-center gap-3" key={line.variantId}>
          <CatalogImage src={line.image} />
          <div className="grow">
            <strong>{line.name[locale]}</strong>
            <p>
              {line.label[locale]} · {m.qty} {line.quantity}
            </p>
          </div>
          {!packing && (
            <div>
              {m.linePrice} {formatCurrency(line.unitPrice, locale, 2)}
              <p>
                {m.total} {formatCurrency(line.lineTotal, locale, 2)}
              </p>
            </div>
          )}
        </div>
      ))}
    </Section>
  );
}
function Totals({ order, locale }: { order: Order; locale: Locale }) {
  const m = messages[locale];
  return (
    <Section title={m.payment}>
      <dl className="grid gap-2">
        {(
          [
            ["subtotal", order.subtotal],
            ["discountValue", order.discount],
            ["shipping", order.shipping],
            ["vat", order.vatAmount],
            ["total", order.total],
          ] as const
        ).map(([k, v]) => (
          <div className="flex justify-between gap-2" key={k}>
            <dt>{m[k]}</dt>
            <dd>{formatCurrency(v, locale, 2)}</dd>
          </div>
        ))}
      </dl>
      <p>
        {m[order.paymentMethod]} · {m[order.paymentStatus]} {order.promoCode && " · " + order.promoCode}
      </p>
    </Section>
  );
}
export function PrintOrders() {
  const { user } = useAuth();
  const settings = useQuery({
    queryKey: ["settings", "form"],
    queryFn: getSettings,
    enabled: hasPermission(user, ["settings.manage"]),
  });
  const params = useSearchParams(),
    { t } = useLanguage(),
    ids = [...new Set((params.get("ids") ?? "").split(",").filter(Boolean))];
  const packing = params.get("kind") === "packing";
  const queries = useQueries({
    queries: ids.map((id) => ({ queryKey: ["orders", id, "invoice"], queryFn: () => getInvoice(id) })),
  });
  if (!ids.length) return <p>{t("noResults")}</p>;
  if (queries.some((q) => q.isPending)) return <LoadingState />;
  if (queries.some((q) => q.isError))
    return <ErrorState retry={() => queries.forEach((q) => void q.refetch())} />;
  if (settings.isLoading && queries.some(q => !q.data?.store.printLogoUrl)) return <LoadingState />;
  return (
    <div className="print-orders grid gap-4">
      <button className={primaryButton + " justify-self-start print:hidden"} onClick={() => window.print()}>
        {t("printDoc")}
      </button>
      {queries.map(({ data }) => {
        if (!data) return null;
        const { order: o, store } = data;
        const logoUrl = store.printLogoUrl ?? settings.data?.printLogoUrl ?? "";
        const safeLogoUrl = printLogoUrlSchema.safeParse(logoUrl).success ? logoUrl : "";
        const m = messages[o.locale];
        return (
          <article
            key={o.orderNumber}
            lang={o.locale}
            dir={o.locale === "ar" ? "rtl" : "ltr"}
            className={card + " print-document"}
          >
            <div className="grid gap-1"><Logo variant="green" src={safeLogoUrl} /><strong className="text-green-900">{store.storeName[o.locale]}</strong>
              <span>{store.address[o.locale]}</span><span><bdi>{store.contactEmail}</bdi> · <bdi>{store.contactPhone}</bdi></span></div>
            <h1 className="text-3xl font-bold">{packing ? m.packing : m.invoice}</h1>
            <strong>{o.orderNumber}</strong>
            <p>{formatDate(o.placedAt, o.locale)}</p>
            <Section title={m.customer}>
              <p>{o.contactName}</p>
              {o.shippingAddress && <p>{o.shippingAddress}</p>}
              {o.contactPhone && <bdi>{o.contactPhone}</bdi>}
            </Section>
            <Lines order={o} locale={o.locale} packing={packing} />
            {!packing && <Totals order={o} locale={o.locale} />}
          </article>
        );
      })}
    </div>
  );
}
const actions = {
  shipped: "ship",
  out_for_delivery: "out_for_delivery",
  delivered: "deliver",
  cancelled: "cancelOrder",
  refunded: "refund",
  placed: "placed",
  collect: "collect",
  note: "internalNote",
} as const;
type Action = OrderStatus | "collect" | "note";
function ActionForm({ order, action, close }: { order: Order; action: Action; close: () => void }) {
  const { t } = useLanguage(),
    job = useSalesAction();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !job.isPending) close();
      }}
      title={t(actions[action])}
      description={order.orderNumber}
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          job.mutate(
            () =>
              action === "collect"
                ? collectOrderPayment(order.orderNumber)
                : action === "note"
                  ? saveOrderNote(order.orderNumber, values.note)
                  : changeOrderStatus(order.orderNumber, { ...values, status: action, ...(action === "refunded" && {restock: values.restock === "on"}) } as StatusChange),
            { onSuccess: close },
          );
        }}
      >
        {action === "shipped" &&
          (["carrier", "trackingNumber", "trackingUrl"] as const).map((key) => (
            <label className="grid gap-1" key={key}>
              {t(key)}
              <input
                className={fieldStyles}
                name={key}
                required={key !== "trackingUrl"}
                type={key === "trackingUrl" ? "url" : "text"}
              />
            </label>
          ))}
        {action === "refunded" && <label><input type="checkbox" name="restock" /> {t("restockRefund")}</label>}
        {action !== "collect" && (
          <label className="grid gap-1">
            {t(action === "note" ? "internalNote" : "reason")}
            <textarea
              className={fieldStyles}
              name="note"
              required={action === "cancelled"}
              defaultValue={action === "note" ? order.internalNote : ""}
            />
          </label>
        )}
        <div className={row}>
          <button className={action === "cancelled" || action === "refunded" ? destructiveButton : primaryButton} disabled={job.isPending}>
            {t("confirmAction")}
          </button>
          <button type="button" className={secondaryButton} onClick={close}>
            {t("cancel")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function OrderDetail({ id }: { id: string }) {
  const { t, locale } = useLanguage(),
    { user } = useAuth(),
    [action, setAction] = useState<Action | null>(null);
  const query = useQuery({ queryKey: ["orders", id], queryFn: () => getOrder(id) });
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  const o = query.data,
    manage = hasPermission(user, ["orders.manage"]),
    links = o.contactPhone && contactLinks(o.contactPhone, id, o.locale);
  return (
    <>
      <Link className="font-semibold text-green-900 underline" href="/orders">
        {t("orders")}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{id}</h1>
          <p>
            {formatDate(o.placedAt, locale)} · {t(o.channel)}
          </p>
        </div>
        <OrderPill status={o.status} />
      </div>
      <div className={row}>
        {(["invoice", "packing"] as const).map((k) => (
          <Link className={secondaryButton} key={k} href={"/orders/print?kind=" + k + "&ids=" + id}>
            {t(k)}
          </Link>
        ))}
      </div>
      <Section title={t("status")}>
        <ol className={row}>
          {statuses.slice(0, 4).map((s, i) => (
            <li
              key={s}
              aria-current={o.status === s ? "step" : undefined}
              className={o.history.some((h) => h.status === s) ? "font-bold text-green-900" : "text-muted"}
            >
              {i + 1}. {t(s)}
            </li>
          ))}
        </ol>
        <div className={row}>
          {statuses
            .slice(1)
            .filter((s) => manage || !["cancelled", "refunded"].includes(s))
            .map((s) => (
              <button
                key={s}
                className={secondaryButton}
                disabled={!nextStatuses[o.status].includes(s)}
                onClick={() => setAction(s)}
              >
                {t(actions[s])}
              </button>
            ))}
        </div>
      </Section>
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <Lines order={o} locale={locale} />
          <Section title={t("contact")}>
            <strong>{o.contactName}</strong>
            {o.shippingAddress && <p>{o.shippingAddress}</p>}
            {links && (
              <>
                <bdi>{o.contactPhone}</bdi>
                <div className={row}>
                  <a className={primaryButton} href={links.call}>
                    {t("call")}
                  </a>
                  <a className={secondaryButton} href={links.whatsapp}>
                    {t("whatsapp")}
                  </a>
                </div>
              </>
            )}
          </Section>
          <Section title={t("tracking")}>
            <p>{[o.carrier, o.trackingNumber].filter(Boolean).join(" · ") || "—"}</p>
            {o.trackingUrl && (
              <a className="break-all text-green-900 underline" href={o.trackingUrl}>
                {o.trackingUrl}
              </a>
            )}
          </Section>
        </div>
        <div className="grid min-w-0 gap-4">
          <Totals order={o} locale={locale} />
          {manage &&
            o.paymentMethod === "cod" &&
            o.paymentStatus === "pending" &&
            o.status !== "cancelled" && (
              <button className={primaryButton} onClick={() => setAction("collect")}>
                {t("collect")}
              </button>
            )}
          <Section title={t("customerNotes")}>
            <p>{o.notes || "—"}</p>
          </Section>
          <Section title={t("internalNote")}>
            <p>{o.internalNote || "—"}</p>
            {manage && (
              <button className={secondaryButton} onClick={() => setAction("note")}>
                {t("internalNote")}
              </button>
            )}
          </Section>
        </div>
      </div>
      <Section title={t("timeline")}>
        <ol className="grid gap-3">
          {o.history.map((h, i) => (
            <li key={i}>
              <strong>{t(h.status)}</strong> · {h.by} ·{" "}
              {new Intl.DateTimeFormat(locale, {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Cairo",
              }).format(new Date(h.at))}
              {h.note && <p>{h.note}</p>}
            </li>
          ))}
        </ol>
      </Section>
      {action && <ActionForm order={o} action={action} close={() => setAction(null)} />}
    </>
  );
}
