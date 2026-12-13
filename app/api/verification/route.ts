// app/api/installment/payment/route.ts
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});

export async function POST(req: Request) {
  try {
    const { verificationId, productData, installmentData, depositAmount, orderNumber } = await req.json();

    if (!verificationId || !depositAmount || depositAmount <= 0) {
      return NextResponse.json({ error: "Invalid payment amount" }, { status: 400 });
    }

    // Get origin URL for redirects
    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "aed",
            product_data: {
              name: `${productData?.name || "Product"} - Installment Down Payment`,
              description: `Deposit for ${installmentData?.installment_plans?.name || "Custom Plan"} (${installmentData?.installment_plans?.months || 0} months)`,
              images: productData?.main_image ? [productData.main_image] : [],
            },
            unit_amount: Math.round(depositAmount * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&verification_id=${verificationId}`,
      cancel_url: `${origin}/checkout/cancel?verification_id=${verificationId}`,
      metadata: {
        verification_id: verificationId,
        product_id: productData?.id,
        installment_plan_id: installmentData?.installment_plan_id,
        deposit_amount: depositAmount.toString(),
        order_number: orderNumber || `ORDER-${Date.now()}`,
      },
      customer_email: (await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!).auth.getUser()).data.user?.email,
    });

    return NextResponse.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error("Stripe error:", error);
    return NextResponse.json({ error: "Failed to create payment session" }, { status: 500 });
  }
}