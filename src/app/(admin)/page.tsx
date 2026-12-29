"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type Column } from "@/components/data-table";
import { DataTable } from "@/components/data-table";
import { useAuth, RequirePermission } from "@/components/auth-provider";
import { useLanguage } from "@/components/providers";
import { ErrorState, LoadingState, panelStyles } from "@/components/ui";
import { getDashboardSummary, type DashboardSummary } from "@/lib/api/dashboard";
import { statuses } from "@/lib/sales";
import { hasPermission } from "@/lib/permissions";
import { formatCurrency, formatDate } from "@/lib/i18n";
import { CircleCheck, CircleX, Truck, Undo2, AlertTriangle, CalendarDays, CircleDollarSign, ClipboardList, Clock3, Star } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const statusIcons = { placed: Clock3, shipped: Truck, out_for_delivery: Truck, delivered: CircleCheck, cancelled: CircleX, refunded: Undo2 };
function StatusIcon({ status }: { status: keyof typeof statusIcons }) {
  const Icon = statusIcons[status];
  return <Icon aria-hidden="true" className="me-1 inline" size={15} />;
}

const statusStyles = {
  placed: "bg-green-100 text-green-900",
  shipped: "bg-info-bg text-info",
  out_for_delivery: "bg-warning-bg text-warning",
  delivered: "bg-success-bg text-success",
  cancelled: "bg-error-bg text-error",
  refunded: "bg-info-bg text-info",
};

type Order = DashboardSummary["latestOrders"][number];

