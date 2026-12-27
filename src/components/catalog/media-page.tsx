"use client";
import { useIsOwner } from "../owner-deletion";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { deleteMedia, listMedia, updateMediaAlt } from "@/lib/api/media";
import type { MediaAsset } from "@/lib/api/catalog-types";
import type { ApiError, Bilingual } from "@/lib/api/client";
import { useLanguage, useNavigationGuard, useToast } from "../providers";
import { BilingualField, ConfirmDialog, Dialog, EmptyState, ErrorState, fieldStyles, iconButton, LoadingState, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogHeading, CatalogImage, PageControls, SearchBox, StatusPill, useListUrl } from "./common";
import { MediaUpload } from "./media-picker";

function AssetDetails({ asset, onClose }: { asset: MediaAsset; onClose: () => void }) {
  const { locale, t } = useLanguage();
  const notify = useToast();
  const { setDirty } = useNavigationGuard();
  const client = useQueryClient();
  const [alt, setAlt] = useState<Bilingual>(asset.alt);
  const [confirmClose, setConfirmClose] = useState(false);
  const dirty = alt.en !== asset.alt.en || alt.ar !== asset.alt.ar;
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
  const save = useMutation({
    mutationFn: (value: Bilingual) => updateMediaAlt(asset.id, value),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["media"] }); notify(t("saved")); onClose(); },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const requestClose = () => { if (dirty) setConfirmClose(true); else onClose(); };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(alt);
  }

  return <>
    <Dialog open title={t("editMedia")} onOpenChange={(open) => { if (!open) requestClose(); }}>
      <CatalogImage src={asset.thumbnailUrl} alt={asset.alt[locale]} className="aspect-video w-full rounded-xl" sizes="440px" />
      <p className="break-all text-sm font-semibold text-muted"><bdi>{asset.name}</bdi></p>
      <form onSubmit={submit} className="grid gap-4">
        <BilingualField label={t("alt")}>{(language, attrs) => <input {...attrs} value={alt[language]} onChange={(event) => setAlt({ ...alt, [language]: event.target.value })} lang={language} dir={language === "ar" ? "rtl" : "ltr"} className={fieldStyles} />}</BilingualField>
        <section className="grid gap-2">
          <h3 className="text-sm font-bold">{t("usedIn")}</h3>
          {asset.usedIn.length ? <ul className="max-h-36 list-inside list-disc overflow-y-auto text-sm text-muted">
            {asset.usedIn.map((item) => <li key={item.type + "-" + item.id}>{item.name[locale]} · {t(item.type)}</li>)}
          </ul> : <p className="text-sm text-muted">{t("unused")}</p>}
        </section>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondaryButton} onClick={requestClose}>{t("cancel")}</button><button className={primaryButton} disabled={save.isPending || !dirty}>{t(save.isPending ? "saving" : "save")}</button></div>
      </form>
    </Dialog>
    <ConfirmDialog open={confirmClose} onOpenChange={setConfirmClose} onConfirm={onClose} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} />
  </>;
}

export function MediaPage() {
  const owner = useIsOwner();
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const url = useListUrl();
  const [details, setDetails] = useState<MediaAsset | null>(null);
  const [remove, setRemove] = useState<MediaAsset | null>(null);
  const list = useQuery({ queryKey: ["media", "list", url.page, url.query], queryFn: () => listMedia({ page: url.page, limit: 12, q: url.query }) });
  const drop = useMutation({
    mutationFn: deleteMedia,
    onSuccess: () => { setRemove(null); void client.invalidateQueries({ queryKey: ["media"] }); notify(t("saved")); },
    onError: (error: ApiError) => {
      if (remove && error.status === 409 && error.fields?.usedIn) {
        void client.invalidateQueries({ queryKey: ["media"] });
        try {
          const usedIn: MediaAsset["usedIn"] = JSON.parse(error.fields.usedIn);
          if (Array.isArray(usedIn) && usedIn.every((ref) => ref?.name && ref.type)) {
            setDetails({ ...remove, usedIn });
            setRemove(null);
          }
        } catch { /* A generic conflict can still be shown without references. */ }
      }
      notify(t(apiMessage(error)));
    },
  });
  const data = list.data;

  async function copy(asset: MediaAsset) {
    try {
      await navigator.clipboard.writeText(new URL(asset.url, location.origin).href);
      notify(t("copied"));
    } catch {
      notify(t("requestError"));
    }
  }

  return <>
    <CatalogHeading title={t("media")} description={t("mediaIntro")} action={<MediaUpload primary />} />
    <div className={panelStyles + " flex flex-wrap items-center gap-3 p-3 sm:p-4"}>
      <div className="w-full max-w-sm"><SearchBox label={t("mediaSearch")} value={url.search} onChange={url.setSearch} /></div>
      {url.query && <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button>}
    </div>
    {list.isPending && <div className={panelStyles}><LoadingState /></div>}
    {list.isError && <div className={panelStyles}><ErrorState retry={() => void list.refetch()} /></div>}
    {data && !data.items.length && <div className={panelStyles}><EmptyState action={url.query ? <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button> : <MediaUpload />} /></div>}
    {data && data.items.length > 0 && <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label={t("media")}>
        {data.items.map((asset, index) => <li key={asset.id} className={panelStyles + " flex min-w-0 flex-col overflow-hidden"}>
          <CatalogImage src={asset.thumbnailUrl} alt={asset.alt[locale]} className="aspect-[4/3] w-full" sizes="(max-width: 640px) 50vw, 240px" eager={index < 4} />
          <div className="flex grow flex-col gap-2 p-2.5 sm:p-3.5">
            <div className="grid min-w-0 gap-1">
              <h2 className="truncate text-sm font-bold" title={asset.name}><bdi>{asset.alt[locale] || asset.name}</bdi></h2>
              <p className="break-all text-xs text-muted" dir="ltr">{asset.name}</p>
            </div>
            <div className="mt-auto"><StatusPill>{asset.usedIn.length ? t("usedIn") + " " + asset.usedIn.length : t("unused")}</StatusPill></div>
            <div className="flex flex-wrap">
              <button className={iconButton} aria-label={t("editMedia") + " · " + asset.name} onClick={() => setDetails(asset)}><Pencil size={16} /></button>
              <button className={iconButton} aria-label={t("copyUrl") + " · " + asset.name} onClick={() => void copy(asset)}><Link2 size={17} /></button>
              {owner && <button className={iconButton + " text-danger"} aria-label={t("delete") + " · " + asset.name} title={asset.usedIn.length ? t("mediaUsed") : t("delete")} disabled={asset.usedIn.length > 0} onClick={() => setRemove(asset)}><Trash2 size={16} /></button>}
            </div>
          </div>
        </li>)}
      </ul>
      <PageControls {...data} change={(page) => url.update({ page: String(page) })} />
    </>}
    {details && <AssetDetails asset={details} onClose={() => setDetails(null)} />}
    <ConfirmDialog open={!!remove} onOpenChange={(open) => { if (!open && !drop.isPending) setRemove(null); }} title={t("deleteImageTitle")} description={t("deleteImageBody")} action={t("delete")} onConfirm={() => { if (remove && !drop.isPending) drop.mutate(remove.id); }} />
  </>;
}
