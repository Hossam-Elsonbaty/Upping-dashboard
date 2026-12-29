"use client";
import { Profiler, useEffect, useRef, useState, type KeyboardEvent, type ProfilerOnRenderCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { grid, saveGrid, type GridRow } from "@/lib/api/product-tools";
import { latinDigits, parseMoney, priceWarnings, tiers } from "@/lib/product-tools";
import { hasPermission } from "@/lib/permissions";
import { formatCurrency } from "@/lib/i18n";
import { useAuth, Forbidden } from "../auth-provider";
import { useLanguage } from "../providers";
import { fieldStyles, panelStyles, primaryButton, secondaryButton } from "../ui";
import { useToolText } from "./tool-text";
import { useTaxonomies } from "./common";
type Field = "nameAr" | "nameEn" | "cost" | "public" | typeof tiers[number];
type Edit = { row: GridRow; values: Partial<Record<Field,string>> };
const fields: Field[] = ["nameAr","nameEn","cost","public",...tiers];
const profileGrid: ProfilerOnRenderCallback = (_id, _phase, duration) => {
  if (process.env.NODE_ENV === "development") {
    window.dispatchEvent(new CustomEvent("upping-grid-render", { detail: duration }));
  }
};
export function fieldLabel(f: Field, l: (a:string,b:string)=>string) {
  const labels: Record<Field,[string,string]> = {nameAr:["Arabic name","الاسم العربي"],nameEn:["English name","الاسم الإنجليزي"],cost:["Cost","التكلفة"],public:["Public price","سعر الجمهور"],retail:["Retail","قطاعي"],pharmacy:["Pharmacy","صيدلي"],semi_wholesale:["Semi-wholesale","نصف جملة"],wholesale:["Wholesale","جملة"],vip:["VIP","كبار عملاء"]};
  return l(...labels[f]);
}
function original(row: GridRow, f: Field): string {
  const value = f === "nameAr" || f === "nameEn" ? row[f] : f === "cost" ? row.costPrice : f === "public" ? row.price : (row.tiers as Record<string,number|null> | null)?.[f];
  return value == null ? "" : String(value);
}
export function BulkPage() {
  const { user } = useAuth();
  const { locale } = useLanguage();
  const l = useToolText();
  const client = useQueryClient();
  const [search,setSearch] = useState("");
  const [missing,setMissing] = useState("");
  const [online,setOnline] = useState("");
  const [category,setCategory] = useState("");
  const [brand,setBrand] = useState("");
  const { categories, brands } = useTaxonomies();
  const [page,setPage] = useState(1);
  const [edits,setEdits] = useState<Record<string,Edit>>({});
  const editsRef = useRef(edits);
  const pending = useRef(new Map<string,{row:GridRow; field:Field; value:string}>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [conflicts,setConflicts] = useState<Record<string,string>>({});
  const canPrice = hasPermission(user, ["pricing.write"]);
  const canCost = hasPermission(user, ["pricing.view_cost"]);
  const canTiers = hasPermission(user, ["pricing.view_tiers"]);
  const query = useQuery({ queryKey:["products","grid",search,missing,online,category,brand,page], queryFn:() => grid({ search, category:category || undefined, brand:brand || undefined, missing:missing || undefined, sellOnline:online ? online === "true" : undefined, page, limit:100 }) });
  const visible = fields.filter(f => f === "nameAr" || f === "nameEn" || (f === "cost" ? canCost : f === "public" || canTiers));
  const count = Object.keys(edits).length;
  const hasInvalidEdits = (values: Record<string,Edit>) => Object.values(values).some(e => Object.entries(e.values).some(([f,v]) => f === "nameAr" || f === "nameEn" ? !v.trim() : parseMoney(v) === undefined || ((f === "public" || f === "cost") && parseMoney(v) === null && original(e.row,f as Field) !== "")));
  const invalid = hasInvalidEdits(edits);
  function change(row: GridRow, f: Field, value: string) {
    if (f === "nameAr" || f === "nameEn") {
      row = query.data?.items.find(item => item.productId === row.productId) ?? row;
    }
    pending.current.set(row.variantId+":"+f,{row,field:f,value});
    clearTimeout(timer.current);
    timer.current = setTimeout(flush,250);
  }
  function flush() {
    clearTimeout(timer.current);
    if (!pending.current.size) return;
    const next = {...editsRef.current};
    for (const {row,field:f,value} of pending.current.values()) {
      const entry = {...(next[row.variantId] ?? {row,values:{}}), values:{...next[row.variantId]?.values}};
      const normalized = f === "nameAr" || f === "nameEn" ? value.trim() : latinDigits(value).trim();
      const orig = original(entry.row,f);
      if (normalized === orig || (f !== "nameAr" && f !== "nameEn" && normalized !== "" && parseMoney(normalized) === parseMoney(orig))) delete entry.values[f];
      else entry.values[f] = value;
      if (Object.keys(entry.values).length) next[row.variantId] = entry; else delete next[row.variantId];
    }
    pending.current.clear();
    editsRef.current = next;
    setEdits(next);
  }
  function sharedName(row: GridRow, field: Field) {
    if (field !== "nameAr" && field !== "nameEn") return undefined;
    return Object.values(edits).find(edit => edit.row.productId === row.productId && edit.values[field] !== undefined)?.values[field];
  }
  function warnings(edit: Edit) {
    const moneyFields: Field[] = ["public",...tiers];
    const before = moneyFields.map(f => parseMoney(original(edit.row,f)));
    const after = moneyFields.map(f => f in edit.values ? parseMoney(edit.values[f]!) : parseMoney(original(edit.row,f)));
    const cost = "cost" in edit.values ? parseMoney(edit.values.cost!) : parseMoney(original(edit.row,"cost"));
    return priceWarnings(after,cost,before);
  }
  const save = useMutation({
    mutationFn: async () => {
      const payload = Object.values(editsRef.current).map(({row,values}) => {
        const out: { variantId:string; rowVersion:string; nameAr?:string; nameEn?:string; costPrice?:number; price?:number; tiers?:Record<string,number|null> } = {variantId:row.variantId,rowVersion:row.rowVersion};
        if (values.nameAr !== undefined) out.nameAr = values.nameAr.trim();
        if (values.nameEn !== undefined) out.nameEn = values.nameEn.trim();
        if (values.cost !== undefined) out.costPrice = parseMoney(values.cost) ?? undefined;
        if (values.public !== undefined) out.price = parseMoney(values.public) ?? undefined;
        for (const tier of tiers) if (values[tier] !== undefined) (out.tiers ??= {})[tier] = parseMoney(values[tier]!) ?? null;
        return out;
      });
      const results = [];
      for (let i=0;i<payload.length;i+=200) results.push(...await saveGrid(payload.slice(i,i+200)));
      return results;
    },
    onSuccess: results => {
      const failed: Record<string,string> = {};
      for (const r of results) if (r.status !== "updated" && r.status !== "unchanged") failed[r.variantId] = r.error || r.status;
      setConflicts(failed);
      setEdits(prev => {
        const next = Object.fromEntries(Object.entries(prev).filter(([id]) => failed[id]));
        editsRef.current = next;
        return next;
      });
      void client.invalidateQueries({queryKey:["products"]});
    }
  });
  function navigate(e: KeyboardEvent<HTMLInputElement>, row: GridRow, f: Field) {
    if (e.key === "Escape") { e.preventDefault(); e.currentTarget.value = original(row,f); change(row,f,original(row,f)); e.currentTarget.blur(); }
    if (e.key === "Enter") {
      e.preventDefault();
      const inputs = [...document.querySelectorAll<HTMLInputElement>("input[data-grid-field]")];
      const index = inputs.indexOf(e.currentTarget);
      inputs[index+visible.length]?.focus();
    }
  }
  if (!hasPermission(user,["catalog.write"])) return <Forbidden />;
  return <main className="grid min-w-0 gap-4">
    <Link className="text-green-900 underline" href="/products">{l("Back to products","العودة للمنتجات")}</Link>
    <h1 className="text-3xl font-bold">{l("Bulk edit","تعديل جماعي")}</h1>
    <div className={panelStyles + " grid gap-3 p-4 sm:grid-cols-3"}>
      <label>{l("Search","بحث")}<input className={fieldStyles} value={search} onChange={e => {setSearch(e.target.value);setPage(1);}} /></label>
      <label>{l("Online status","حالة النشر")}<select className={fieldStyles} value={online} onChange={e => {setOnline(e.target.value);setPage(1);}}><option value="">{l("All","الكل")}</option><option value="true">{l("Published","منشور")}</option><option value="false">{l("Not published online","غير منشور online")}</option></select></label>
      <label>{l("Missing","النواقص")}<select className={fieldStyles} value={missing} onChange={e => {setMissing(e.target.value);setPage(1);}}>{[["","All","الكل"],["any","Any","أي نقص"],["price","Missing price","سعر مفقود"],["image","Missing image","صورة مفقودة"],["category","Missing category","فئة مفقودة"],["names","Missing names","أسماء مفقودة"]].map(([v,en,ar]) => <option key={v} value={v}>{l(en,ar)}</option>)}</select></label>
      <label>{l("Category","الفئة")}<select className={fieldStyles} value={category} onChange={e => {setCategory(e.target.value);setPage(1);}}><option value="">{l("All categories","كل الفئات")}</option>{categories.data?.map(x => <option key={x.id} value={x.id}>{x.name[locale]}</option>)}</select></label>
      <label>{l("Brand","العلامة")}<select className={fieldStyles} value={brand} onChange={e => {setBrand(e.target.value);setPage(1);}}><option value="">{l("All brands","كل العلامات")}</option>{brands.data?.map(x => <option key={x.id} value={x.id}>{x.name[locale]}</option>)}</select></label>
    </div>
    {query.isPending ? <p>{l("Loading…","جار التحميل…")}</p> : query.isError ? <button className={secondaryButton} onClick={() => void query.refetch()}>{l("Retry","إعادة المحاولة")}</button> :
      <><div className={panelStyles + " max-w-full overflow-x-auto"}><Profiler id="bulk-grid" onRender={profileGrid}><table className="min-w-max text-sm">
        <thead><tr>{[l("SKU","رمز المنتج"),l("Brand","العلامة"),l("Category","الفئة"),l("Stock","المخزون"),...visible.map(f => fieldLabel(f,l) + ((f === "public" ? "public" : f) === query.data.websitePriceList ? " · " + l("Shown on website","معروض على الموقع") : ""))].map((h,i) => <th key={i} className="border-b border-sand-200 p-3 text-start">{h}</th>)}</tr></thead>
        <tbody>{query.data.items.map(row => <tr key={row.variantId} className="border-b border-sand-200">
          <th className="p-3 text-start">{row.sku}{conflicts[row.variantId] && <span role="alert" className="block text-error">{conflicts[row.variantId]}</span>}
            {warnings(edits[row.variantId] ?? {row,values:{}}).map(w => <span key={w} className="block bg-warning-bg text-warning">{warningLabel(w,l)}</span>)}</th>
          <td className="p-3">{row.brand[locale]}</td><td className="p-3">{row.category[locale]}</td><td className="p-3">{row.quantity}</td>
          {visible.map(f => {
            const changed = sharedName(row,f) ?? edits[row.variantId]?.values[f];
            const editable = f === "nameAr" || f === "nameEn" || canPrice;
            return <td key={f} className={"p-1 " + (changed !== undefined ? "bg-warning-bg" : "")}>
              {editable ? <input key={row.variantId+":"+f+":"+original(row,f)} data-grid-field="" aria-label={row.sku + " · " + fieldLabel(f,l)} className={fieldStyles + " w-36"} dir={f === "nameAr" ? "rtl" : "ltr"} inputMode={f === "nameAr" || f === "nameEn" ? "text" : "decimal"} defaultValue={changed ?? original(row,f)} onChange={e => change(row,f,e.target.value)} onKeyDown={e => navigate(e,row,f)} /> :
                <span>{original(row,f) ? formatCurrency(Number(original(row,f)),locale,2) : "—"}</span>}
            </td>;
          })}
        </tr>)}</tbody>
      </table></Profiler>{!query.data.items.length && <p className="p-4">{l("No products found","لا توجد منتجات")}</p>}</div>
      <div className="flex flex-wrap items-center gap-3"><button className={secondaryButton} disabled={page <= 1} onClick={() => setPage(page-1)}>{l("Previous","السابق")}</button><span>{page} / {query.data.pages}</span><button className={secondaryButton} disabled={page >= query.data.pages} onClick={() => setPage(page+1)}>{l("Next","التالي")}</button></div></>}
    {!!count && <div className={panelStyles + " sticky bottom-2 flex flex-wrap items-center gap-3 p-4 shadow-lg"}>
      <strong>{count} {l("unsaved changes","تغييرات غير محفوظة")}</strong>
      {Object.values(edits).flatMap(e => warnings(e).map(w => <span key={e.row.variantId+w} className="bg-warning-bg text-warning">{e.row.sku}: {warningLabel(w,l)}</span>))}
      {invalid && <span role="alert" className="text-error">{l("Check names and amounts. Cost and public price cannot be cleared here.","تحقق من الأسماء والمبالغ. لا يمكن مسح التكلفة وسعر الجمهور هنا.")}</span>}
      <button className={primaryButton} disabled={invalid || save.isPending} onClick={() => {flush();if (!hasInvalidEdits(editsRef.current)) save.mutate();}}>{l("Save","حفظ")}</button>
      <button className={secondaryButton} disabled={save.isPending} onClick={() => {clearTimeout(timer.current);pending.current.clear();editsRef.current={};setEdits({});setConflicts({});}}>{l("Discard","تجاهل")}</button>
      {save.isError && <p role="alert">{l("Save failed. Refresh before retrying if some batches succeeded.","تعذر الحفظ. حدّث الصفحة قبل إعادة المحاولة إذا نجحت بعض الدفعات.")}</p>}
    </div>}
  </main>;
}
function warningLabel(w:string,l:(a:string,b:string)=>string) {
  return w === "order" ? l("Tier order","ترتيب الأسعار") : w === "below" ? l("Below cost","أقل من التكلفة") : l("Change above 30%","تغيير أكبر من 30%");
}

