export type Badge = "BESTSELLER";
export interface ProductSize {
  id: string;
  label_en: string;
  label_ar: string;
  price: number;
  compareAtPrice?: number;
  inStock: boolean;
}

export type Brand =
  | "Upping Studio"
  | "Velour"
  | "Bloomlab"
  | "Aura Atelier"
  | "Rosewater Lab"
  | "Mallow Beauty"
  | "Lumière"
  | "Soft Ritual"
  | "Kindred Skin"
  | "Petal & Co."
  | "Sunday Muse";

export interface Product {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  tagline_en?: string;
  tagline_ar?: string;
  price: number;
  compareAtPrice?: number;
  rating: number;
  reviewCount: number;
  images: string[];
  category: "Lips" | "Face" | "Eyes" | "Skincare";
  collections?: ("bundles-kits")[];
  brand: Brand;
  skinTypes: ("Dry" | "Oily" | "Combination" | "Sensitive")[];
  sizes: ProductSize[];
  defaultSizeId?: string;
  badges: Badge[];
  inStock: boolean;
  ingredients: string[];
  createdAt: string;
  salesCount: number;
}

export function getDefaultSize(product: Product): ProductSize | undefined {
  return product.sizes.find((size) => size.id === product.defaultSizeId) ?? product.sizes[0];
}
