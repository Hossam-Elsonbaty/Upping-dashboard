"use client";

import { Controller, useFormContext } from "react-hook-form";
import type { FieldPath, FieldPathByValue } from "react-hook-form";
import type { ProductDetail, ProductInput, VariantInput } from "@/lib/api/catalog-types";
import { messages } from "@/lib/i18n";
import { useLanguage } from "../providers";
import { BilingualField, fieldStyles, FormField } from "../ui";
import { messageKey } from "./common";

export type ProductField = FieldPath<ProductInput>;
export type LabelKey = keyof typeof messages.en;

export const emptyText = () => ({ en: "", ar: "" });

export function newVariant(isDefault = false): VariantInput {
  return {
    label: emptyText(), sku: "", barcode: "", price: 0, compareAtPrice: null, salePrice: null,
    saleStartsAt: null, saleEndsAt: null, reorderLevel: 5, isActive: true, isDefault,
  };
}

export function initialProduct(product?: ProductDetail): ProductInput {
  if (product) {
    return {
      name: product.name, tagline: product.tagline, description: product.description, slug: product.slug,
      categoryId: product.categoryId, brandId: product.brandId, skinTypes: product.skinTypes, maxPerOrder: product.maxPerOrder,
      isActive: product.isActive, images: product.images, ingredients: product.ingredients, metaTitle: product.metaTitle,
      metaDescription: product.metaDescription,
      variants: product.variants.map((variant) => {
        const { id, label, sku, barcode, price, compareAtPrice, salePrice, saleStartsAt, saleEndsAt, reorderLevel, isActive, isDefault } = variant;
        return { id, label, sku, barcode, price, compareAtPrice, salePrice, saleStartsAt, saleEndsAt, reorderLevel, isActive, isDefault };
      }),
    };
  }
  return {
    name: emptyText(), tagline: emptyText(), description: emptyText(), slug: "", categoryId: "", brandId: "",
    skinTypes: [], maxPerOrder: 3, isActive: true, variants: [newVariant(true)], images: [], ingredients: [],
    metaTitle: emptyText(), metaDescription: emptyText(),
  };
}

export function PairField({ name, label, required = false, multiline = false, onEnglishChange }: {
  name: "name" | "tagline" | "description" | "metaTitle" | "metaDescription" | `variants.${number}.label` | `images.${number}.alt` | `ingredients.${number}`;
  label: LabelKey; required?: boolean; multiline?: boolean; onEnglishChange?: (value: string) => void;
}) {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const readError = (language: "en" | "ar") => {
    const message = form.getFieldState(`${name}.${language}`, form.formState).error?.message;
    return message ? t(messageKey(message, "checkForm")) : undefined;
  };
  return <BilingualField label={t(label)} required={required} errors={{ en: readError("en"), ar: readError("ar") }}>
    {(language, attributes) => {
      const props = {
        ...attributes,
        ...form.register(`${name}.${language}`, { onChange: (event) => { if (language === "en") onEnglishChange?.(event.target.value); } }),
        className: fieldStyles,
        lang: language,
        dir: language === "ar" ? "rtl" : "ltr",
      };
      return multiline ? <textarea rows={4} {...props} /> : <input {...props} />;
    }}
  </BilingualField>;
}

export function ProductText({ name, label, required = false, onChange }: {
  name: FieldPathByValue<ProductInput, string>; label: LabelKey; required?: boolean; onChange?: () => void;
}) {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const error = form.getFieldState(name, form.formState).error?.message;
  return <FormField label={t(label)} required={required} error={error ? t(messageKey(error, "checkForm")) : undefined}>{(attributes) =>
    <input {...attributes} {...form.register(name, { onChange })} className={fieldStyles} dir="ltr" />}
  </FormField>;
}

export function ProductNumber({ name, label, required = false, integer = false }: {
  name: FieldPathByValue<ProductInput, number | null>; label: LabelKey; required?: boolean; integer?: boolean;
}) {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const message = form.getFieldState(name, form.formState).error?.message;
  return <FormField label={t(label)} required={required} error={message ? t(messageKey(message, "checkForm")) : undefined}>{(attributes) =>
    <input {...attributes} {...form.register(name, { setValueAs: (value) => value === "" || value === null ? (required ? 0 : null) : Number(value) })}
      type="number" step={integer ? "1" : "0.01"} min="0" dir="ltr" className={fieldStyles} />}
  </FormField>;
}

const cairoInput = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23",
});

export function toCairoInput(value: string | null) {
  return value && Number.isFinite(Date.parse(value)) ? cairoInput.format(new Date(value)).replace(" ", "T") : "";
}

export function fromCairoInput(value: string) {
  if (!value) return null;
  const naive = Date.parse(value + ":00Z");
  if (!Number.isFinite(naive)) return "invalid";
  for (const offset of [2, 3]) {
    const candidate = new Date(naive - offset * 3600000).toISOString();
    if (toCairoInput(candidate) === value) return candidate;
  }
  return "invalid";
}

export function ProductDate({ name, label }: {
  name: `variants.${number}.saleStartsAt` | `variants.${number}.saleEndsAt`; label: LabelKey;
}) {
  const { t } = useLanguage();
  const form = useFormContext<ProductInput>();
  const message = form.getFieldState(name, form.formState).error?.message;
  return <FormField label={t(label)} error={message ? t(messageKey(message, "checkForm")) : undefined}>{(attributes) =>
    <Controller control={form.control} name={name} render={({ field }) => <input {...attributes} name={field.name} ref={field.ref}
      onBlur={field.onBlur} onChange={(event) => field.onChange(fromCairoInput(event.target.value))}
      value={toCairoInput(field.value)} type="datetime-local" dir="ltr" className={fieldStyles} />} />}
  </FormField>;
}
