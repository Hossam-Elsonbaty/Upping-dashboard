"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { websiteApply, websitePreview, websiteSettings } from "@/lib/api/product-tools";
import { hasPermission } from "@/lib/permissions";
import { canConfirm } from "@/lib/product-tools";
import { formatCurrency } from "@/lib/i18n";
import { useAuth, Forbidden } from "../auth-provider";
import { useLanguage } from "../providers";
import { fieldStyles, panelStyles, primaryButton, secondaryButton } from "../ui";
import { useToolText } from "../catalog/tool-text";
import Link from "next/link";
export function WebsitePricePage() {
  const { user } = useAuth();
  const l = useToolText();
  const { locale } = useLanguage();
  const allowed = hasPermission(user, ["pricing.set_website_list"]);
  const client = useQueryClient();
  const [code,setCode] = useState("");
  const [typed,setTyped] = useState("");
  const settings = useQuery({queryKey:["website-price-list"],queryFn:websiteSettings,enabled:allowed});
  const preview = useMutation({mutationFn:websitePreview});
  const apply = useMutation({
    mutationFn:() => websiteApply(preview.data!.code, preview.data!.previewToken),
    onSuccess:() => {preview.reset();setTyped("");setCode("");void client.invalidateQueries({queryKey:["website-price-list"]});void client.invalidateQueries({queryKey:["products"]});},
  });
  const selected = settings.data?.lists.find(x => x.code === code);
  const name = selected ? locale === "ar" ? selected.nameAr : selected.nameEn : "";
  if (!allowed) return <Forbidden />;
  return <main className="grid min-w-0 gap-4">
    <Link href="/settings" className="text-green-900 underline">{l("Back to settings","العودة للإعدادات")}</Link>
    <h1 className="text-3xl font-bold">{l("Website price list","قائمة أسعار الموقع")}</h1>
    {settings.isPending ? <p>{l("Loading…","جار التحميل…")}</p> : settings.isError ? <button className={secondaryButton} onClick={() => void settings.refetch()}>{l("Retry","إعادة المحاولة")}</button> : <>
      <section className={panelStyles + " grid gap-3 p-4"}>
        <h2 className="text-xl font-bold">{l("Coverage","التغطية")}</h2>
        <p>{l("Current list","القائمة الحالية")} · {settings.data.lists.find(x => x.code === settings.data.code)?.[locale === "ar" ? "nameAr" : "nameEn"] ?? settings.data.code}</p>
        <div className="overflow-x-auto"><table className="w-full text-start"><thead><tr>{[l("List","القائمة"),l("Priced","لها سعر"),l("Missing price","سعر مفقود")].map(h => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
        <tbody>{settings.data.lists.map(x => <tr key={x.code} className="border-t border-sand-200"><th className="p-2 text-start">{locale === "ar" ? x.nameAr : x.nameEn}{x.code === settings.data.code && " · " + l("Current","الحالية")}</th><td className="p-2">{x.priced}</td><td className="p-2">{x.missing}</td></tr>)}</tbody></table></div>
      </section>
      <section className={panelStyles + " grid gap-3 p-4"}>
        <label className="grid gap-2">{l("Choose a list","اختر قائمة")}<select className={fieldStyles} value={code} onChange={e => {setCode(e.target.value);setTyped("");preview.reset();apply.reset();}}>
          <option value="">{l("Select list","اختر القائمة")}</option>{settings.data.lists.map(x => <option key={x.code} value={x.code} disabled={x.code === settings.data.code}>{locale === "ar" ? x.nameAr : x.nameEn}</option>)}
        </select></label>
        <button className={primaryButton} disabled={!code || preview.isPending} onClick={() => {setTyped("");preview.mutate(code);}}>{l("Preview change","معاينة التغيير")}</button>
        {preview.isError && <p role="alert">{l("Preview failed.","تعذرت المعاينة.")}</p>}
      </section>
      {preview.data && <section className={panelStyles + " grid gap-3 p-4"}>
        <h2 className="text-xl font-bold">{l("Change preview","معاينة التغيير")}</h2>
        <p>{l("Products changed","المنتجات المتغيرة")} · {preview.data.changed}</p>
        <p>{l("Products hidden for missing price","منتجات ستختفي لغياب السعر")} · {preview.data.hidden}</p>
        <p>{l("Average change","متوسط التغيير")} · {preview.data.averageChangePercent}%</p>
        <p>{l("Maximum change","أقصى تغيير")} · {preview.data.maximumChangePercent}%</p>
        {preview.data.belowPublic && <p role="alert" className="rounded-lg bg-warning-bg p-3 text-warning">{l("Warning: this list is below the public price for some products.","تحذير: هذه القائمة أقل من سعر الجمهور لبعض المنتجات.")}</p>}
        <div className="overflow-x-auto"><table className="w-full"><thead><tr>{[l("Product","المنتج"),l("Old price","السعر القديم"),l("New price","السعر الجديد")].map(h => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
        <tbody>{preview.data.sample.map(x => <tr key={x.productId} className="border-t border-sand-200"><td className="p-2">{x.name[locale]}</td><td>{x.oldPrice == null ? "—" : formatCurrency(x.oldPrice,locale,2)}</td><td>{x.newPrice == null ? "—" : formatCurrency(x.newPrice,locale,2)}</td></tr>)}</tbody></table></div>
        <label className="grid gap-2">{l("Type the list name to confirm","اكتب اسم القائمة للتأكيد")} · <strong>{name}</strong><input className={fieldStyles} value={typed} onChange={e => setTyped(e.target.value)} /></label>
        <button className={primaryButton} disabled={!canConfirm(name,typed) || apply.isPending || preview.data.code !== code} onClick={() => apply.mutate()}>{l("Confirm website list","تأكيد قائمة الموقع")}</button>
        {apply.isError && <p role="alert">{l("Change failed. Preview again if the token expired.","تعذر التغيير. أعد المعاينة إذا انتهت صلاحيتها.")}</p>}
      </section>}
      {apply.isSuccess && <p role="status">{l("Website list updated.","تم تحديث قائمة الموقع.")}</p>}
    </>}
  </main>;
}

