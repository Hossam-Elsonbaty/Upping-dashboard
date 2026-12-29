"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { useOwnerDeletion } from "../owner-deletion";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { listBrands, reorderBrand, saveBrand } from "@/lib/api/brands";
import { listCategories, reorderCategory, saveCategory } from "@/lib/api/categories";
import type { TaxonomyInput, TaxonomyRow } from "@/lib/api/catalog-types";
import type { ApiError } from "@/lib/api/client";
import { slugify, taxonomySchema } from "@/lib/catalog-validation";
import { DataTable, type Column } from "../data-table";
import { useLanguage, useNavigationGuard, useToast } from "../providers";
import { BilingualField, ConfirmDialog, Dialog, fieldStyles, FormField, iconButton, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogHeading, CatalogImage, messageKey, SearchBox, StatusPill, useListUrl } from "./common";
import { MediaPicker, useMediaPicker } from "./media-picker";

const taxonomy = {
  categories: { list: listCategories, save: saveCategory, reorder: reorderCategory, add: "addCategory", edit: "editCategory", intro: "categoryIntro" },
  brands: { list: listBrands, save: saveBrand, reorder: reorderBrand, add: "addBrand", edit: "editBrand", intro: "brandIntro" },
} as const;

type Kind = keyof typeof taxonomy;

