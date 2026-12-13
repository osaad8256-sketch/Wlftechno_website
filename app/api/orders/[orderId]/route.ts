import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { stripe, createStripeSession } from "@/lib/stripe";

function createSupabaseFromAuthHeader(authHeader: string | null) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment variables are missing");
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  });
}

// DELETE - Cancel an order
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await params;

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", userData.user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Check if order can be cancelled
    if (!["draft", "pending", "payment_pending"].includes(order.status)) {
      return NextResponse.json(
        { error: `Order cannot be cancelled in ${order.status} status` },
        { status: 400 }
      );
    }

    // Refund wallet if any amount was deducted, including gift card amounts
    const refundAmount = (order.wallet_amount || 0) + (order.gift_card_amount || 0);
      console.log("this is our refunc" , refundAmount )
    
    if (refundAmount > 0) {
      const { data: wallet } = await supabase
        .from("wallets")
        .select("id, balance_cash")
        .eq("user_id", userData.user.id)
        .single();
      console.log("this is our refunc" , refundAmount , "this is our wallets" , wallet)
      if (wallet) {
        const { error: walletUpdateError } = await supabase
          .from("wallets")
          .update({
            balance_cash: wallet.balance_cash + refundAmount,
            updated_at: new Date().toISOString()
          })
          .eq("id", wallet.id);

        if (!walletUpdateError) {
          // Record refund transaction
          await supabase.from("wallet_transactions").insert({
            wallet_id: wallet.id,
            user_id: userData.user.id,
            amount: refundAmount,
            type: "order_refund",
            status: "completed",
            reference_id: orderId,
            description: `Refund for cancelled order ${order.order_number}`,
            created_at: new Date().toISOString()
          });
        }
      }
    }

    // Cancel Stripe session if exists
    if (order.stripe_session_id) {
      try {
        await stripe.checkout.sessions.expire(order.stripe_session_id);
      } catch (stripeError) {
        console.error("Error expiring Stripe session:", stripeError);
      }
    }

    // Update order status
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancellation_reason: "user_cancelled"
      })
      .eq("id", orderId);

    if (updateError) {
      return NextResponse.json({ error: "Failed to cancel order" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Order cancelled successfully" });

  } catch (error) {
    console.error("Error cancelling order:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST - Resume an order
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

  const { orderId } = await params;

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", userData.user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Check if order has a Stripe session
    if (!order.stripe_session_id) {
      return NextResponse.json(
        { error: "No payment session found for this order" },
        { status: 400 }
      );
    }

    // Retrieve Stripe session
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);

    if (session.status === 'open') {
      return NextResponse.json({
        checkoutUrl: session.url,
        orderId: order.id,
        orderNumber: order.order_number,
      });
    } else if (session.status === 'expired') {
      return NextResponse.json(
        { error: "Payment session has expired" },
        { status: 410 }
      );
    } else if (session.payment_status === 'paid') {
      return NextResponse.json(
        { error: "Order has already been paid" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Cannot resume payment session" },
      { status: 400 }
    );

  } catch (error) {
    console.error("Error resuming order:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH - Update payment for an existing order
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await params;
    const body = await req.json();
    const { paymentMethod, walletAmount, giftCardCode, couponCode } = body;

    // Get order details
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", userData.user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!["pending", "payment_pending", "payment_failed"].includes(order.status)) {
      return NextResponse.json({ error: "Order payment cannot be updated in current status" }, { status: 400 });
    }

    let currentTotal = order.total;
    let couponDeduction = order.coupon_amount || 0;
    let newCouponCode = order.coupon_code;

    // 1. Handle Coupon Update
    if (couponCode && !order.coupon_code) {
      const { data: coupon, error: couponError } = await supabase
        .from("coupones")
        .select("*")
        .eq("code", couponCode)
        .eq("is_active", true)
        .maybeSingle();

      if (!couponError && coupon && (!coupon.max_usage || coupon.current_usage < coupon.max_usage)) {
        if (coupon.type === "percentage") {
          couponDeduction = (order.subtotal * coupon.value) / 100;
        } else {
          couponDeduction = coupon.value;
        }
        newCouponCode = couponCode;
        
        // Update total with coupon
        currentTotal = Math.max(0, order.subtotal + order.tax + order.vate + order.shipping_price - couponDeduction);
        
        // Increment coupon usage
        await supabase
          .from("coupones")
          .update({ current_usage: (coupon.current_usage || 0) + 1 })
          .eq("id", coupon.id);
      }
    }

    let walletUsed = walletAmount || 0;
    let giftCardUsed = 0;
    let giftCardId = null;
    let giftCardRecord = null;

    // 2. Handle Gift Card
    if (giftCardCode && !order.gift_card_id) {
      const { data: gc, error: gcError } = await supabase
        .from("gift_cards")
        .select("id, amount, is_used, is_active, code")
        .eq("code", giftCardCode)
        .maybeSingle();

      if (gcError || !gc || !gc.is_active || gc.is_used) {
        return NextResponse.json({ error: "Invalid or already used gift card" }, { status: 400 });
      }

      giftCardId = gc.id;
      giftCardRecord = gc;
      giftCardUsed = Math.min(gc.amount, currentTotal - walletUsed);
    }

    // 3. Handle Wallet Deduction
    if (walletUsed > 0) {
      const { data: wallet, error: walletError } = await supabase
        .from("wallets")
        .select("id, balance_cash, is_active")
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (walletError || !wallet || !wallet.is_active || wallet.balance_cash < walletUsed) {
        return NextResponse.json({ error: "Insufficient wallet balance" }, { status: 400 });
      }

      // Deduct from wallet
      await supabase
        .from("wallets")
        .update({
          balance_cash: wallet.balance_cash - walletUsed,
          updated_at: new Date().toISOString()
        })
        .eq("id", wallet.id);

      // Record transaction
      await supabase.from("wallet_transactions").insert({
        wallet_id: wallet.id,
        user_id: userData.user.id,
        amount: -walletUsed,
        type: "order_payment",
        status: "completed",
        reference_id: order.id,
        description: `Payment for order ${order.order_number}`,
        created_at: new Date().toISOString()
      });
    }

    // 4. Handle Gift Card Deduction
    if (giftCardUsed > 0 && giftCardId && giftCardRecord) {
      await supabase
        .from("gift_cards")
        .update({
          amount: giftCardRecord.amount - giftCardUsed,
          is_used: true,
          updated_at: new Date().toISOString()
        })
        .eq("id", giftCardId);

      await supabase.from("gift_card_transactions").insert({
        gift_card_id: giftCardId,
        user_id: userData.user.id,
        amount: -giftCardUsed,
        type: "redeem",
        status: "completed",
        description: `Used for order ${order.order_number}`,
        created_at: new Date().toISOString()
      });
    }

    const remainingAmount = currentTotal - walletUsed - giftCardUsed;
    const isDirectPayment = remainingAmount <= 0.01 || paymentMethod === "cash_on_delivery";

    const updateData: any = {
      total: currentTotal,
      coupon_code: newCouponCode,
      coupon_amount: couponDeduction,
      wallet_amount: (order.wallet_amount || 0) + walletUsed,
      gift_card_amount: (order.gift_card_amount || 0) + giftCardUsed,
      gift_card_id: giftCardId || order.gift_card_id,
      payment_method: remainingAmount <= 0.01 ? (giftCardUsed > 0 ? "gift_card" : (walletUsed > 0 ? "wallet" : order.payment_method)) : (paymentMethod === "cash_on_delivery" ? "cash_on_delivery" : "stripe"),
      updated_at: new Date().toISOString()
    };

    if (isDirectPayment) {
      updateData.status = "processing";
      updateData.payment_status = remainingAmount <= 0.01 ? "paid" : order.payment_status;
      if (remainingAmount <= 0.01) {
        updateData.paid_at = new Date().toISOString();
      }
    } else {
      updateData.status = "payment_pending";
    }

    // Update the order
    const { error: updateError } = await supabase
      .from("orders")
      .update(updateData)
      .eq("id", orderId);

    if (updateError) {
      throw updateError;
    }

    // If Stripe is needed
    if (!isDirectPayment) {
      const protocol = req.headers.get("x-forwarded-proto") || "http";
      const host = req.headers.get("host");
      let origin = `${protocol}://${host}`;
      if (!host || origin === "http://null" || origin === "https://null") {
        origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      }

      const stripeSession = await createStripeSession({
        order: {
          id: order.id,
          order_number: order.order_number,
          user_id: order.user_id,
          total: currentTotal,
        },
        remainingAmount,
        type: "product",
        origin,
        walletDeduction: updateData.wallet_amount,
        giftCardDeduction: updateData.gift_card_amount,
      });

      if (stripeSession) {
        await supabase
          .from("orders")
          .update({
            stripe_session_id: stripeSession.id,
            updated_at: new Date().toISOString()
          })
          .eq("id", orderId);

        return NextResponse.json({
          success: true,
          checkoutUrl: stripeSession.url,
          orderId: order.id
        });
      }
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      redirectUrl: `/order/success/${order.id}`
    });

  } catch (error) {
    console.error("Error updating order payment:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}