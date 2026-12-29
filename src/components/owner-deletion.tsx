"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api/client";
import { selectUser } from "@/store/auth";
import { useAppSelector } from "@/store/hooks";
import { useLanguage, useToast } from "./providers";
import { Dialog, destructiveButton, secondaryButton } from "./ui";

type Kind = "categories" | "brands" | "products" | "offers" | "promo-codes";
const labels: Record<string, string> = {
  products: "المنتجات", offers: "العروض", "order lines": "بنود الطلبات", reviews: "المراجعات",
  banners: "اللافتات",
  "wishlist entries": "عناصر المفضلة", "stock levels": "مستويات المخزون", "stock batches": "دفعات المخزون",
  "stock movements": "حركات المخزون", "price history entries": "سجلات الأسعار", redemptions: "الاستخدامات",
};

export function useIsOwner() {
  return useAppSelector(selectUser)?.role === "Owner";
}

export function useOwnerDeletion(kind: Kind) {
  const owner = useIsOwner();
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const [target, setTarget] = useState<{ id: string; name: string; counts: Record<string, number>; owned: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = (id: string) => "/" + kind + "/" + encodeURIComponent(id);
  async function request(id: string, name: string) {
    if (!owner || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.get<{ blockers: Record<string, number>; ownedRecords: Record<string, number> }>(path(id) + "/deletion-check");
      setTarget({ id, name, counts: data.blockers, owned: data.ownedRecords });
    } catch (e) {
      notify((e as ApiError).message || t("requestError"));
    } finally { setBusy(false); }
  }
  async function confirm() {
    if (!target || busy) return;
    setBusy(true);
    try {
      await api.delete(path(target.id));
      setTarget(null);
      await client.invalidateQueries();
      notify(t("saved"));
    } catch (e) {
      const failure = e as ApiError;
      if (failure.status === 409 && failure.fields && Object.values(failure.fields).every(v => /^\d+$/.test(v))) {
        setTarget({ ...target, counts: Object.fromEntries(Object.entries(failure.fields).map(([key, value]) => [key, Number(value)])) });
      } else setError(failure.message || t("requestError"));
    } finally { setBusy(false); }
  }
  const blocked = target && Object.keys(target.counts).length > 0;
  const dialog = target && <Dialog open title={t("delete") + " · " + target.name} onOpenChange={open => { if (!open && !busy) { setTarget(null); setError(""); } }}>
    {blocked ? <>
      <p>{locale === "ar" ? "لا يمكن الحذف. احذف السجلات المرتبطة أو أعد تعيينها أولاً حيثما أمكن." : "This record cannot be deleted. Remove or reassign the related records first where possible."}</p>
      <ul className="list-inside list-disc">{Object.entries(target.counts).map(([key, count]) =>
        <li key={key}>{count} {locale === "ar" ? labels[key] ?? key : key}</li>)}</ul>
    </> : <>
      <p>{locale === "ar" ? "سيتم حذف هذا السجل نهائياً. لا يمكن التراجع عن ذلك." : "This record will be permanently deleted. This cannot be undone."}</p>
      {kind === "products" && <p>{locale === "ar" ? "سيتم حذف المتغيرات والصور والمكونات والأسعار التابعة للمنتج." : "Its variants, images, ingredients and current prices will also be deleted."}</p>}
      {Object.keys(target.owned).length > 0 && <p>{locale === "ar" ? "سيتم حفظ سجل الأسعار في سجل التدقيق." : "Price history will be preserved in the audit log before deletion."}</p>}
      {kind === "offers" && <p>{locale === "ar" ? "سيتم حذف أهداف العرض التابعة له." : "Its target entries will also be deleted."}</p>}
    </>}
    {error && <p role="alert" className="text-error">{error}</p>}
    <div className="flex justify-end gap-2">
      <button className={secondaryButton} disabled={busy} onClick={() => { setTarget(null); setError(""); }}>{t("cancel")}</button>
      {!blocked && <button className={destructiveButton} disabled={busy} onClick={() => void confirm()}>{t("delete")}</button>}
    </div>
  </Dialog>;
  return { owner, request, dialog, busy };
}
