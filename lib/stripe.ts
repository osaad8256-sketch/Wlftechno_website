import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is missing from environment variables");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function createStripeSession({
  order,
  remainingAmount,
  type,
  origin,
  targetWallet,
  walletDeduction,
  giftCardDeduction,
}: {
  order: { id: string; order_number: string; user_id: string; total: number };
  remainingAmount: number;
  type: "product" | "gift_card" | "wallet_topup";
  origin: string;
  targetWallet?: string;
  walletDeduction?: number;
  giftCardDeduction?: number;
}) {
  try {
    let lineItems: any[] = [];
    if (remainingAmount > 0) {
      lineItems.push({
        price_data: {
          currency: "aed",
          product_data: {
            name: type === "product"
              ? `Order ${order.order_number}`
              : type === "gift_card"
                ? "Gift Card Purchase"
                : "Wallet Topup",
            description: `Order ID: ${order.id}`,
          },
          unit_amount: Math.round(remainingAmount * 100),
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      success_url: type === "wallet_topup"
        ? `${origin}/wallet?status=success&order_id=${order.id}&session_id={CHECKOUT_SESSION_ID}`
        : type === "gift_card"
          ? `${origin}/gift-cards?status=success&order_id=${order.id}&session_id={CHECKOUT_SESSION_ID}`
          : `${origin}/order/success/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: type === "wallet_topup"
        ? `${origin}/wallet?status=cancelled`
        : type === "gift_card"
          ? `${origin}/gift-cards?status=cancelled`
          : `${origin}/checkout?order_id=${order.id}&status=cancelled`,
      metadata: {
        order_id: order.id,
        user_id: order.user_id,
        type: type,
        target_wallet: targetWallet || "",
        remaining_amount: remainingAmount.toString(),
        original_total: order.total.toString(),
        wallet_deduction: (walletDeduction || 0).toString(),
        gift_card_deduction: (giftCardDeduction || 0).toString(),
      },
      payment_intent_data: {
        metadata: {
          order_id: order.id,
          user_id: order.user_id,
        },
        description: `Order ${order.order_number} - ${walletDeduction && walletDeduction > 0 ? `Wallet: AED ${walletDeduction} ` : ''}${giftCardDeduction && giftCardDeduction > 0 ? `Gift Card: AED ${giftCardDeduction} ` : ''}`,
      },
      expires_at: Math.floor(Date.now() / 1000) + 1800,
    });

    return session;
  } catch (error) {
    console.error("Stripe session creation error:", error);
    return null;
  }
}
