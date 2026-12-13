// api/orders/cancel/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/app/[locale]/supabase-client";

export async function POST(req: Request) {
  try {
    const { orderId, reason, notes } = await req.json();
    const authHeader = req.headers.get("authorization");
    

    
    // Get current user from auth header
    const token = authHeader?.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get order details
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .single();
    
    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    
    // Check if order can be cancelled
    if (order.status === "delivered") {
      return NextResponse.json({ error: "Cannot cancel delivered order" }, { status: 400 });
    }
    if (order.status === "cancelled") {
      return NextResponse.json({ error: "Order already cancelled" }, { status: 400 });
    }
    if (order.status === "shipped") {
      return NextResponse.json({ error: "Cannot cancel shipped order" }, { status: 400 });
    }
    
    // 1. Create cancellation request record (auto-approved)
    const { data: cancelReq, error: cancelError } = await supabase
      .from("cancellation_requests")
      .insert({
        order_id: orderId,
        user_id: user.id,
        reason: reason,
        notes: notes,
        status: "approved", // Auto-approved for immediate cancellation
        processed_by: user.id,
        processed_at: new Date().toISOString()
      })
      .select()
      .single();
    
    if (cancelError) {
      console.error("Cancel request error:", cancelError);
      return NextResponse.json({ error: `Failed to create cancellation request: ${cancelError.message}` }, { status: 500 });
    }
    
    // 2. Update order status to cancelled
    await supabase.rpc("update_order_status", {
      p_order_id: orderId,
      p_new_status: "cancelled",
      p_reason: reason,
      p_user_id: user.id
    });
    
    // 3. Refund wallet if wallet was used
    if (order.wallet_amount && order.wallet_amount > 0) {
      const { data: wallet } = await supabase
        .from("wallets")
        .select("id, balance_cash")
        .eq("user_id", user.id)
        .single();
      
      if (wallet) {
        await supabase
          .from("wallets")
          .update({ 
            balance_cash: wallet.balance_cash + order.wallet_amount,
            updated_at: new Date().toISOString()
          })
          .eq("id", wallet.id);
        
        await supabase
          .from("wallet_transactions")
          .insert({
            wallet_id: wallet.id,
            user_id: user.id,
            amount: order.wallet_amount,
            type: "refund",
            status: "completed",
            reference_id: orderId,
            description: `Refund for cancelled order ${order.order_number}`,
            created_at: new Date().toISOString()
          });
      }
    }
    
    // 4. Refund gift card if gift card was used
    if (order.gift_card_amount && order.gift_card_amount > 0 && order.gift_card_id) {
      const { data: giftCard } = await supabase
        .from("gift_cards")
        .select("*")
        .eq("id", order.gift_card_id)
        .single();
      
      if (giftCard) {
        const newAmount = (giftCard.amount || 0) + order.gift_card_amount;
        await supabase
          .from("gift_cards")
          .update({
            amount: newAmount,
            is_used: newAmount <= 0 ? giftCard.is_used : false,
            updated_at: new Date().toISOString()
          })
          .eq("id", giftCard.id);
        
        await supabase
          .from("gift_card_transactions")
          .insert({
            gift_card_id: giftCard.id,
            user_id: user.id,
            amount: order.gift_card_amount,
            type: "refund",
            status: "completed",
            order_id: orderId,
            description: `Refund for cancelled order ${order.order_number}`,
            created_at: new Date().toISOString()
          });
      }
    }
    
    // 5. If Stripe payment, create refund (optional - you might want to handle this async)
    if (order.payment_method === "stripe" && order.stripe_payment_intent_id && order.total > 0) {
      // Call Stripe refund - you can do this sync or queue it
      try {
        const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
        await stripe.refunds.create({
          payment_intent: order.stripe_payment_intent_id,
          amount: Math.round(order.total * 100),
          reason: "requested_by_customer",
          metadata: {
            order_id: orderId,
            order_number: order.order_number,
            cancellation_reason: reason
          }
        });
      } catch (stripeError) {
        console.error("Stripe refund error:", stripeError);
        // Don't fail the cancellation if Stripe refund fails - queue for later
      }
    }
    
    return NextResponse.json({ 
      success: true, 
      message: "Order cancelled successfully",
      cancellationRequest: cancelReq
    });
    
  } catch (error) {
    console.error("Cancel error:", error);
    return NextResponse.json({ error: `Failed to cancel orde : ${error}` }, { status: 500 });
  }
}