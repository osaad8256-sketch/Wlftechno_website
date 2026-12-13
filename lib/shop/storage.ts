import { STORAGE_CART, STORAGE_FAVORITES, type CartLine, type FavoriteEntry } from "./types";

export function readCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_CART);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    return (Array.isArray(parsed) ? parsed : []).map(line => ({
      ...line,
      productId: line.productId ?? null,
      collectionId: line.collectionId ?? null,
      variantId: line.variantId ?? null,
      colorId: line.colorId ?? null,
      remoteId: line.remoteId ?? null,
    }));
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_CART, JSON.stringify(lines));
  } catch {
    /* quota */
  }
}

export function readFavorites(): FavoriteEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_FAVORITES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FavoriteEntry[];
    return (Array.isArray(parsed) ? parsed : []).map(entry => ({
      ...entry,
      productId: entry.productId ?? null,
      collectionId: entry.collectionId ?? null,
    }));
  } catch {
    return [];
  }
}

export function writeFavorites(entries: FavoriteEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(entries));
  } catch {
    /* quota */
  }
}

export function lineKey(
  productId: string,
  variantId: string | null,
  colorId: string | null
) {
  return `${productId}|${variantId ?? ""}|${colorId ?? ""}`;
}
