"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Ellipsis, ExternalLink, Package, Pencil, Plus, Archive, Trash2 } from "lucide-react";
import { useOwnerDeletion } from "../owner-deletion";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { archiveProduct, bulkUpdateProducts, duplicateProduct, getProduct, listProducts } from "@/lib/api/products";
import type { BulkProductAction, ProductFilters, ProductRow } from "@/lib/api/catalog-types";
import type { ApiError } from "@/lib/api/client";
import { formatCurrency } from "@/lib/i18n";
import { hasPermission } from "@/lib/permissions";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { rowsToggled, selectRows, tableSelectionCleared } from "@/store/table-selection";
import { useAuth } from "../auth-provider";
import { DataTable, type Column } from "../data-table";
import { useLanguage, useToast } from "../providers";
import { ConfirmDialog, Dialog, fieldStyles, FormField, iconButton, panelStyles, primaryButton, secondaryButton } from "../ui";
import { ExportDialog } from "./excel-page";
import { useToolText } from "./tool-text";
import { apiMessage, CatalogHeading, CatalogImage, SearchBox, StatusPill, storefrontBase, useListUrl, useTaxonomies } from "./common";

const sortLabels = { newest: "newest", name: "nameAsc", price_asc: "priceAsc", price_desc: "priceDesc", stock_asc: "stockAsc" } as const;
const statusLabels = { active: "active", inactive: "inactive", archived: "archived" } as const;
const stockLabels = { in: "inStock", low: "lowStock", out: "outOfStock" } as const;
const menuItem = "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm outline-none data-highlighted:bg-green-50";

function optionsKey<T extends string>(options: Record<T, unknown>, value: string | null) {
  return value && Object.hasOwn(options, value) ? value as T : undefined;
}

