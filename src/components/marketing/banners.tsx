"use client";
import { useIsOwner } from "../owner-deletion";

import { useState, useEffect, useId } from "react";
import { FormProvider, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Save, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteBanner, getBanner, listBanners, reorderBanner, saveBanner } from "@/lib/api/banners";
import { liveAreas } from "@/lib/api-routing";
import { getProduct, getStoreProduct, listProducts } from "@/lib/api/products";
import type { ApiError } from "@/lib/api/client";
import type { Banner, BannerInput, BannerLinkType } from "@/lib/api/marketing-types";
import { bannerSchema } from "@/lib/marketing-validation";
import { useLanguage, useNavigationGuard, useToast } from "../providers";
import { ConfirmDialog, ErrorState, fieldStyles, FormField, iconButton, LoadingState, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogHeading, CatalogImage, messageKey, PageControls, SearchBox, useTaxonomies } from "../catalog/common";
import { MediaPicker, useMediaPicker } from "../catalog/media-picker";
import { MarketingBreadcrumb, MarketingList, MarketingPair, ScheduleBadge, ScheduleCell, ScheduleFields, useFormGuard, useMarketingList } from "./shared";

const choices = {
  product: "product", category: "category", offers: "offers", "best-sellers": "bestSellers", custom: "customLink",
} as const;

