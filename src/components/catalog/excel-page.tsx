"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { applySession, diff, downloadFile, grid, issues, uploadPreview, type ImportPreview, type UpdatePreview, type Result } from "@/lib/api/product-tools";
import { validUpload, displayValue } from "@/lib/product-tools";
import { useAuth, Forbidden } from "../auth-provider";
import { useLanguage } from "../providers";
import { hasPermission } from "@/lib/permissions";
import { fieldStyles, panelStyles, primaryButton, secondaryButton } from "../ui";
import { useToolText } from "./tool-text";

export function FileLanguage({ value, onChange }: { value: "ar" | "en"; onChange: (v: "ar" | "en") => void }) {
  const l = useToolText();
  return <label className="grid gap-1 font-semibold">{l("File language", "لغة الملف")}
    <select className={fieldStyles} value={value} onChange={e => onChange(e.target.value as "ar" | "en")}>
      <option value="ar">العربية · RTL</option><option value="en">English · LTR</option>
    </select></label>;
}
export function ExportDialog({ close, filters }: { close: () => void; filters: Record<string, unknown> }) {
  const { locale } = useLanguage();
  const { user } = useAuth();
  const l = useToolText();
  const [language, setLanguage] = useState(locale);
  const [current, setCurrent] = useState(true);
  const coverage = useQuery({ queryKey: ["products","website-column"], queryFn: () => grid({limit:1}) });
  const code = coverage.data?.websitePriceList;
  const names: Record<string, [string,string]> = {public:["Public price","سعر الجمهور"],retail:["Retail","قطاعي"],pharmacy:["Pharmacy","صيدلي"],semi_wholesale:["Semi-wholesale","نصف جملة"],wholesale:["Wholesale","جملة"],vip:["VIP","كبار عملاء"]};
  const download = useMutation({ mutationFn: () => downloadFile("/products/export", { ...(current ? filters : {}), language }, "upping-products.xlsx"), onSuccess: close });
  return <div className="grid gap-4">
    <FileLanguage value={language} onChange={setLanguage} />
    {code && <p>{l("Shown on website","معروض على الموقع")} · {names[code] ? l(...names[code]) : code}</p>}
    <label className="flex gap-2"><input type="checkbox" checked={current} onChange={e => setCurrent(e.target.checked)} />{l("Use current filters", "استخدام الفلاتر الحالية")}</label>
    {hasPermission(user, ["pricing.view_cost", "pricing.view_tiers"]) && <p className="text-muted">{l("This file contains private pricing.", "يحتوي الملف على أسعار خاصة.")}</p>}
    {download.isError && <p role="alert">{l("Download failed. Try again.", "تعذر التنزيل. حاول مجدداً.")}</p>}
    <button className={primaryButton} disabled={download.isPending} onClick={() => download.mutate()}>{l("Download export", "تنزيل التصدير")}</button>
  </div>;
}
type Draft = { preview: ImportPreview | UpdatePreview; expires: number; key: string; step: number; result?: Result };
export function ExcelPage({ kind }: { kind: "import" | "update" }) {
  const { user } = useAuth();
  const l = useToolText();
  const { locale } = useLanguage();
  const client = useQueryClient();
  const storageKey = "upping-excel-" + user.id + "-" + kind;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [language, setLanguage] = useState(locale);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [severity, setSeverity] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState("valid_only");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = sessionStorage.getItem(storageKey);
        const saved = raw ? JSON.parse(raw) as Draft : null;
        if (saved && saved.expires > Date.now()) setDraft(saved);
        else sessionStorage.removeItem(storageKey);
      } catch { sessionStorage.removeItem(storageKey); }
      setLoaded(true);
    });
    return () => { active = false; };
  }, [storageKey]);
  useEffect(() => {
    if (!loaded) return;
    if (draft) {
      const preview = "sample" in draft.preview
        ? { ...draft.preview, sample: draft.preview.sample.map(row => ({ ...row, cost: null, tiers: {}, issues: [] })) }
        : draft.preview;
      sessionStorage.setItem(storageKey, JSON.stringify({ ...draft, preview }));
    }
    else sessionStorage.removeItem(storageKey);
  }, [draft, loaded, storageKey]);
  const upload = useMutation({
    mutationFn: (file: File) => uploadPreview(kind, file),
    onSuccess: preview => { setDraft({ preview, expires: Date.now() + 1800000, key: crypto.randomUUID(), step: 2 }); setPage(1); setError(""); },
    onError: () => setError(l("Preview failed. Check the file and try again.", "تعذرت المعاينة. تحقق من الملف وحاول مجدداً.")),
  });
  function accept(file?: File) {
    if (!file || upload.isPending) return;
    const invalid = validUpload(file);
    if (invalid) { setError(invalid === "size" ? l("Maximum file size is 5 MB.", "الحد الأقصى 5 ميجابايت.") : l("Choose a nonempty .xlsx file.", "اختر ملف .xlsx غير فارغ.")); return; }
    setError(""); upload.mutate(file);
  }
  const id = draft?.preview.sessionId;
  const detail = useQuery({
    queryKey: ["excel-detail", kind, id, page, severity, code],
    queryFn: async () => kind === "import" ? { type: "issues" as const, data: await issues(id!, page, severity, code) } : { type: "diff" as const, data: await diff(id!, page) },
    enabled: !!id && !!draft && draft.step >= 2 && !draft.result,
  });
  const apply = useMutation({
    mutationFn: () => applySession(kind, id!, draft!.key, mode),
    onSuccess: result => { setDraft(d => d && ({ ...d, result, step: 4 })); void client.invalidateQueries({ queryKey: ["products"] }); },
    onError: () => setError(l("Apply failed. You can retry with the same session.", "تعذر التطبيق. يمكنك إعادة المحاولة بنفس الجلسة.")),
  });
  const report = useMutation({ mutationFn: () => downloadFile("/products/import/jobs/" + draft!.result!.jobId + "/report", {}, "upping-report.xlsx") });
  const exported = useMutation({ mutationFn: () => downloadFile("/products/export", { language }, "upping-products.xlsx") });
  const template = useMutation({ mutationFn: () => downloadFile("/products/import/template", { language }, "upping-template.xlsx") });
  function next(step: number) { setError(""); setDraft(d => d && ({ ...d, step })); }
  if (!hasPermission(user, ["catalog.import"])) return <Forbidden />;
  const p = draft?.preview;
  const totals = p && ("totals" in p ? p.totals : p);
  return <main className="grid min-w-0 gap-5">
    <Link href="/products" className="text-green-900 underline">{l("Back to products", "العودة للمنتجات")}</Link>
    <h1 className="text-3xl font-bold">{kind === "import" ? l("Import products", "استيراد المنتجات") : l("Update from Excel", "تحديث من إكسل")}</h1>
    <ol className="flex flex-wrap gap-2 text-sm" aria-label={l("Steps", "الخطوات")}>
      {[l("Upload", "رفع"), l("Preview", "معاينة"), l("Confirm", "تأكيد"), l("Result", "النتيجة")].map((s,i) =>
        <li key={s} aria-current={(draft?.step ?? 1) === i+1 ? "step" : undefined} className={panelStyles + " px-3 py-2"}>{i+1} · {s}</li>)}
    </ol>
    {error && <p role="alert" className="text-error">{error}</p>}
    {!draft && <section className={panelStyles + " grid gap-4 p-4"}>
      {kind === "import" && <><FileLanguage value={language} onChange={setLanguage} />
        <button className={secondaryButton} disabled={template.isPending} onClick={() => template.mutate()}>{l("Download template", "تنزيل القالب")}</button>
        {template.isError && <p role="alert">{l("Template download failed.", "تعذر تنزيل القالب.")}</p>}</>}
      <div className="rounded-xl border-2 border-dashed border-sand-200 p-6 text-center" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); accept(e.dataTransfer.files[0]); }}>
        <p>{l("Drop an .xlsx file here or choose a file (up to 5 MB).", "أفلت ملف .xlsx هنا أو اختر ملفاً حتى 5 ميجابايت.")}</p>
        <input ref={input} type="file" accept=".xlsx" hidden onChange={e => accept(e.target.files?.[0])} />
        <button className={primaryButton + " mt-3"} disabled={upload.isPending} onClick={() => input.current?.click()}>{upload.isPending ? l("Validating…", "جار التحقق…") : l("Choose file", "اختيار ملف")}</button>
      </div>
    </section>}
    {draft && p && draft.step === 2 && <section className={panelStyles + " grid gap-4 p-4"}>
      <h2 className="text-xl font-bold">{l("Preview", "المعاينة")}</h2>
      <div className="flex flex-wrap gap-3">{Object.entries(totals!).filter(([,v]) => typeof v === "number").map(([k,v]) => <div key={k} className="rounded-lg border border-sand-200 p-3">{labelCount(k,l)} <strong>{String(v)}</strong></div>)}</div>
      {(["error","warning","info","other"] as const).map(severityGroup => {
        const entries = Object.entries(p.issueCounts).filter(([code]) => issueSeverity(code) === severityGroup);
        if (!entries.length) return null;
        const label = severityGroup === "error" ? l("Errors","أخطاء") : severityGroup === "warning" ? l("Warnings","تحذيرات") : severityGroup === "info" ? l("Information","معلومات") : l("Other","أخرى");
        return <div key={severityGroup} className={"grid gap-2 " + (severityGroup === "warning" ? "bg-warning-bg text-warning" : severityGroup === "error" ? "bg-error-bg text-error" : "bg-info-bg text-info")}><strong>{label} · {entries.reduce((sum,[,n]) => sum+n,0)}</strong>
          <div className="flex flex-wrap gap-2">{entries.map(([k,v]) => kind === "import" ?
            <button className={secondaryButton} key={k} onClick={() => {setCode(k); setSeverity(""); setPage(1);}}>{k} · {v}</button> :
            <span className="rounded-lg border border-sand-200 p-2" key={k}>{k} · {v}</span>)}</div></div>;
      })}
      {"brandsToCreate" in p && <><p>{l("Worksheet names set the brand. Company columns are ignored.", "تحدد أسماء الأوراق العلامة التجارية. يتم تجاهل أعمدة الشركة.")}</p><p>{l("Brands to create", "العلامات الجديدة")} · {p.brandsToCreate.join(", ") || "—"}</p>
        {!!p.unknownColumns.length && <p>{l("Ignored columns", "الأعمدة المتجاهلة")} · {p.unknownColumns.join(", ")}</p>}
        <h3 className="font-bold">{l("Sample rows", "عينة الصفوف")}</h3>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>{l("Row", "الصف")}</th><th>{l("Arabic name", "الاسم العربي")}</th><th>{l("English name", "الاسم الإنجليزي")}</th><th>{l("Public price", "سعر الجمهور")}</th><th>SKU</th><th>{l("Brand", "العلامة")}</th></tr></thead>
          <tbody>{p.sample.map(r => <tr key={`${r.sheet ?? ""}:${r.row}`} className="border-t border-sand-200"><td>{r.sheet ? `${r.sheet} · ` : ""}{r.row}</td><td>{r.nameAr}</td><td>{r.nameEn}</td><td>{r.publicPrice}</td><td>{r.sku ?? l("New", "جديد")}</td><td>{r.previousBrand && r.previousBrand !== r.brandEn ? `${r.previousBrand} → ${r.brandEn}` : r.brandEn}</td></tr>)}</tbody></table></div></>}
      {kind === "import" && <div className="flex flex-wrap gap-2">
        <select className={fieldStyles + " sm:w-auto"} aria-label={l("Severity", "الخطورة")} value={severity} onChange={e => {setSeverity(e.target.value); setPage(1);}}>
          <option value="">{l("All severities", "كل المستويات")}</option><option value="error">{l("Error", "خطأ")}</option><option value="warning">{l("Warning", "تحذير")}</option><option value="info">{l("Info", "معلومة")}</option>
        </select>
        <input className={fieldStyles + " sm:w-auto"} aria-label={l("Issue code", "رمز المشكلة")} placeholder={l("Issue code", "رمز المشكلة")} value={code} onChange={e => {setCode(e.target.value); setPage(1);}} />
      </div>}
      {detail.isPending ? <p>{l("Loading…", "جار التحميل…")}</p> : detail.isError ? <button className={secondaryButton} onClick={() => void detail.refetch()}>{l("Retry", "إعادة المحاولة")}</button> :
        detail.data && <div className="grid gap-2">
          {detail.data.type === "issues" ? detail.data.data.items.map((r,i) => <p key={i} className={"border-b border-sand-200 py-2 " + (r.severity === "warning" ? "bg-warning-bg text-warning" : r.severity === "error" ? "bg-error-bg text-error" : "bg-info-bg text-info")}>{r.sheet ? `${r.sheet} · ` : ""}{r.row} · {r.column} · {r.severity} · {r.code} · {locale === "ar" ? r.messageAr : r.messageEn}</p>) :
            detail.data.data.items.map(r => <div key={`${r.sheet ?? ""}:${r.row}`} className="rounded-lg border border-sand-200 p-3">
              <strong>{r.sheet ? `${r.sheet} · ` : ""}{r.row} · {r.sku}</strong>
              {r.changes.map(c => <p key={c.field} className="py-1"><b>{c.field}</b> · <bdi>{displayValue(c.old)} → {displayValue(c.new)}</bdi></p>)}
              {r.issues.map((i,j) => <p key={j} className="text-warning">{i.code} · {locale === "ar" ? i.messageAr : i.messageEn}</p>)}
            </div>)}
          <div className="flex items-center gap-3"><button className={secondaryButton} disabled={page <= 1} onClick={() => setPage(page-1)}>‹</button><span>{page} / {detail.data.data.pages}</span><button className={secondaryButton} disabled={page >= detail.data.data.pages} onClick={() => setPage(page+1)}>›</button></div>
        </div>}
      <button className={primaryButton} onClick={() => next(3)}>{l("Continue", "متابعة")}</button>
      <button className={secondaryButton} onClick={() => setDraft(null)}>{l("Start over", "البدء من جديد")}</button>
    </section>}
    {draft?.step === 3 && <section className={panelStyles + " grid gap-4 p-4"}>
      <h2 className="text-xl font-bold">{l("Confirm changes", "تأكيد التغييرات")}</h2>
      {kind === "import" ? <><p>{l("Use one worksheet per brand. A blank SKU creates a product and sets its opening stock. An existing SKU updates that product; its stock is unchanged.", "خصص ورقة لكل علامة تجارية. يضيف رمز SKU الفارغ منتجاً برصيد افتتاحي. يحدّث الرمز الموجود المنتج دون تغيير مخزونه.")}</p>
        {["valid_only", "all_or_nothing"].map(m => <label key={m} className="flex gap-2"><input type="radio" checked={mode === m} onChange={() => setMode(m)} />{m === "valid_only" ? l("Valid only", "الصفوف الصالحة فقط") : l("All or nothing", "الكل أو لا شيء")}</label>)}</> :
        <p>{l("Only provided nonblank fields change. Stock stays unchanged.", "تتغير الحقول غير الفارغة فقط. لا تتغير الكميات.")}</p>}
      <button className={primaryButton} disabled={apply.isPending} onClick={() => apply.mutate()}>{apply.isPending ? l("Applying…", "جار التطبيق…") : l("Confirm and apply", "تأكيد وتطبيق")}</button>
      <button className={secondaryButton} disabled={apply.isPending} onClick={() => next(2)}>{l("Back to preview", "العودة للمعاينة")}</button>
    </section>}
    {draft?.result && <section className={panelStyles + " grid gap-3 p-4"}><h2 className="text-xl font-bold">{l("Result", "النتيجة")}</h2>
      {Object.entries(draft.result).filter(([,v]) => typeof v === "number").map(([k,v]) => <p key={k}>{labelCount(k,l)} · {v}</p>)}
      <button className={primaryButton} disabled={report.isPending} onClick={() => report.mutate()}>{l("Download report", "تنزيل التقرير")}</button>
      {kind === "import" && draft.result.created > 0 && <button className={secondaryButton} disabled={exported.isPending} onClick={() => exported.mutate()}>{l("Download catalog with SKUs", "تنزيل الكتالوج مع رموز SKU")}</button>}
      {exported.isError && <p role="alert">{l("Catalog download failed.", "تعذر تنزيل الكتالوج.")}</p>}
      {report.isError && <p role="alert">{l("Report download failed.", "تعذر تنزيل التقرير.")}</p>}
      <button className={secondaryButton} onClick={() => setDraft(null)}>{l("Start over", "البدء من جديد")}</button>
    </section>}
  </main>;
}
function labelCount(k: string, l: (en: string, ar: string) => string) {
  const labels: Record<string, [string,string]> = { rows:["Rows","الصفوف"], toCreate:["To create","للإنشاء"], toUpdate:["To update","للتحديث"], withErrors:["With errors","بأخطاء"], withWarnings:["With warnings","بتحذيرات"], changed:["Changed","متغير"], unchanged:["Unchanged","دون تغيير"], created:["Created","تم الإنشاء"], updated:["Updated","تم التحديث"], skipped:["Skipped","تم التخطي"], errors:["Errors","الأخطاء"] };
  return labels[k] ? l(...labels[k]) : k;
}
function issueSeverity(code: string) {
  if (["NAME_REQUIRED","PRICE_INVALID","QTY_INVALID","SKU_NOT_FOUND","SKU_DUPLICATE_IN_FILE","SKU_COLUMN_REQUIRED","BRAND_AMBIGUOUS","BRAND_MISMATCH"].includes(code)) return "error";
  if (["TIER_ORDER","BELOW_COST","COST_ABOVE_PUBLIC","DUPLICATE_NAME","BIG_PRICE_CHANGE"].includes(code)) return "warning";
  if (["ROUNDED","BRAND_CREATED"].includes(code)) return "info";
  return "other";
}

