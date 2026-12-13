// app/api/orders/manage/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function createSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(req: Request) {
  try {
    const supabaseAdmin = createSupabaseAdmin();
    const body = await req.json();
    const { action, orderId, reason, notes, userId } = body;

    if (!orderId || !action) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get order details with product info
    const { data: order, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select(`
        *,
        product:products(*)
      `)
      .eq("id", orderId)
      .single();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      );
    }

    let updateData: any = {
      updated_at: new Date().toISOString(),
    };

    switch (action) {
      case "cancel":
        // Cancel order and restore stock
        updateData = {
          ...updateData,
          status: "cancelled",
          cancellation_reason: reason || notes || "Cancelled by user",
          cancellation_notes: notes || null,
          cancellable_until: null,
        };

        // Restore stock to product
        await restoreProductStock(
          supabaseAdmin,
          order.product_id,
          1
        );

        // Refund wallet if used
        if (order.wallet_amount && order.wallet_amount > 0) {
          await refundWallet(
            supabaseAdmin,
            order.user_id,
            order.wallet_amount,
            order.order_number
          );
        }

        // Refund gift card if used
        if (order.gift_card_amount && order.gift_card_amount > 0 && order.gift_card_id) {
          await refundGiftCard(
            supabaseAdmin,
            order.gift_card_id,
            order.gift_card_amount,
            order.user_id,
            order.order_number
          );
        }

        // Process Stripe refund if paid
        if (order.payment_method === "stripe" && order.payment_status === "paid") {
          await processStripeRefund(order);
        }

        break;

      case "approve":
        // Approve order
        updateData = {
          ...updateData,
          status: "confirmed",
        };
        break;

      case "ship":
        // Mark as shipped
        updateData = {
          ...updateData,
          status: "shipped",
        };
        break;

      case "deliver":
        // Mark as delivered
        updateData = {
          ...updateData,
          status: "delivered",
          delivered_at: new Date().toISOString(),
          returnable_until: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        };
        break;

      case "return":
        // Process return
        updateData = {
          ...updateData,
          status: "returned",
          cancellation_reason: reason || "Returned by customer",
          cancellation_notes: notes || null,
        };

        // Restore stock
        if (order.product_id) {
          await restoreProductStock(
            supabaseAdmin,
            order.product_id,
            1
          );
        }

        // Refund payment
        if (order.payment_status === "paid") {
          await processStripeRefund(order);
        }

        break;

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

    // Update order status
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update(updateData)
      .eq("id", orderId);

    if (updateError) {
      console.error("Update error:", updateError);
      return NextResponse.json(
        { error: "Failed to update order" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      action,
      orderId,
      message: `Order ${action} successfully`,
    });

  } catch (error) {
    console.error("Manage order error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function restoreProductStock(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  productId: string | null,
  quantity: number
) {
  if (!productId) return;

  try {
    const { data: product } = await supabaseAdmin
      .from("products")
      .select("stock")
      .eq("id", productId)
      .single();

    if (!product) {
      console.error("Product not found for stock restoration:", productId);
      return;
    }

    const newStock = (product.stock || 0) + quantity;

    await supabaseAdmin
      .from("products")
      .update({
        stock: newStock,
        updated_at: new Date().toISOString(),
      })
      .eq("id", productId);

    console.log(`✅ Restored ${quantity} to product ${productId}. New stock: ${newStock}`);
  } catch (error) {
    console.error("Restore stock error:", error);
  }
}

async function refundWallet(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  userId: string,
  amount: number,
  orderNumber: string
) {
  try {
    const { data: wallet } = await supabaseAdmin
      .from("wallets")
      .select("id, balance_cash")
      .eq("user_id", userId)
      .single();

    if (!wallet) {
      console.error("Wallet not found for user:", userId);
      return;
    }

    const newBalance = (wallet.balance_cash || 0) + amount;

    await supabaseAdmin
      .from("wallets")
      .update({
        balance_cash: newBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", wallet.id);

    await supabaseAdmin.from("wallet_transactions").insert({
      wallet_id: wallet.id,
      user_id: userId,
      amount: amount,
      type: "refund",
      status: "completed",
      reference_id: wallet.id,
      description: `Refund for cancelled order ${orderNumber}`,
      created_at: new Date().toISOString()
    });

    console.log(`✅ Refunded ${amount} AED to wallet for user ${userId}`);
  } catch (error) {
    console.error("Wallet refund error:", error);
  }
}

async function refundGiftCard(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  giftCardId: string,
  amount: number,
  userId: string,
  orderNumber: string
) {
  try {
    const { data: giftCard } = await supabaseAdmin
      .from("gift_cards")
      .select("*")
      .eq("id", giftCardId)
      .single();

    if (!giftCard) {
      console.error("Gift card not found:", giftCardId);
      return;
    }

    const newAmount = (giftCard.amount || 0) + amount;

    await supabaseAdmin
      .from("gift_cards")
      .update({
        amount: newAmount,
        is_used: newAmount <= 0,
        updated_at: new Date().toISOString()
      })
      .eq("id", giftCardId);

    await supabaseAdmin.from("gift_card_transactions").insert({
      gift_card_id: giftCardId,
      user_id: userId,
      amount: amount,
      type: "refund",
      status: "completed",
      description: `Refund for cancelled order ${orderNumber}`,
      created_at: new Date().toISOString()
    });

    console.log(`✅ Refunded ${amount} AED to gift card ${giftCardId}`);
  } catch (error) {
    console.error("Gift card refund error:", error);
  }
}

async function processStripeRefund(order: any) {
  try {
    const Stripe = require("stripe");
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

    if (order.stripe_payment_intent_id) {
      await stripe.refunds.create({
        payment_intent: order.stripe_payment_intent_id,
        amount: Math.round(order.total * 100),
        reason: "requested_by_customer",
        metadata: {
          order_id: order.id,
          order_number: order.order_number,
        }
      });
      console.log(`✅ Processed Stripe refund for order ${order.order_number}`);
    }
  } catch (error) {
    console.error("Stripe refund error:", error);
  }
}