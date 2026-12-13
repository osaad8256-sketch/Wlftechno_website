import { NextResponse } from "next/server";
import { stripe, createStripeSession } from "@/lib/stripe";
import { createSupabaseFromAuthHeader, nextOrderNumber } from "@/lib/api-utils";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { amount, idempotencyKey } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    // 1. Check for existing order with same idempotency key
    if (idempotencyKey) {
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("*")
        .eq("idempotency_key", idempotencyKey)
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (existingOrder) {
        if (existingOrder.stripe_session_id) {
          try {
            const session = await stripe.checkout.sessions.retrieve(existingOrder.stripe_session_id);
            if (session.status === "open") {
              return NextResponse.json({
                orderId: existingOrder.id,
                orderNumber: existingOrder.order_number,
                checkoutUrl: session.url,
                type: "gift_card",
                redirectUrl: "/gift-cards",
              });
            }
          } catch (e) {
            console.error("Error retrieving existing session:", e);
          }
        }
      }
    }

    // 2. Get next order number
    const { data: lastOrder } = await supabase
      .from("orders")
      .select("order_number")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const orderNumber = nextOrderNumber(lastOrder?.order_number);

    // 3. Create the "order" record for the gift card
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: userData.user.id,
        order_number: orderNumber,
        total: amount,
        status: "payment_pending",
        payment_status: "unpaid",
        type: "gift_card",
        idempotency_key: idempotencyKey,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error("Error creating gift card order:", orderError);
      return NextResponse.json({ error: "Failed to create purchase record" }, { status: 500 });
    }

    // 4. Create Stripe Session
    const origin = req.headers.get("origin") || "";
    const stripeSession = await createStripeSession({
      order,
      remainingAmount: amount,
      type: "gift_card",
      origin,
    });

    if (!stripeSession) {
      return NextResponse.json({ error: "Failed to create payment session" }, { status: 500 });
    }

    // 5. Update order with session ID
    await supabase
      .from("orders")
      .update({ stripe_session_id: stripeSession.id })
      .eq("id", order.id);

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.order_number,
      total: order.total,
      type: "gift_card",
      checkoutUrl: stripeSession.url,
      redirectUrl: "/gift-cards",
    });

  } catch (error) {
    console.error("Unexpected error in gift card purchase:", error);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}