function Home() {
  const { locale, t } = useLanguage();
  const { user } = useAuth();
  const result = useQuery({ queryKey: ["dashboard", "summary"], queryFn: getDashboardSummary });
  const data = result.data;
  const canSeeOrders = hasPermission(user, ["orders.manage", "orders.ship"]);
  const canSeeSales = hasPermission(user, ["orders.manage"]);
  const canSeeStock = hasPermission(user, ["catalog.write", "inventory.adjust"]);
  const canSeeReviews = hasPermission(user, ["reviews.manage"]);
  const cards = [
    { title: t("salesToday"), value: formatCurrency(data?.salesToday ?? 0, locale), icon: CircleDollarSign, visible: canSeeSales },
    { title: t("ordersToday"), value: data?.ordersToday, icon: ClipboardList, visible: canSeeOrders },
    { title: t("awaitingAction"), value: data?.awaitingAction, icon: Clock3, visible: canSeeOrders },
    { title: t("lowStock"), value: data?.lowStockCount, icon: AlertTriangle, visible: canSeeStock },
    { title: t("pendingReviews"), value: data?.pendingReviews, icon: Star, visible: canSeeReviews },
  ];
  const orders: Column<Order>[] = [
    { id: "order", heading: t("order"), cell: (order) => <Link className="font-semibold text-green-900 underline" href={"/orders/" + order.orderNumber}>{order.orderNumber}</Link> },
    { id: "date", heading: t("date"), cell: (order) => <span className="whitespace-nowrap text-muted">{formatDate(order.placedAt, locale)}</span> },
    { id: "status", heading: t("status"), cell: (order) => <span className={"inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-semibold " + statusStyles[order.status]}><StatusIcon status={order.status} />{t(order.status)}</span> },
    { id: "total", heading: t("total"), cell: (order) => <bdi className="font-semibold whitespace-nowrap">{formatCurrency(order.total, locale)}</bdi> },
  ];

  return <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[clamp(1.65rem,4vw,2.15rem)] leading-tight font-bold tracking-tight">{t("welcome")}</h1>
        <p className="mt-1.5 text-muted">{t("dashboardGreeting")}</p>
      </div>
      <span className="flex items-center gap-2 rounded-lg border border-sand-200 bg-white px-3 py-2 text-sm font-semibold text-muted"><CalendarDays size={16} />{data?.salesSeries.length ? formatDate(data.salesSeries.at(-1)!.date, locale) : t("today")}</span>
    </div>
    {result.isLoading && <div className={panelStyles}><LoadingState /></div>}
    {result.isError && <div className={panelStyles}><ErrorState retry={() => void result.refetch()} /></div>}
    {data && <>
      <section aria-label={t("today")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {cards.filter((card) => card.visible).map(({ title, value, icon: Icon }) => <article key={title} className={panelStyles + " flex min-w-0 flex-col gap-2 p-3.5 sm:p-4"}>
          <div className="grid size-9 place-items-center rounded-lg bg-green-50 text-green-900"><Icon size={18} aria-hidden="true" /></div>
          <h2 className="text-sm font-semibold text-muted">{title}</h2>
          <bdi className="text-xl font-bold tracking-tight sm:text-2xl">{value}</bdi>
        </article>)}
      </section>
      {canSeeSales && <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {(["online", "pos"] as const).map(channel => (
          <div key={channel} className="flex gap-2">
            <dt className="text-muted">{t("salesToday")} · {t(channel)}</dt>
            <dd className="font-semibold"><bdi>{formatCurrency(data.salesByChannel[channel] ?? 0, locale, 2)}</bdi></dd>
          </div>
        ))}
      </dl>}
      {canSeeSales && <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className={panelStyles + " min-w-0 p-4 sm:p-5"}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{t("salesTrend")}</h2><span className="rounded-md bg-green-50 px-2.5 py-1 text-sm font-semibold text-green-900">{t("last14Days")}</span></div>
          <div dir="ltr" className="h-[235px] min-w-0" role="img" aria-label={t("salesTrend") + " · " + t("last14Days")}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={data.salesSeries} margin={{ left: 0, right: 7, top: 6, bottom: 4 }} accessibilityLayer={false}>
                <defs><linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--gold-500)" stopOpacity={0.28} /><stop offset="100%" stopColor="var(--gold-500)" stopOpacity={0.03} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="var(--sand-300)" strokeDasharray="4 5" />
                <XAxis dataKey="date" tickFormatter={(date) => new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: "short", day: "numeric", numberingSystem: "latn", timeZone: "Africa/Cairo" }).format(new Date(date))} tickLine={false} axisLine={false} minTickGap={28} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis tickLine={false} axisLine={false} width={39} tickFormatter={(value) => (Number(value) / 1000) + "k"} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip labelFormatter={(date) => formatDate(String(date), locale)} formatter={(value) => [formatCurrency(Number(value), locale), t("sales")]} />
                <Area type="monotone" dataKey="sales" stroke="var(--green-700)" strokeWidth={2.5} fill="url(#sales-fill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-2 text-sm text-muted"><summary className="cursor-pointer font-semibold">{t("last14Days")}</summary><ul className="mt-2 grid gap-1 sm:grid-cols-2">{data.salesSeries.map(({ date, sales }) => <li key={date}>{formatDate(date, locale)} · {formatCurrency(sales, locale)}</li>)}</ul></details>
        </section>
        <section className={panelStyles + " min-w-0 p-4 sm:p-5"}>
          <h2 className="mb-2 text-lg font-bold">{t("bestSellers")}</h2>
          <ol className="divide-y divide-sand-200">{data.topProducts.map((product, index) => <li key={product.id} className="flex items-center gap-3 py-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-green-50 text-sm font-bold text-green-900">{index + 1}</span>
            <span className="grow text-sm font-semibold">{product.name[locale]}</span><span className="text-sm font-bold" aria-label={product.unitsSold + " " + t("unitsSold")}>{product.unitsSold}</span>
          </li>)}</ol>
        </section>
      </div>}
      {canSeeOrders && <section className="grid min-w-0 gap-3"><div className="flex flex-wrap gap-2">
        {statuses.map(status => <Link key={status} href={"/orders?status=" + status}
          className={"rounded-lg px-3 py-2 text-sm font-semibold " + statusStyles[status]}>
          <StatusIcon status={status} />{t(status)} · {data.ordersByStatus[status] ?? 0}
        </Link>)}
      </div>
      <h2 className="text-lg font-bold">{t("latestOrders")}</h2><DataTable caption={t("latestOrders")} columns={orders} rows={data.latestOrders} rowKey={(order) => order.orderNumber} /></section>}
      {canSeeStock && <section className="grid min-w-0 gap-3"><h2 className="text-lg font-bold">{t("lowStock")}</h2><DataTable caption={t("lowStock")} rows={data.lowStock} rowKey={(product) => product.id} columns={[
        { id: "product", heading: t("product"), cell: (product) => product.name[locale] },
        { id: "stock", heading: t("lowStock"), cell: (product) => product.onHand },
      ]} /></section>}
    </>}
  </>;
}

export default function DashboardPage() {
  return <RequirePermission permissions={["dashboard.view"]}><Home /></RequirePermission>;
}