function ProductActions({ row, canEdit, archive, duplicate, remove }: {
  row: ProductRow; canEdit: boolean; archive: () => void; duplicate: () => void; remove?: () => void;
}) {
  const { locale, t } = useLanguage();
  const href = "/products/" + encodeURIComponent(row.id);

  return <Dropdown.Root dir={locale === "ar" ? "rtl" : "ltr"}>
    <Dropdown.Trigger className={iconButton} aria-label={t("rowActions") + " · " + row.name[locale]}><Ellipsis size={20} /></Dropdown.Trigger>
    <Dropdown.Portal>
      <Dropdown.Content sideOffset={6} align="end" className="z-30 min-w-44 rounded-xl border border-sand-200 bg-white p-1.5 shadow-lg">
        <Dropdown.Item asChild><Link className={menuItem} href={href}><Pencil size={16} />{t(canEdit ? "edit" : "view")}</Link></Dropdown.Item>
        {canEdit && <Dropdown.Item className={menuItem} onSelect={duplicate}><Copy size={16} />{t("duplicate")}</Dropdown.Item>}
        {canEdit && <Dropdown.Item disabled={row.status === "archived"} className={menuItem + " text-error data-[disabled]:opacity-50"} onSelect={archive}><Archive size={16} />{t("archive")}</Dropdown.Item>}
        {remove && <Dropdown.Item className={menuItem + " text-error"} onSelect={remove}><Trash2 size={16} />{t("delete")}</Dropdown.Item>}
        <Dropdown.Item asChild><a className={menuItem} href={`${storefrontBase}/${locale}/product/${encodeURIComponent(row.slug)}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />{t("viewStore")}</a></Dropdown.Item>
      </Dropdown.Content>
    </Dropdown.Portal>
  </Dropdown.Root>;
}

type BulkKind = BulkProductAction["action"];
type Pending = { type: "row"; id: string } | { type: "bulk"; action: BulkKind; ids: string[] };
const bulkLabels = { activate: "activate", archive: "archive", category: "changeCategory", discount: "applyDiscount" } as const;

export function ProductsPage() {
  const deletion = useOwnerDeletion("products");
  const { locale, t } = useLanguage();
  const l = useToolText();
  const [exportOpen, setExportOpen] = useState(false);
  const { user } = useAuth();
  const client = useQueryClient();
  const notify = useToast();
  const url = useListUrl();
  const canEdit = hasPermission(user, ["catalog.write"]);
  const { categories, brands } = useTaxonomies(canEdit);
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => selectRows(state, "products"));
  const toggleRows = (ids: string[]) => dispatch(rowsToggled({ table: "products", ids }));
  const clearSelection = () => dispatch(tableSelectionCleared("products"));
  const [pending, setPending] = useState<Pending | null>(null);
  const filters: ProductFilters = {
    sellOnline: url.params.has("sellOnline") ? url.params.get("sellOnline") === "true" : undefined,
    missing: url.params.get("missing") || undefined,
    limit: 12, page: url.page, q: url.query || undefined,
    categoryId: url.params.get("categoryId") || undefined,
    brandId: url.params.get("brandId") || undefined,
    status: optionsKey(statusLabels, url.params.get("status")),
    stock: optionsKey(stockLabels, url.params.get("stock")),
    onOffer: url.params.get("onOffer") === "true" || undefined,
    sort: optionsKey(sortLabels, url.params.get("sort")),
  };
  const listing = useQuery({ queryKey: ["products", "list", filters], queryFn: () => listProducts(filters) });
  const rows = listing.data?.items ?? [];
  const selectedOffPage = selected.filter((id) => !rows.some((row) => row.id === id));
  const offPageProducts = useQueries({ queries: selectedOffPage.map((id) => ({
    queryKey: ["products", "detail", id], queryFn: () => getProduct(id),
  })) });
  const canArchive = selected.some((id) => rows.some((row) => row.id === id && row.status !== "archived")) ||
    offPageProducts.some((query) => query.isSuccess && !query.data.archivedAt);
  const visible = rows.map((item) => item.id);
  const allSelected = visible.length > 0 && visible.every((id) => selected.includes(id));
  const isFiltered = [...url.params.keys()].some((key) => key !== "page");

  function refresh() {
    void client.invalidateQueries({ queryKey: ["products"] });
    void client.invalidateQueries({ queryKey: ["categories"] });
    void client.invalidateQueries({ queryKey: ["brands"] });
    void client.invalidateQueries({ queryKey: ["media"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
  }

  const duplicate = useMutation({
    mutationFn: duplicateProduct,
    onSuccess: () => { refresh(); notify(t("duplicated")); },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const save = useMutation({
    mutationFn: (operation: string | BulkProductAction) => typeof operation === "string" ? archiveProduct(operation) : bulkUpdateProducts(operation),
    onSuccess: (result) => {
      refresh(); setPending(null); clearSelection();
      notify(result ? l(`Changes saved. ${result.archivedCount} archived, ${result.alreadyArchivedCount} already archived.`,
        `تم حفظ التغييرات. تمت أرشفة ${result.archivedCount}، وكان ${result.alreadyArchivedCount} مؤرشفًا بالفعل.`) : t("saved"));
    },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const add = <div className="flex flex-wrap gap-2">
    {hasPermission(user, ["catalog.import"]) && <><Link className={secondaryButton} href="/products/import">{l("Import","استيراد")}</Link><Link className={secondaryButton} href="/products/update">{l("Update from Excel","تحديث من إكسل")}</Link></>}
    {canEdit && <Link className={secondaryButton} href="/products/bulk-edit">{l("Bulk edit","تعديل جماعي")}</Link>}
    {hasPermission(user, ["catalog.export"]) && <button className={secondaryButton} onClick={() => setExportOpen(true)}>{l("Export","تصدير")}</button>}
    {canEdit && <Link href="/products/new" className={primaryButton}><Plus size={17} />{t("addProduct")}</Link>}
  </div>;

  const columns: Column<ProductRow>[] = [
    ...(canEdit ? [{
      id: "select",
      heading: <label className="flex size-11 cursor-pointer items-center justify-center"><input type="checkbox" className="size-4 accent-green-900" aria-label={t("selectAll")} checked={allSelected} onChange={() => toggleRows(visible)} /></label>,
      cell: (row: ProductRow) => <label className="flex size-11 cursor-pointer items-center justify-center"><input type="checkbox" className="size-4 accent-green-900" aria-label={t("selectProduct") + " · " + row.name[locale]} checked={selected.includes(row.id)} onChange={() => toggleRows([row.id])} /></label>,
    }] : []),
    { id: "product", heading: t("product"), cell: (row) => <div className="flex min-w-[11rem] items-center gap-3">
      <CatalogImage src={row.thumbnailUrl} />
      <div><Link href={"/products/" + encodeURIComponent(row.id)} className="font-bold text-green-900 hover:text-green-900 hover:underline">{row.name[locale]}</Link><div className="text-sm text-muted">{row.brand[locale]}</div>
        {row.readyToPublish !== undefined && <div className="text-sm">{row.readyToPublish ? l("Ready to publish","جاهز للنشر") : l("Missing","ينقص") + " · " + (row.missing ?? []).join(", ")}</div>}
      </div>
    </div> },
    { id: "category", heading: t("category"), cell: (row) => <span className="whitespace-nowrap text-muted">{row.category[locale]}</span> },
    { id: "price", heading: t("price"), cell: (row) => <span className="font-semibold whitespace-nowrap">
      <bdi>{formatCurrency(row.priceFrom, locale, 2)}</bdi>{row.priceFrom !== row.priceTo && <> – <bdi>{formatCurrency(row.priceTo, locale, 2)}</bdi></>}
      {row.onOffer && <span className="block text-sm text-green-900">{t("onOffer")}</span>}
    </span> },
    { id: "stock", heading: t("stock"), cell: (row) => <div className="flex items-center gap-2 whitespace-nowrap"><span className="min-w-5 text-sm font-bold">{row.onHand}</span><StatusPill tone={row.stockStatus === "in" ? "positive" : row.stockStatus === "low" ? "warning" : "danger"}>{t(stockLabels[row.stockStatus])}</StatusPill></div> },
    { id: "status", heading: t("status"), cell: (row) => <StatusPill tone={row.status === "active" ? "positive" : "neutral"}>{t(row.status)}</StatusPill> },
    { id: "actions", heading: t("actions"), cell: (row) => <ProductActions row={row} canEdit={canEdit}
      remove={deletion.owner ? () => void deletion.request(row.id, row.name[locale]) : undefined}
      archive={() => setPending({ type: "row", id: row.id })} duplicate={() => { if (!duplicate.isPending) duplicate.mutate(row.id); }} /> },
  ];

  function chooseBulk(action: BulkKind) {
    setPending({ type: "bulk", action, ids: selected });
  }

  function submitBulk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending || pending.type === "row") return;
    const { action, ids } = pending;
    const form = new FormData(event.currentTarget);
    if (action === "category") save.mutate({ action, ids, categoryId: String(form.get("category")) });
    else if (action === "discount") save.mutate({ action, ids, percent: Number(form.get("percent")) });
    else save.mutate({ action, ids });
  }

  return <>
    <CatalogHeading title={t("products")} description={t("productsIntro")} action={add} />
    <section aria-label={t("search")} className={panelStyles + " grid gap-3 p-3 sm:p-4"}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 grow sm:max-w-md"><SearchBox label={t("productSearch")} value={url.search} onChange={url.setSearch} /></div>
        <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-sand-200 px-3 text-sm font-semibold"><input type="checkbox" className="size-4 accent-green-900" checked={!!filters.onOffer} onChange={(event) => url.update({ onOffer: event.target.checked ? "true" : null })} />{t("onOffer")}</label>
        {isFiltered && <button className={secondaryButton} onClick={() => { url.reset(); clearSelection(); }}>{t("resetFilters")}</button>}
      </div>
      <div className="grid gap-2 sm:grid-cols-3 2xl:grid-cols-5">
        <select className={fieldStyles} aria-label={l("Online status","حالة النشر")} value={url.params.get("sellOnline") ?? ""} onChange={e => url.update({sellOnline:e.target.value})}>
          <option value="">{l("All online statuses","كل حالات النشر")}</option><option value="true">{l("Published online","منشور")}</option><option value="false">{l("Not published online","غير منشور")}</option>
        </select>
        <select className={fieldStyles} aria-label={l("Publish readiness","جاهزية النشر")} value={filters.missing ?? ""} onChange={e => url.update({missing:e.target.value})}>
          {[["","All readiness","كل الحالات"],["any","Any missing","أي نقص"],["price","Missing price","سعر مفقود"],["image","Missing image","صورة مفقودة"],["category","Missing category","فئة مفقودة"],["names","Missing names","أسماء مفقودة"]].map(([v,en,ar]) => <option key={v} value={v}>{l(en,ar)}</option>)}
        </select>
        {canEdit && <>
        <select className={fieldStyles + " text-sm"} aria-label={t("category")} value={filters.categoryId ?? ""} onChange={(event) => url.update({ categoryId: event.target.value })}>
          <option value="">{t("allCategories")}</option>{categories.data?.map((item) => <option key={item.id} value={item.id}>{item.name[locale]}</option>)}
        </select>
        <select className={fieldStyles + " text-sm"} aria-label={t("brand")} value={filters.brandId ?? ""} onChange={(event) => url.update({ brandId: event.target.value })}>
          <option value="">{t("allBrands")}</option>{brands.data?.map((item) => <option key={item.id} value={item.id}>{item.name[locale]}</option>)}
        </select>
        </>}
        <select className={fieldStyles + " text-sm"} aria-label={t("status")} value={filters.status ?? ""} onChange={(event) => url.update({ status: event.target.value })}>
          <option value="">{t("allStatuses")}</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
        <select className={fieldStyles + " text-sm"} aria-label={t("stock")} value={filters.stock ?? ""} onChange={(event) => url.update({ stock: event.target.value })}>
          <option value="">{t("allStock")}</option>{Object.entries(stockLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
        <select className={fieldStyles + " text-sm"} aria-label={t("sort")} value={filters.sort ?? "newest"} onChange={(event) => url.update({ sort: event.target.value === "newest" ? null : event.target.value })}>
          {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </div>
    </section>
    {selected.length > 0 && <div className={panelStyles + " flex flex-wrap items-center gap-2 p-3 text-sm"}>
      <span className="me-2 font-bold text-green-900" aria-live="polite">{selected.length} {t("selected")}</span>
      {(Object.keys(bulkLabels) as BulkKind[]).map((action) => <button key={action} disabled={action === "archive" && !canArchive} className={secondaryButton + " disabled:cursor-not-allowed disabled:opacity-50"} onClick={() => chooseBulk(action)}>{t(bulkLabels[action])}</button>)}
    </div>}
    <DataTable caption={t("products")} columns={columns} rows={rows} rowKey={(item) => item.id} loading={listing.isPending} error={listing.isError} retry={() => void listing.refetch()}
      pagination={listing.data && { ...listing.data, change: (page) => url.update({ page: String(page) }) }}
      emptyAction={isFiltered ? <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button> : add} />
    {deletion.dialog}
    {exportOpen && <Dialog open onOpenChange={setExportOpen} title={l("Export products","تصدير المنتجات")}><ExportDialog close={() => setExportOpen(false)} filters={{search:filters.q, category:filters.categoryId, brand:filters.brandId, sellOnline:filters.sellOnline, missing:filters.missing}} /></Dialog>}
    {pending?.type === "row" && <ConfirmDialog open onOpenChange={(open) => { if (!open && !save.isPending) setPending(null); }} title={t("archiveTitle")} description={t("archiveBody")} action={t("archive")} onConfirm={() => { if (!save.isPending) save.mutate(pending.id); }} />}
    {pending?.type === "bulk" && <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) setPending(null); }} title={t(bulkLabels[pending.action])} description={t(pending.action === "archive" ? "archiveBody" : "bulkConfirm")}>
      <form onSubmit={submitBulk} className="grid gap-3">
        {pending.action === "discount" && <FormField label={t("discountPercent")} required>{(attributes) => <input {...attributes} className={fieldStyles} name="percent" type="number" min={1} max={99} step="0.01" required />}</FormField>}
        {pending.action === "category" && <FormField label={t("category")} required>{(attributes) => <select {...attributes} className={fieldStyles} name="category" required defaultValue="">
          <option value="" disabled>{t("chooseCategory")}</option>{categories.data?.map((category) => <option key={category.id} value={category.id}>{category.name[locale]}</option>)}
        </select>}</FormField>}
        <div className="flex flex-wrap justify-end gap-2">
          <button className={secondaryButton} type="button" onClick={() => setPending(null)}>{t("cancel")}</button>
          <button className={primaryButton} disabled={save.isPending}><Package size={16} />{t(save.isPending ? "saving" : "apply")}</button>
        </div>
      </form>
    </Dialog>}
  </>;
}
