"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, ChevronRight, ClipboardList, FileText, Image as ImageIcon, Layers3, Search, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";
import { createProduct, getProduct, getStoreProduct, liveProducts, updateProduct } from "@/lib/api/products";
import type { ProductDetail, ProductInput } from "@/lib/api/catalog-types";
import type { ApiError } from "@/lib/api/client";
import { productSchema } from "@/lib/catalog-validation";
import { hasPermission } from "@/lib/permissions";
import { RequirePermission, useAuth } from "../auth-provider";
import { useLanguage, useNavigationGuard, useToast } from "../providers";
import { ErrorState, LoadingState, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogHeading, StatusPill, useTaxonomies } from "./common";
import { initialProduct, type ProductField } from "./product-form-fields";
import { GeneralPanel, ImagesPanel, IngredientsPanel, SeoPanel, VariantsPanel } from "./product-panels";
import { StockPanel } from "./stock-panel";

const tabs = [
  { id: "general", title: "general", description: "generalIntro", icon: FileText },
  { id: "variants", title: "variants", description: "variantsIntro", icon: Layers3 },
  { id: "images", title: "images", description: "imagesIntro", icon: ImageIcon },
  { id: "ingredients", title: "ingredients", description: "ingredientsIntro", icon: ClipboardList },
  { id: "stock", title: "stock", description: "stockIntro", icon: Boxes },
  { id: "seo", title: "seo", description: "seoIntro", icon: Search },
] as const;

type Tab = typeof tabs[number]["id"];

function tabForField(field: string): Tab {
  if (field.startsWith("variants")) return "variants";
  if (field.startsWith("images")) return "images";
  if (field.startsWith("ingredients")) return "ingredients";
  if (field.startsWith("meta")) return "seo";
  return "general";
}

