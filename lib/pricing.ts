import type { Product } from "@/app/[locale]/types";
import type { CartLineSnapshot } from "@/lib/shop/types";

/** Unit price after product-level discount (same logic as the shop product card). */
export function getDiscountedUnitPrice(
  basePrice: number,
  discount: number,
  discountType: "fixed" | "percentage"
): number {
  if (!discount || discount <= 0) return basePrice;
  if (discountType === "fixed") {
    return Math.max(0, basePrice - discount);
  }
  return Math.max(0, basePrice - (basePrice * discount) / 100);
}

export function getOriginalTagPrice(
  basePrice: number,
  discount: number,
  discountType: "fixed" | "percentage"
): number | null {
  if (!discount || discount <= 0) return null;
  return basePrice;
}

/** Line total before tax: discounted unit × qty */
export function getLineSubtotal(
  unitBasePrice: number,
  product: Pick<Product, "discount" | "discount_type">,
  quantity: number
): number {
  const unit = getDiscountedUnitPrice(
    unitBasePrice,
    product.discount ?? 0,
    product.discount_type
  );
  return unit * quantity;
}

/** Estimated tax amount for a line (taxes field = percentage on product). */
export function getLineTaxAmount(
  unitBasePrice: number,
  product: Pick<Product, "discount" | "discount_type" | "taxes">,
  quantity: number
): number {
  const subtotal = getLineSubtotal(unitBasePrice, product, quantity);
  const rate = product.taxes ?? 0;
  if (rate <= 0) return 0;
  return (subtotal * rate) / 100;
}

export function formatAed(amount: number, locale?: string): string {
  return new Intl.NumberFormat(locale ?? "en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function cartLineSubtotal(snap: CartLineSnapshot, quantity: number): number {
  return getLineSubtotal(snap.basePrice, {
    discount: snap.discount,
    discount_type: snap.discountType,
  }, quantity);
}

export function cartLineTax(snap: CartLineSnapshot, quantity: number): number {
  return getLineTaxAmount(snap.basePrice, {
    discount: snap.discount,
    discount_type: snap.discountType,
    taxes: snap.taxes,
  }, quantity);
}
