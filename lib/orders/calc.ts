import type { CartLine } from "@/lib/shop/types";
import { cartLineSubtotal, cartLineTax } from "@/lib/pricing";

export type CheckoutTotals = {
  subtotal: number;
  tax: number;
  vate: number;
  shipping_price: number;
  total: number;
  coupon_deduction?: number;
};

export function calculateCheckoutTotals(
  cartLines: CartLine[],
  shippingPrice: number,
  coupon?: { type: "percentage" | "fixed"; value: number },
): CheckoutTotals {
  const subtotal = cartLines.reduce(
    (sum, line) => sum + cartLineSubtotal(line.snapshot, line.quantity),
    0,
  );
  const tax = cartLines.reduce(
    (sum, line) => sum + cartLineTax(line.snapshot, line.quantity),
    0,
  );
  
  // Calculate vate as a percentage of the subtotal per line
  const vate = cartLines.reduce((sum, line) => {
    const lineSubtotal = cartLineSubtotal(line.snapshot, line.quantity);
    const lineVatAmount = (lineSubtotal * (line.vate ?? 0)) / 100;
    return sum + lineVatAmount;
  }, 0);

  const shipping = Number.isFinite(shippingPrice) ? Math.max(0, shippingPrice) : 0;

  let coupon_deduction = 0;
  if (coupon) {
    if (coupon.type === "percentage") {
      coupon_deduction = (subtotal * coupon.value) / 100;
    } else {
      coupon_deduction = coupon.value;
    }
  }

  return {
    subtotal,
    tax,
    vate,
    shipping_price: shipping,
    coupon_deduction,
    total: Math.max(0, subtotal + tax + vate + shipping - coupon_deduction),
  };
}

export function toOrderItemRows(orderId: string, cartLines: CartLine[]) {
  return cartLines.map((line) => {
    const unitPrice = line.snapshot.unitPrice ?? line.snapshot.basePrice ?? 0;
    const discountPerUnit = Math.max(0, (line.snapshot.basePrice ?? unitPrice) - unitPrice);
    const discountAmount = discountPerUnit * line.quantity;
    const totalPrice = unitPrice * line.quantity;
    
    // Calculate VAT amount based on percentage of line subtotal
    const lineSubtotal = cartLineSubtotal(line.snapshot, line.quantity);
    const vatAmount = (lineSubtotal * (line.vate ?? 0)) / 100;

    return {
      order_id: orderId,
      product_id: line.productId,
      variant_id: line.variantId,
      color_id: line.colorId,
      name_snapshot: line.snapshot.name,
      image_snapshot: line.snapshot.imageUrl,
      unit_price: unitPrice,
      quantity: line.quantity,
      discount_amount: discountAmount,
      total_price: totalPrice,
      vate: vatAmount,
      source_type: "normal",
    };
  });
}
