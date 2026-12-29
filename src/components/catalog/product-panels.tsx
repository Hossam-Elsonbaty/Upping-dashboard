"use client";

import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { skinTypes, type ProductInput, type TaxonomyRow } from "@/lib/api/catalog-types";
import { formatCurrency } from "@/lib/i18n";
import type { StoreProductPrices } from "@/lib/api/products";
import { slugify } from "@/lib/catalog-validation";
import { useLanguage } from "../providers";
import { EmptyState, fieldStyles, FormField, iconButton, panelStyles, secondaryButton } from "../ui";
import { CatalogImage, messageKey, StatusPill, storefrontBase } from "./common";
import { MediaPicker, useMediaPicker } from "./media-picker";
import { emptyText, newVariant, PairField, ProductDate, ProductNumber, ProductText } from "./product-form-fields";

export function GeneralPanel({ categories, brands, edit, archived }: { categories: TaxonomyRow[]; brands: TaxonomyRow[]; edit: boolean; archived: boolean }) {
  const { locale, t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const [manualSlug, setManualSlug] = useState(edit);
  const error = (message?: string) => message ? t(messageKey(message, "checkForm")) : undefined;
  const currentCategory = useWatch({ control: form.control, name: "categoryId" });
  const currentBrand = useWatch({ control: form.control, name: "brandId" });

  return <div className="grid gap-5">
    <PairField name="name" label="productName" required onEnglishChange={(name) => {
      if (!manualSlug) form.setValue("slug", slugify(name), { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
    }} />
    <PairField name="tagline" label="tagline" />
    <PairField name="description" label="description" multiline />
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t("category")} required error={error(form.formState.errors.categoryId?.message)}>{(attributes) => <select {...attributes} {...form.register("categoryId")} className={fieldStyles}>
        <option value="">{t("chooseCategory")}</option>{categories.filter((row) => row.isActive || row.id === currentCategory).map((category) => <option value={category.id} key={category.id}>{category.name[locale]}</option>)}
      </select>}</FormField>
      <FormField label={t("brand")} required error={error(form.formState.errors.brandId?.message)}>{(attributes) => <select {...attributes} {...form.register("brandId")} className={fieldStyles}>
        <option value="">{t("chooseBrand")}</option>{brands.filter((row) => row.isActive || row.id === currentBrand).map((brand) => <option value={brand.id} key={brand.id}>{brand.name[locale]}</option>)}
      </select>}</FormField>
      <ProductText name="slug" label="slug" required onChange={() => setManualSlug(true)} />
      <ProductNumber name="maxPerOrder" label="maxPerOrder" required integer />
    </div>
    <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-semibold">{t("skinTypes")}</legend>
      <div className="flex flex-wrap gap-2">
        {skinTypes.map((type) => <label key={type} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sand-200 px-3 text-sm"><input type="checkbox" className="size-4 accent-green-900" value={type} {...form.register("skinTypes")} />{t(type)}</label>)}
      </div>
    </fieldset>
    <ProductStatus archived={archived} />
  </div>;
}

function ProductStatus({ archived }: { archived: boolean }) {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const isActive = useWatch({ control: form.control, name: "isActive" });
  return <div className="grid gap-2">
    {archived && <div><StatusPill>{t("archived")}</StatusPill></div>}
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg text-sm font-semibold"><input type="checkbox" className="size-4 accent-green-900" {...form.register("isActive")} />{t(isActive ? "active" : "inactive")}</label>
  </div>;
}

export function VariantsPanel({ prices, unavailable }: { prices?: StoreProductPrices["variants"]; unavailable: boolean }) {
  const { locale, t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "variants" });
  const current = useWatch({ control: form.control, name: "variants" });

  function selectDefault(index: number, count = fields.length) {
    for (let position = 0; position < count; position++) {
      form.setValue(`variants.${position}.isDefault`, position === index, { shouldDirty: true });
    }
    form.setValue(`variants.${index}.isActive`, true, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  }

  function removeVariant(index: number) {
    const removedDefault = current[index]?.isDefault;
    const rest = current.filter((_, position) => position !== index);
    remove(index);
    if (removedDefault) selectDefault(Math.max(0, rest.findIndex((variant) => variant.isActive)), rest.length);
  }

  return <div className="grid gap-4">
    {unavailable && <p role="status" className="text-sm text-muted">{t("storePriceUnavailable")}</p>}
    {fields.length === 1 && <p className="rounded-lg bg-green-50 p-3 text-sm text-muted">{t("oneVariantHint")}</p>}
    {(form.formState.errors.variants?.root?.message || form.formState.errors.variants?.message) && <p className="text-sm text-error" role="alert">{t(messageKey(form.formState.errors.variants.root?.message || form.formState.errors.variants.message, "checkForm"))}</p>}
    {fields.map((field, index) => <section key={field.id} aria-label={t("variant") + " " + (index + 1)} className={panelStyles + " grid gap-4 bg-sand-50/50 p-3 sm:p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">{t("variant")} {index + 1}</h3>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold">
            <input type="radio" className="size-4 accent-green-900" name="defaultVariant" checked={!!current[index]?.isDefault} onChange={() => selectDefault(index)} />{t("defaultVariant")}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold"><input type="checkbox" className="size-4 accent-green-900" {...form.register(`variants.${index}.isActive`)} />{t("active")}</label>
          <button className={iconButton + " text-error"} type="button" disabled={fields.length <= 1} onClick={() => removeVariant(index)} aria-label={t("removeVariant") + " " + (index + 1)}><Trash2 size={17} /></button>
        </div>
      </div>
      {prices?.filter((item) => item.id === current[index]?.id).map((item) =>
        <p key={item.id} className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">
          {t("storePrice")} <bdi className="ms-2 font-bold">{formatCurrency(item.price, locale, 2)}</bdi>
        </p>)}
      <PairField name={`variants.${index}.label`} label="variantLabel" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <ProductText name={`variants.${index}.sku`} label="sku" required />
        <ProductText name={`variants.${index}.barcode`} label="barcode" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ProductNumber name={`variants.${index}.price`} label="price" required />
        <ProductNumber name={`variants.${index}.salePrice`} label="salePrice" />
        <ProductNumber name={`variants.${index}.compareAtPrice`} label="compareAtPrice" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ProductDate name={`variants.${index}.saleStartsAt`} label="saleStartsAt" />
        <ProductDate name={`variants.${index}.saleEndsAt`} label="saleEndsAt" />
        <ProductNumber name={`variants.${index}.reorderLevel`} label="reorderLevel" required integer />
      </div>
    </section>)}
    <button className={secondaryButton + " justify-self-start"} type="button" onClick={() => append(newVariant(fields.length === 0), { shouldFocus: false })}><Plus size={17} />{t("addVariant")}</button>
  </div>;
}

function ReorderButtons({ label, index, length, move, remove }: {
  label: string; index: number; length: number; move: (from: number, to: number) => void; remove: (index: number) => void;
}) {
  const { t } = useLanguage();
  return <div className="flex shrink-0">
    <button type="button" className={iconButton} aria-label={t("moveUp") + " · " + label} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={17} /></button>
    <button type="button" className={iconButton} aria-label={t("moveDown") + " · " + label} disabled={index >= length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={17} /></button>
    <button type="button" className={iconButton + " text-error"} aria-label={t("remove") + " · " + label} onClick={() => remove(index)}><Trash2 size={17} /></button>
  </div>;
}

export function ImagesPanel() {
  const { t, locale } = useLanguage();
  const form = useFormContext<ProductInput>();
  const rows = useFieldArray({ control: form.control, name: "images" });
  const images = useWatch({ control: form.control, name: "images" });
  const picker = useMediaPicker();
  const error = form.formState.errors.images?.message;

  return <div className="grid gap-4">
    {error && <p className="text-sm text-error" role="alert">{t(messageKey(error, "checkForm"))}</p>}
    {!rows.fields.length && <EmptyState />}
    {rows.fields.map((image, index) => {
      const label = t("image") + " " + (index + 1);
      return <section key={image.id} className={panelStyles + " grid min-w-0 gap-3 p-3 sm:p-4"}>
        {form.formState.errors.images?.[index]?.mediaId && <p role="alert" className="text-sm text-error">{t("missingMedia")}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <CatalogImage src={image.thumbnailUrl} alt={images[index]?.alt[locale]} className="size-16 rounded-lg" sizes="64px" />
            <div><h3 className="font-bold">{label}</h3>{index === 0 && <StatusPill>{t("mainImage")}</StatusPill>}</div>
          </div>
          <ReorderButtons label={label} index={index} length={rows.fields.length} move={rows.move} remove={rows.remove} />
        </div>
        <PairField name={`images.${index}.alt`} label="alt" />
      </section>;
    })}
    <button type="button" className={secondaryButton + " justify-self-start"} onClick={picker.show}><ImagePlus size={17} />{t("addImages")}</button>
    {picker.open && <MediaPicker multiple excluded={images.map((image) => image.mediaId)} onClose={picker.close} onSelect={(selected) => {
      rows.append(selected.map((asset, index) => ({ mediaId: asset.id, url: asset.url, thumbnailUrl: asset.thumbnailUrl, alt: asset.alt, sortOrder: images.length + index })), { shouldFocus: false });
    }} />}
  </div>;
}

export function IngredientsPanel() {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const rows = useFieldArray({ control: form.control, name: "ingredients" });

  return <div className="grid gap-4">
    {!rows.fields.length && <EmptyState />}
    {rows.fields.map((ingredient, index) => <section key={ingredient.id} className={panelStyles + " grid gap-2 p-3 sm:p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{t("ingredient")} {index + 1}</h3>
        <ReorderButtons label={t("ingredient") + " " + (index + 1)} index={index} length={rows.fields.length} move={rows.move} remove={rows.remove} />
      </div>
      <PairField name={`ingredients.${index}`} label="ingredient" required />
    </section>)}
    <button type="button" className={secondaryButton + " justify-self-start"} onClick={() => rows.append(emptyText(), { shouldFocus: false })}><Plus size={17} />{t("addIngredient")}</button>
  </div>;
}

export function SeoPanel() {
  const { t, locale } = useLanguage();
  const { control } = useFormContext<ProductInput>();
  const slug = useWatch({ control, name: "slug" });
  const title = useWatch({ control, name: "metaTitle" });
  const description = useWatch({ control, name: "metaDescription" });
  return <div className="grid gap-4">
    <PairField name="metaTitle" label="metaTitle" />
    <PairField name="metaDescription" label="metaDescription" multiline />
    <div className="grid gap-2 rounded-xl bg-green-50 p-4">
      <h3 className="font-bold">{t("urlPreview")}</h3>
      {title[locale] && <p className="font-semibold text-green-900">{title[locale]}</p>}
      <p className="break-all text-sm text-muted"><bdi>{storefrontBase}/{locale}/product/{slug || "…"}</bdi></p>
      {description[locale] && <p className="text-sm text-muted">{description[locale]}</p>}
    </div>
  </div>;
}
