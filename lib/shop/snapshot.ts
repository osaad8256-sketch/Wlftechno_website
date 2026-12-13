import type { Product, ProductColor, Variant } from "@/app/[locale]/types";
import { getDiscountedUnitPrice } from "../pricing";
import type { CartLineSnapshot } from "./types";

export function buildCartSnapshotFromSelection(
  product: Product,
  selected: { variant?: Variant | null; color?: ProductColor | null }
): CartLineSnapshot {
  const basePrice =
    (product.price ?? 0) +
    (selected.color?.price ?? 0) +
    (selected.variant?.price ?? 0);
  const name =
    selected.variant?.name ?? selected.color?.name ?? product.name;
  const subtitle =
    selected.variant?.sup_title ??
    product.short_description ??
    product.categories?.name;
  const imageUrl =
    selected.variant?.image_url ??
    selected.color?.url_images?.src?.[0] ??
    product.main_image;
  
  const unitPrice = getDiscountedUnitPrice(
    basePrice,
    product.discount ?? 0,
    product.discount_type
  );

  return {
    name,
    subtitle,
    imageUrl,
    basePrice,
    unitPrice,
    discount: product.discount ?? 0,
    discountType: product.discount_type,
    taxes: product.taxes ?? 0,
    vate: product.vate ?? 0,
    variantName: selected.variant?.name,
    colorName: selected.color?.name,
    colorCode: selected.color?.code,
  };
}