function ProductEditor({ product }: { product?: ProductDetail }) {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const canEdit = hasPermission(user, ["catalog.write"]);
  const canAdjust = hasPermission(user, ["inventory.adjust"]);
  const router = useRouter();
  const client = useQueryClient();
  const notify = useToast();
  const { setDirty } = useNavigationGuard();
  const { categories, brands } = useTaxonomies(canEdit);
  const [active, setActive] = useState<Tab>(canEdit ? "general" : "stock");
  const [baseline, setBaseline] = useState(product);
  // Stock writes advance the version without changing the editable fields.
  // Never adopt a newer version over a concurrent catalog edit.
  const rowVersion = product && JSON.stringify(initialProduct(product)) === JSON.stringify(initialProduct(baseline))
    ? product.rowVersion : baseline?.rowVersion ?? "";
  const prices = useQuery({
    queryKey: ["products", "store", product?.slug, product?.rowVersion],
    queryFn: () => getStoreProduct(product!.slug),
    enabled: liveProducts && active === "variants" && !!product?.isActive && !product.archivedAt,
    staleTime: 0,
  });
  const form = useForm<ProductInput>({
    defaultValues: initialProduct(product),
    resolver: zodResolver(productSchema),
    shouldFocusError: false,
  });

  useEffect(() => {
    setDirty(form.formState.isDirty);
    return () => setDirty(false);
  }, [form.formState.isDirty, setDirty]);

  const mutation = useMutation({
    mutationFn: (input: ProductInput) => product ? updateProduct(product.id, input, rowVersion) : createProduct(input),
    onSuccess: (saved) => {
      setBaseline(saved);
      form.reset(initialProduct(saved));
      setDirty(false);
      void client.invalidateQueries({ queryKey: ["products"] });
      client.setQueryData(["products", "detail", saved.id], saved);
      void client.invalidateQueries({ queryKey: ["categories"] });
      void client.invalidateQueries({ queryKey: ["brands"] });
      void client.invalidateQueries({ queryKey: ["media"] });
      void client.invalidateQueries({ queryKey: ["dashboard"] });
      notify(t("saved"));
      if (!product) router.push("/products");
    },
    onError: (error: ApiError) => {
      const fields = Object.entries(error.fields ?? {});
      const editable = fields.filter(([field]) => field !== "rowVersion");
      for (const [field, message] of editable) form.setError(field as ProductField, { message });
      if (editable[0]) setActive(tabForField(editable[0][0]));
      notify(t(error.status === 409 ? "staleProduct" : apiMessage(error)));
    },
  });

  function invalid(errors: FieldErrors<ProductInput>) {
    const first = Object.keys(errors)[0];
    if (first) setActive(tabForField(first));
    notify(t("checkForm"));
  }

  const errorTabs = new Set(Object.keys(form.formState.errors).map(tabForField));
  const title = product ? product.name[locale] : t("addProduct");
  const subtitle = t(product ? canEdit ? "editProduct" : "viewProduct" : "generalIntro");
  const error = categories.isError || brands.isError;

  return <>
    <nav aria-label={t("catalog") + " · " + t("products")} className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-muted">
      <Link href="/products" className="inline-flex min-h-11 items-center font-semibold hover:text-green-900 hover:underline">{t("products")}</Link>
      <ChevronRight size={15} aria-hidden="true" className="rtl:rotate-180" /><span className="break-words" aria-current="page">{title}</span>
    </nav>
    <CatalogHeading title={title} description={subtitle} action={product && <StatusPill tone={product.isActive ? "positive" : "neutral"}>{t(product.archivedAt ? "archived" : product.isActive ? "active" : "inactive")}</StatusPill>} />
    {error && <div className={panelStyles}><ErrorState retry={() => { void categories.refetch(); void brands.refetch(); }} /></div>}
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit((input) => mutation.mutate(input), invalid)} noValidate className={panelStyles + " min-w-0"}>
        <Tabs.Root dir={locale === "ar" ? "rtl" : "ltr"} value={active} onValueChange={(value) => setActive(value as Tab)}>
          <Tabs.List aria-label={t("existingProduct")} className="grid grid-cols-2 gap-1.5 border-b border-sand-200 p-3 sm:flex sm:flex-wrap sm:p-4">
            {tabs.map(({ id, title, icon: Icon }) => <Tabs.Trigger type="button" key={id} value={id} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-start text-sm font-semibold text-muted hover:bg-green-50 data-[state=active]:border-sand-200 data-[state=active]:bg-green-100 data-[state=active]:text-green-900">
              <Icon size={16} className="shrink-0" aria-hidden="true" />{t(title)}
              {errorTabs.has(id) && <span title={t("tabError")} className="ms-0.5 size-2 shrink-0 rounded-full bg-error"><span className="sr-only">{t("tabError")}</span></span>}
            </Tabs.Trigger>)}
          </Tabs.List>
          {tabs.map(({ id, title, description }) => <Tabs.Content value={id} key={id} className="min-w-0 p-4 sm:p-6">
            <div className="mb-4 grid gap-1.5">
              <h2 className="text-xl font-bold">{t(title)}</h2><p className="text-muted">{t(description)}</p>
            </div>
            {id === "stock" ? <StockPanel product={product} canAdjust={canAdjust} /> : <fieldset disabled={!canEdit} className="min-w-0">
              {id === "general" && <GeneralPanel categories={categories.data ?? []} brands={brands.data ?? []} edit={!!product} archived={!!product?.archivedAt} />}
              {id === "variants" && <VariantsPanel prices={prices.data?.id === product?.id ? prices.data?.variants : undefined} unavailable={prices.isError} />}
              {id === "images" && <ImagesPanel />}
              {id === "ingredients" && <IngredientsPanel />}
              {id === "seo" && <SeoPanel />}
            </fieldset>}
          </Tabs.Content>)}
        </Tabs.Root>
        {canEdit && <div className="flex flex-wrap justify-end gap-2 border-t border-sand-200 p-4 sm:px-6">
          <Link className={secondaryButton} href="/products">{t("cancel")}</Link>
          <button className={primaryButton} disabled={mutation.isPending || categories.isPending || brands.isPending}><Save size={17} />{t(mutation.isPending ? "saving" : "saveProduct")}</button>
        </div>}
      </form>
    </FormProvider>
  </>;
}

function ExistingProduct({ id }: { id: string }) {
  const { t } = useLanguage();
  const result = useQuery<ProductDetail, ApiError>({ queryKey: ["products", "detail", id], queryFn: () => getProduct(id) });
  if (result.isPending) return <div className={panelStyles}><LoadingState /></div>;
  if (result.error?.status === 404) return <section className={panelStyles + " grid justify-items-start gap-3 p-6"}><h1 className="text-2xl font-bold">{t("productMissing")}</h1><Link className={secondaryButton} href="/products">{t("products")}</Link></section>;
  if (!result.data) return <div className={panelStyles}><ErrorState retry={() => void result.refetch()} /></div>;
  return <ProductEditor key={id} product={result.data} />;
}

export function EditProductPage({ id }: { id: string }) {
  return <RequirePermission permissions={["catalog.write", "inventory.adjust"]}><ExistingProduct id={id} /></RequirePermission>;
}

export function NewProductPage() {
  return <RequirePermission permissions={["catalog.write"]}><ProductEditor /></RequirePermission>;
}
