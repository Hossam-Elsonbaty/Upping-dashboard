"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { listMedia, uploadMedia } from "@/lib/api/media";
import type { MediaAsset } from "@/lib/api/catalog-types";
import type { ApiError } from "@/lib/api/client";
import { imageTypes, validateImage } from "@/lib/catalog-validation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { pickerAssetToggled, pickerClosed, pickerOpened, selectPickedIds, selectPickerOwner } from "@/store/media-picker";
import { useLanguage, useToast } from "../providers";
import { Dialog, EmptyState, ErrorState, LoadingState, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogImage, messageKey, PageControls, SearchBox } from "./common";

export function MediaUpload({ onUploaded, primary = false, multiple = false }: { onUploaded?: (asset: MediaAsset) => void; primary?: boolean; multiple?: boolean }) {
  const { t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const ref = useRef<HTMLInputElement>(null);
  const hint = useId();
  const [error, setError] = useState("");
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const results: { assets: MediaAsset[]; error?: ApiError } = { assets: [] };
      for (const file of files) {
        try {
          results.assets.push(await uploadMedia(file));
        } catch (error) {
          results.error = error as ApiError;
        }
      }
      return results;
    },
    onSuccess: ({ assets, error }) => {
      if (error) {
        const fileError = error.fields?.file;
        setError(fileError ? t(messageKey(fileError, "imageDecode")) :
          error.status === 403 || error.status === 429 ? t(apiMessage(error)) : error.message || t("requestError"));
      }
      if (!assets.length) return;
      void client.invalidateQueries({ queryKey: ["media"] });
      notify(t("uploadSuccess"));
      assets.forEach((asset) => onUploaded?.(asset));
    },
  });
  return <div className="grid min-w-0 gap-1.5">
    <button type="button" className={primary ? primaryButton : secondaryButton} aria-describedby={hint} disabled={upload.isPending} onClick={() => ref.current?.click()}>
      <Upload size={17} />{t(upload.isPending ? "saving" : "upload")}
    </button>
    <input type="file" multiple={multiple} name="mediaFile" aria-label={t("upload")} hidden ref={ref} accept={imageTypes.join(",")} onChange={(event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (!files.length) return;
      const invalid = files.map(validateImage).find(Boolean);
      setError(invalid ? t(invalid) : "");
      const valid = files.filter((file) => !validateImage(file));
      if (valid.length) upload.mutate(valid);
    }} />
    <span id={hint} className="text-xs text-muted">{t("uploadHint")}</span>
    {error && <span className="max-w-xs text-sm text-error" role="alert">{error}</span>}
  </div>;
}

export function useMediaPicker() {
  const owner = useId();
  const dispatch = useAppDispatch();
  const active = useAppSelector(selectPickerOwner);
  useEffect(() => () => { dispatch(pickerClosed(owner)); }, [dispatch, owner]);
  return {
    open: active === owner,
    show: () => dispatch(pickerOpened(owner)),
    close: () => dispatch(pickerClosed(owner)),
  };
}

export function MediaPicker({ multiple, excluded = [], onSelect, onClose }: {
  multiple?: boolean; excluded?: string[]; onSelect: (assets: MediaAsset[]) => void; onClose: () => void;
}) {
  const { t, locale } = useLanguage();
  const [query, setQuery] = useState({ search: "", settled: "", page: 1 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selected = useAppSelector(selectPickedIds);
  const dispatch = useAppDispatch();
  const client = useQueryClient();
  const data = useQuery({ queryKey: ["media", "picker", query.page, query.settled], queryFn: () => listMedia({ page: query.page, limit: 9, q: query.settled }) });
  const selectedOutsidePage = selected
    .filter((id) => !data.data?.items.some((asset) => asset.id === id))
    .flatMap((id) => client.getQueryData<MediaAsset>(["media", "asset", id]) ?? []);
  const toggle = (asset: MediaAsset) => {
    client.setQueryData(["media", "asset", asset.id], asset);
    dispatch(pickerAssetToggled({ id: asset.id, multiple: !!multiple }));
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={t("pickMedia")}>
    <div className="grid gap-3">
      <SearchBox label={t("mediaSearch")} value={query.search} onChange={(search) => {
        setQuery((value) => ({ ...value, search }));
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setQuery({ search, settled: search.trim(), page: 1 }), 300);
      }} />
      <div className="justify-self-start"><MediaUpload multiple={multiple} onUploaded={(asset) => {
        setQuery({ search: "", settled: "", page: 1 });
        toggle(asset);
      }} /></div>
    </div>
    {data.isLoading && <LoadingState />}
    {data.isError && <ErrorState retry={() => void data.refetch()} />}
    {data.data && (data.data.items.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {data.data.items.map((asset) => <button key={asset.id} type="button" className="overflow-hidden rounded-lg border border-sand-200 p-1.5 text-start text-sm aria-pressed:border-green-900 aria-pressed:bg-green-100 disabled:opacity-40" aria-pressed={selected.includes(asset.id)} disabled={excluded.includes(asset.id)} onClick={() => toggle(asset)}>
        <CatalogImage src={asset.thumbnailUrl} className="aspect-square w-full rounded-md" sizes="150px" />
        <span className="block truncate py-1">{asset.alt[locale] || asset.name}</span>
      </button>)}
    </div> : <EmptyState />)}
    {!!selectedOutsidePage.length && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label={t("selected")}>
      {selectedOutsidePage.map((asset) => <button key={asset.id} type="button" className="overflow-hidden rounded-lg border border-green-900 bg-green-100 p-1.5 text-start text-sm" aria-pressed="true" onClick={() => toggle(asset)}>
        <CatalogImage src={asset.thumbnailUrl} className="aspect-square w-full rounded-md" sizes="150px" />
        <span className="block truncate py-1">{asset.alt[locale] || asset.name}</span>
      </button>)}
    </div>}
    {data.data && <PageControls {...data.data} change={(page) => setQuery((value) => ({ ...value, page }))} />}
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={secondaryButton} onClick={onClose}>{t("cancel")}</button>
      <button type="button" className={primaryButton} disabled={!selected.length} onClick={() => {
        const assets = selected.flatMap((id) => client.getQueryData<MediaAsset>(["media", "asset", id]) ?? []);
        if (assets.length) onSelect(assets);
        onClose();
      }}>{t(multiple ? "addSelected" : "chooseImage")}</button>
    </div>
  </Dialog>;
}