export function BannersPage() {
  const owner = useIsOwner();
  const { locale, t } = useLanguage();
  const list = useMarketingList("banners", listBanners);
  const client = useQueryClient();
  const notify = useToast();
  const [remove, setRemove] = useState<Banner | null>(null);
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["banners"] });
    void client.invalidateQueries({ queryKey: ["media"] });
    notify(t("saved"));
  };
  const reorder = useMutation({
    mutationFn: ({ id, direction }: { id: string; direction: "up" | "down" }) => reorderBanner(id, direction),
    onSuccess: refresh,
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const drop = useMutation({
    mutationFn: deleteBanner,
    onSuccess: () => { setRemove(null); refresh(); },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  const filtered = Boolean(list.status || list.url.query);
  return <>
    <MarketingList title="banners" intro="bannersIntro" list={list} rowKey={(item) => item.id}
      action={<Link className={primaryButton} href="/banners/new"><Plus size={17} />{t("addBanner")}</Link>}
      columns={[
        { id: "banner", heading: t("bannerTitle"), cell: (item) => <div className="flex min-w-[13rem] items-center gap-3">
          <CatalogImage src={item.thumbnailUrl} className="h-11 w-16 rounded-md" />
          <Link className="font-bold hover:text-green-900 hover:underline" href={"/banners/" + encodeURIComponent(item.id)}>{item.title[locale]}</Link>
        </div> },
        { id: "order", heading: t("displayOrder"), cell: (item) => <div className="flex items-center">
          <span className="min-w-5">{item.sortOrder + 1}</span>
          {(["up", "down"] as const).map((direction) => {
            const Icon = direction === "up" ? ArrowUp : ArrowDown;
            return <button key={direction} className={iconButton} aria-label={t(direction === "up" ? "moveUp" : "moveDown") + " · " + item.title[locale]}
              disabled={filtered || reorder.isPending || (direction === "up" ? item.sortOrder === 0 : item.sortOrder >= (list.query.data?.total ?? 0) - 1)}
              onClick={() => reorder.mutate({ id: item.id, direction })}><Icon size={17} /></button>;
          })}
        </div> },
        { id: "schedule", heading: t("schedule"), cell: (item) => <ScheduleCell {...item} /> },
        { id: "status", heading: t("status"), cell: (item) => <ScheduleBadge status={item.status} /> },
        { id: "actions", heading: t("actions"), cell: (item) => <div className="flex">
          <Link className={iconButton} aria-label={t("edit") + " · " + item.title[locale]} href={"/banners/" + encodeURIComponent(item.id)}><Pencil size={17} /></Link>
          {owner && <button className={iconButton + " text-error"} aria-label={t("delete") + " · " + item.title[locale]} onClick={() => setRemove(item)}><Trash2 size={17} /></button>}
        </div> },
      ]} />
    <ConfirmDialog open={!!remove} onOpenChange={(open) => { if (!open && !drop.isPending) setRemove(null); }} title={t("deleteBanner")} description={t("deleteBannerBody")} action={t("delete")}
      onConfirm={() => { if (remove && !drop.isPending) drop.mutate(remove.id); }} />
  </>;
}

const liveBanners = liveAreas().includes("banners");
const destination = (item: { id: string; slug: string }) => liveBanners ? item.slug : item.id;

function ProductDestination({ selected, change, error }: { selected: string; change: (id: string) => void; error?: string }) {
  const { locale, t } = useLanguage();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState({ value: "", page: 1 });
  useEffect(() => {
    if (input.trim() === search.value) return;
    const timer = setTimeout(() => setSearch({ value: input.trim(), page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [input, search.value]);
  const result = useQuery({ queryKey: ["products", "banner-target", search], queryFn: () => listProducts({ page: search.page, limit: 6, q: search.value, status: "active" }) });
  const active = useQuery({ queryKey: ["products", "banner-selection", selected], queryFn: async () => (liveBanners ? await getStoreProduct(selected) : await getProduct(selected)).name, enabled: Boolean(selected) });
  return <div className="grid gap-2">
    <SearchBox label={t("productSearch")} value={input} onChange={setInput} />
    {active.data && <p className="text-sm font-semibold text-green-900">{t("selectedProduct")} · {active.data[locale]}</p>}
    {result.isPending && <LoadingState />}
    {result.isError && <ErrorState retry={() => void result.refetch()} />}
    {result.data && <>
      {result.data.items.length === 0 && <p className="text-sm text-muted">{t("empty")}</p>}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("chooseProduct")}>
        {result.data.items.map((product) => <button type="button" key={product.id} className={secondaryButton + " min-w-0 break-words aria-pressed:border-green-900 aria-pressed:bg-green-100"}
          aria-pressed={selected === destination(product)} onClick={() => change(destination(product))}>{product.name[locale]}</button>)}
      </div>
      <PageControls {...result.data} change={(page) => setSearch((previous) => ({ ...previous, page }))} />
    </>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
  </div>;
}

function BannerDestination({ form }: { form: UseFormReturn<BannerInput> }) {
  const { locale, t } = useLanguage();
  const { categories } = useTaxonomies();
  const linkType = useWatch({ control: form.control, name: "linkType" });
  const linkTarget = useWatch({ control: form.control, name: "linkTarget" });
  const update = (id: string) => form.setValue("linkTarget", id, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const errorMessage = form.formState.errors.linkTarget?.message;
  const error = errorMessage ? t(messageKey(errorMessage, "checkForm")) : undefined;
  return <fieldset className="grid min-w-0 gap-3">
    <legend className="mb-2 font-bold">{t("link")}</legend>
    <FormField label={t("linkType")}>{(attributes) =>
      <select {...attributes} className={fieldStyles} value={linkType} onChange={(event) => {
        form.setValue("linkType", event.target.value as BannerLinkType, { shouldDirty: true });
        update(event.target.value === "custom" ? "/" : "");
      }}>
        {Object.entries(choices).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
      </select>}
    </FormField>
    {linkType === "product" && <ProductDestination selected={linkTarget} change={update} error={error} />}
    {linkType === "category" && <FormField label={t("category")} required error={error}>{(attributes) =>
      <select {...attributes} className={fieldStyles} value={linkTarget} disabled={categories.isPending} onChange={(event) => update(event.target.value)}>
        <option value="">{t("chooseCategory")}</option>
        {categories.data?.filter((item) => item.isActive || destination(item) === linkTarget).map((item) => <option key={item.id} value={destination(item)}>{item.name[locale]}</option>)}
      </select>}
    </FormField>}
    {linkType === "category" && categories.isError && <ErrorState retry={() => void categories.refetch()} />}
    {linkType === "custom" && <FormField label={t("customLink")} required error={error}>{(attributes) =>
      <input {...attributes} className={fieldStyles} dir="ltr" placeholder="/shop" {...form.register("linkTarget")} />}
    </FormField>}
  </fieldset>;
}

function BannerImageSlot({ kind, image, choose, error }: {
  kind: "desktop" | "mobile"; image: string; choose: (id: string, url: string) => void; error?: string;
}) {
  const { t } = useLanguage();
  const picker = useMediaPicker();
  const hint = useId();
  const title = t(kind === "desktop" ? "desktopImage" : "mobileImage");
  return <section className={panelStyles + " grid min-w-0 content-start gap-2 p-3"} aria-label={title}>
    <h3 className="text-sm font-bold">{title}</h3>
    <CatalogImage src={image} className={"w-full rounded-md " + (kind === "desktop" ? "aspect-[16/7]" : "aspect-[4/5] max-w-32")} sizes="240px" />
    <p id={hint} className="text-sm text-muted">{t(kind === "desktop" ? "desktopRatio" : "mobileRatio")}</p>
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    <button type="button" className={secondaryButton + " justify-self-start"} aria-label={t("chooseImage") + " · " + title} aria-describedby={hint} onClick={picker.show}>
      <ImagePlus size={17} />{t("chooseImage")}
    </button>
    {picker.open && <MediaPicker onClose={picker.close} onSelect={([asset]) => choose(asset.id, asset.url)} />}
  </section>;
}

function BannerPreview({ form, urls }: { form: UseFormReturn<BannerInput>; urls: Record<"desktop" | "mobile", string> }) {
  const { locale, t } = useLanguage();
  const [title, subtitle, label, alt] = useWatch({ control: form.control, name: ["title", "subtitle", "ctaLabel", "alt"] });
  return <aside className={panelStyles + " grid min-w-0 content-start gap-4 p-4 lg:sticky lg:top-4"} aria-label={t("bannerPreview")}>
    <h2 className="text-lg font-bold">{t("bannerPreview")}</h2>
    {(["desktop", "mobile"] as const).map((kind) => <section key={kind} className="grid gap-2" aria-label={t(kind === "desktop" ? "desktopPreview" : "mobilePreview")}>
      <h3 className="text-sm font-semibold text-muted">{t(kind === "desktop" ? "desktopPreview" : "mobilePreview")}</h3>
      <figure className={"relative isolate overflow-hidden rounded-xl border border-sand-200 bg-green-50 " + (kind === "desktop" ? "aspect-[16/7]" : "aspect-[4/5] w-full max-w-60")}>
        {urls[kind] && <Image fill src={urls[kind]} alt={alt[locale]} sizes={kind === "desktop" ? "500px" : "240px"} unoptimized className="object-cover" />}
        {(title[locale] || subtitle[locale] || label[locale]) && <figcaption className={"absolute inset-x-0 bottom-0 grid max-h-full gap-1 overflow-auto bg-green-900/90 p-2.5 text-white sm:p-3 " + (kind === "mobile" ? "pb-3" : "")}>
          {title[locale] && <strong className="break-words text-[clamp(0.875rem,1.7vw,1.25rem)] leading-tight">{title[locale]}</strong>}
          {subtitle[locale] && <span className="break-words text-xs leading-snug sm:text-sm">{subtitle[locale]}</span>}
          {label[locale] && <span className="justify-self-start rounded-md bg-sand-50 px-2 py-1 text-xs font-bold text-green-900">{label[locale]}</span>}
        </figcaption>}
        {!urls[kind] && !title[locale] && !subtitle[locale] && !label[locale] && <p className="grid h-full place-content-center px-3 text-center text-sm text-muted">{t("imageMissing")}</p>}
      </figure>
    </section>)}
  </aside>;
}

function Editor({ current }: { current?: Banner }) {
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const router = useRouter();
  const { setDirty } = useNavigationGuard();
  const [urls, setUrls] = useState({ desktop: current?.imageDesktopUrl ?? "", mobile: current?.imageMobileUrl ?? "" });
  const form = useForm<BannerInput>({
    resolver: zodResolver(bannerSchema),
    defaultValues: current ?? {
      title: { en: "", ar: "" }, subtitle: { en: "", ar: "" }, alt: { en: "", ar: "" }, ctaLabel: { en: "", ar: "" },
      desktopMediaId: "", mobileMediaId: "", linkType: "offers", linkTarget: "", startsAt: null, endsAt: null, isActive: true,
    },
  });
  useFormGuard(form.formState.isDirty);
  const save = useMutation({
    mutationFn: (input: BannerInput) => saveBanner(input, current?.id),
    onSuccess: () => {
      setDirty(false);
      void client.invalidateQueries({ queryKey: ["banners"] });
      void client.invalidateQueries({ queryKey: ["media"] });
      notify(t("saved"));
      router.push("/banners");
    },
    onError: (error: ApiError) => {
      for (const field of ["title.en", "title.ar", "linkTarget", "desktopMediaId", "mobileMediaId", "startsAt", "endsAt"] as const) {
        if (error.fields?.[field]) form.setError(field, { message: error.fields[field] });
      }
      notify(t(apiMessage(error)));
    },
  });
  const title = current ? current.title[locale] : t("addBanner");
  const errorText = (message?: string) => message ? t(messageKey(message, "checkForm")) : undefined;
  return <>
    <MarketingBreadcrumb area="banners" current={title} />
    <CatalogHeading title={title} description={t(current ? "editBanner" : "bannersIntro")} action={current && <ScheduleBadge status={current.status} />} />
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <FormProvider {...form}><form className={panelStyles + " grid min-w-0 gap-5 p-4 sm:p-5"} noValidate onSubmit={form.handleSubmit((input) => save.mutate(input), () => notify(t("checkForm")))}>
        <MarketingPair<BannerInput> name="title" label="bannerTitle" required />
        <MarketingPair<BannerInput> name="subtitle" label="subtitle" multiline />
        <MarketingPair<BannerInput> name="ctaLabel" label="buttonLabel" />
        <BannerDestination form={form} />
        <div className="grid gap-3 sm:grid-cols-2">
          {(["desktop", "mobile"] as const).map((kind) => {
            const field = kind === "desktop" ? "desktopMediaId" : "mobileMediaId";
            return <BannerImageSlot key={kind} kind={kind} image={urls[kind]} error={errorText(form.formState.errors[field]?.message)} choose={(id, url) => {
              form.setValue(field, id, { shouldDirty: true, shouldValidate: true });
              setUrls((previous) => ({ ...previous, [kind]: url }));
            }} />;
          })}
        </div>
        <MarketingPair<BannerInput> name="alt" label="alt" required />
        <ScheduleFields<BannerInput> />
        <div className="flex flex-wrap justify-end gap-2 border-t border-sand-200 pt-4">
          <Link className={secondaryButton} href="/banners">{t("cancel")}</Link>
          <button className={primaryButton} disabled={save.isPending}><Save size={17} />{t(save.isPending ? "saving" : "save")}</button>
        </div>
      </form></FormProvider>
      <BannerPreview form={form} urls={urls} />
    </div>
  </>;
}

export function BannerEditor({ id }: { id?: string }) {
  const result = useQuery({ queryKey: ["banners", "detail", id], queryFn: () => getBanner(id!), enabled: Boolean(id) });
  if (!id) return <Editor />;
  if (result.isPending) return <div className={panelStyles}><LoadingState /></div>;
  if (!result.data) return <div className={panelStyles}><ErrorState retry={() => void result.refetch()} /></div>;
  return <Editor key={id} current={result.data} />;
}