function TaxonomyForm({ kind, row, close }: { kind: Kind; row?: TaxonomyRow; close: () => void }) {
  const { t } = useLanguage();
  const client = useQueryClient();
  const notify = useToast();
  const { setDirty } = useNavigationGuard();
  const { register, handleSubmit, setValue, setError, reset, control, formState } = useForm<TaxonomyInput>({
    resolver: zodResolver(taxonomySchema),
    defaultValues: row ?? { name: { en: "", ar: "" }, slug: "", mediaId: "", isActive: true },
  });
  const mediaId = useWatch({ control, name: "mediaId" });
  const [thumbnail, setThumbnail] = useState(row?.thumbnailUrl);
  const [editingSlug, setEditingSlug] = useState(Boolean(row));
  const picker = useMediaPicker();
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setDirty(formState.isDirty);
    return () => setDirty(false);
  }, [formState.isDirty, setDirty]);

  const mutation = useMutation({
    mutationFn: (input: TaxonomyInput) => taxonomy[kind].save(input, row?.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [kind] });
      void client.invalidateQueries({ queryKey: ["products"] });
      void client.invalidateQueries({ queryKey: ["media"] });
      reset();
      notify(t("saved"));
      close();
    },
    onError: (error: ApiError) => {
      for (const key of ["slug", "mediaId", "name.en", "name.ar"] as const) {
        if (error.fields?.[key]) setError(key, { message: error.fields[key] });
      }
      notify(t(apiMessage(error)));
    },
  });
  const error = (message?: string) => message ? t(messageKey(message)) : undefined;
  const requestClose = () => { if (formState.isDirty) setConfirmClose(true); else close(); };

  return <>
    <Dialog open title={t(row ? taxonomy[kind].edit : taxonomy[kind].add)} onOpenChange={(open) => { if (!open) requestClose(); }}>
      <form noValidate onSubmit={handleSubmit((input) => mutation.mutate(input))} className="grid gap-4">
        <BilingualField label={t("name")} required errors={{ en: error(formState.errors.name?.en?.message), ar: error(formState.errors.name?.ar?.message) }}>
          {(language, attributes) => <input {...attributes} {...register(`name.${language}`, {
            onChange: (event) => { if (language === "en" && !editingSlug) setValue("slug", slugify(event.target.value), { shouldDirty: true, shouldValidate: formState.isSubmitted }); },
          })} lang={language} dir={language === "ar" ? "rtl" : "ltr"} className={fieldStyles} />}
        </BilingualField>
        <FormField label={t("slug")} required error={error(formState.errors.slug?.message)}>{(attributes) =>
          <input {...attributes} {...register("slug", { onChange: () => setEditingSlug(true) })} dir="ltr" className={fieldStyles} />}</FormField>
        <div className="grid gap-2">
          <span className="text-sm font-semibold">{t("preview")}</span>
          <CatalogImage src={mediaId ? thumbnail : undefined} className={kind === "categories" ? "aspect-[5/4] w-full max-w-60 rounded-xl" : "size-28 rounded-xl"} sizes="240px" />
          {kind === "categories" && <p className="text-sm text-muted">{t("categoryImageHint")}</p>}
          {formState.errors.mediaId?.message && <p className="text-sm text-error">{error(formState.errors.mediaId.message)}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={secondaryButton} type="button" onClick={picker.show}><ImagePlus size={16} />{t("chooseImage")}</button>
            {mediaId && <button className={secondaryButton} type="button" onClick={() => setValue("mediaId", "", { shouldDirty: true })}>{t("remove")}</button>}
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-2 font-semibold"><input className="size-4 accent-green-900" type="checkbox" {...register("isActive")} />{t("active")}</label>
        {kind === "categories" && row && row.productCount > 0 && <p className="text-sm text-muted">{t("categoryDeactivation")}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button className={secondaryButton} type="button" onClick={requestClose}>{t("cancel")}</button>
          <button className={primaryButton} disabled={mutation.isPending}>{t(mutation.isPending ? "saving" : "save")}</button>
        </div>
      </form>
    </Dialog>
    {picker.open && <MediaPicker onClose={picker.close} onSelect={([asset]) => {
      setValue("mediaId", asset.id, { shouldDirty: true, shouldValidate: true });
      setThumbnail(asset.thumbnailUrl);
    }} />}
    <ConfirmDialog open={confirmClose} onOpenChange={setConfirmClose} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={close} />
  </>;
}

export function TaxonomyPage({ kind }: { kind: Kind }) {
  const deletion = useOwnerDeletion(kind);
  const { locale, t } = useLanguage();
  const client = useQueryClient();
  const notify = useToast();
  const url = useListUrl();
  const area = taxonomy[kind];
  const [form, setForm] = useState<TaxonomyRow | "new" | null>(null);
  const list = useQuery({ queryKey: [kind, "list", url.page, url.query], queryFn: () => area.list({ page: url.page, limit: 12, q: url.query }) });
  const reorder = useMutation({
    mutationFn: ({ id, direction }: { id: string; direction: "up" | "down" }) => area.reorder(id, direction),
    onSuccess: () => { void client.invalidateQueries({ queryKey: [kind] }); notify(t("saved")); },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const add = <button className={primaryButton} onClick={() => setForm("new")}><Plus size={17} />{t(area.add)}</button>;
  const columns: Column<TaxonomyRow>[] = [
    { id: "name", heading: t("name"), cell: (item) => <div className="flex min-w-[12rem] items-center gap-3">
      <CatalogImage src={item.thumbnailUrl} />
      <div><p className="font-semibold">{item.name[locale]}</p><p className="text-sm text-muted" lang={locale === "en" ? "ar" : "en"}>{item.name[locale === "en" ? "ar" : "en"]}</p></div>
    </div> },
    { id: "slug", heading: t("slug"), cell: (item) => <bdi className="whitespace-nowrap text-muted">{item.slug}</bdi> },
    { id: "order", heading: t("displayOrder"), cell: (item) => <div className="flex items-center gap-0.5">
      <span className="min-w-5 tabular-nums">{item.sortOrder + 1}</span>
      <button className={iconButton} aria-label={t("moveUp") + " · " + item.name[locale]} disabled={item.sortOrder === 0 || reorder.isPending || Boolean(url.query)} onClick={() => reorder.mutate({ id: item.id, direction: "up" })}><ArrowUp size={17} /></button>
      <button className={iconButton} aria-label={t("moveDown") + " · " + item.name[locale]} disabled={item.sortOrder >= (list.data?.total ?? 0) - 1 || reorder.isPending || Boolean(url.query)} onClick={() => reorder.mutate({ id: item.id, direction: "down" })}><ArrowDown size={17} /></button>
    </div> },
    { id: "count", heading: t("categoryCount"), cell: (item) => item.productCount },
    { id: "status", heading: t("status"), cell: (item) => <StatusPill tone={item.isActive ? "positive" : "neutral"}>{t(item.isActive ? "active" : "inactive")}</StatusPill> },
    { id: "actions", heading: t("actions"), cell: (item) => <div className="flex">
      <button className={iconButton} onClick={() => setForm(item)} aria-label={t("edit") + " · " + item.name[locale]}><Pencil size={17} /></button>
      {deletion.owner && <button className={iconButton + " text-error"} disabled={deletion.busy} onClick={() => void deletion.request(item.id, item.name[locale])} aria-label={t("delete") + " · " + item.name[locale]}><Trash2 size={17} /></button>}
    </div> },
  ];

  return <>
    <CatalogHeading title={t(kind)} description={t(area.intro)} action={add} />
    <div className={panelStyles + " flex flex-wrap items-center gap-3 p-3 sm:p-4"}>
      <div className="w-full max-w-sm"><SearchBox label={t("search") + " · " + t(kind)} value={url.search} onChange={url.setSearch} /></div>
      {url.query && <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button>}
    </div>
    <DataTable caption={t(kind)} columns={columns} rows={list.data?.items ?? []} rowKey={(item) => item.id} loading={list.isPending} error={list.isError} retry={() => void list.refetch()} emptyAction={url.query ? <button className={secondaryButton} onClick={url.reset}>{t("resetFilters")}</button> : add}
      pagination={list.data && { ...list.data, change: (page) => url.update({ page: String(page) }) }} />
    {form && <TaxonomyForm kind={kind} row={form === "new" ? undefined : form} close={() => setForm(null)} />}
    {deletion.dialog}
  </>;
}
