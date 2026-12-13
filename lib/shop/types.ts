import type { Product, SelectionType } from "@/app/[locale]/types";

export const STORAGE_CART = "wolf-techno:cart:v1";
export const STORAGE_FAVORITES = "wolf-techno:favorites:v1";

export type CartLineSnapshot = {
  name: string;
  subtitle?: string;
  imageUrl: string;
  /** Selected variant/color/base list price before product discount */
  basePrice: number;
  discount: number;
  unitPrice: number;

  discountType: "fixed" | "percentage";
  taxes: number;
  vate: number;
  
  variantName?: string;
  colorName?: string;
  colorCode?: string;
};

export type CartLine = {
  clientLineId: string;
  productId: string | null;
  collectionId: string | null;
  quantity: number;
  vate: number;
  variantId: string | null;
  colorId: string | null;
  snapshot: CartLineSnapshot;
  /** Supabase row id when synced */
  remoteId: string | null;
  selectionType: SelectionType;
};

export type FavoriteEntry = {
  productId: string | null;
  collectionId: string | null;
  addedAt: number;
};