// app/api/verification/create-payment/route.ts
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const {
      verificationId: existingVerificationId,
      user_id,
      productData,
      installmentData,
      priceData, // ✅ استقبل الب��انات الصحيحة
      personalData,
      deliveryData,
      addressId,
      shippingMethodId,
    } = await req.json();

    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const { colorId, varientId, quantity = 1, name, price: productPrice, main_image } = productData;

    // ✅ استخدم priceData الصحيح من الـ Frontend
    const {
      totalPrice = 0,
      depositAmount = 0,
      monthlyPayment = 0,
      totalInterest = 0,
      shippingCost = 0,
    } = priceData || {};

    console.log("Payment Data:", {
      totalPrice,
      depositAmount,
      monthlyPayment,
      totalInterest,
      shippingCost,
      months: installmentData.months,
    });

    // 1. CREATE OR GET MERCHANT VERIFICATION
    let verificationId: string;

    if (existingVerificationId) {
      verificationId = existingVerificationId;

      await supabaseAdmin
        .from("merchant_verifications")
        .update({
          product_id: productData.id,
          installment_plan_id: installmentData.id,
          delivery_data: deliveryData,
          personal_data: personalData,
          color_id: colorId,
          variant_id: varientId,
          quantity: quantity || 1,
          total_payments: installmentData.months,
          updated_at: new Date().toISOString(),
        })
        .eq("id", verificationId);
    } else {
      const { data: existingVerification } = await supabaseAdmin
        .from("merchant_verifications")
        .select("id")
        .eq("user_id", user_id)
        .eq("status", "draft")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (existingVerification) {
        verificationId = existingVerification.id;

        await supabaseAdmin
          .from("merchant_verifications")
          .update({
            product_id: productData.id,
            installment_plan_id: installmentData.id,
            delivery_data: deliveryData,
            personal_data: personalData,
            color_id: colorId,
            variant_id: varientId,
            quantity: quantity || 1,
            updated_at: new Date().toISOString(),
          })
          .eq("id", verificationId);
      } else {
        const { data: newVerification, error: createError } = await supabaseAdmin
          .from("merchant_verifications")
          .insert({
            user_id: user_id,
            status: "draft",
            current_step: 5,
            product_id: productData.id,
            installment_plan_id: installmentData.id,
            delivery_data: deliveryData,
            personal_data: personalData,
            color_id: colorId,
            variant_id: varientId,
            quantity: quantity || 1,
            total_payments: installmentData.months,
            deposit_paid: false,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError || !newVerification) {
          console.error("Failed to create verification:", createError);
          return NextResponse.json(
            { error: "Failed to create verification" },
            { status: 500 }
          );
        }

        verificationId = newVerification.id;
      }
    }

    // 2. SAVE PERSONAL INFO
    if (personalData && verificationId) {
      await supabaseAdmin
        .from("verification_personal")
        .upsert({
          verification_id: verificationId,
          full_name: personalData.full_name,
          national_id: personalData.national_id,
          date_of_birth: personalData.date_of_birth,
          phone_number: personalData.phone_number,
          email: personalData.email,
          residential_address: personalData.residential_address,
          city: personalData.city,
          country: personalData.country,
        });
    }

    // 3. SAVE DELIVERY ADDRESS
    if (addressId && verificationId) {
      const { data: address } = await supabaseAdmin
        .from("user_addresses")
        .select("*")
        .eq("id", addressId)
        .single();

      if (address) {
        await supabaseAdmin
          .from("merchant_verifications")
          .update({
            delivery_data: {
              ...deliveryData,
              address: address
            }
          })
          .eq("id", verificationId);
      }
    }

    // 4. CREATE CUSTOMER IN STRIPE
    let customerId: string;

    const { data: existingCustomer } = await supabaseAdmin
      .from("merchant_verifications")
      .select("stripe_customer_id")
      .eq("user_id", user_id)
      .not("stripe_customer_id", "is", null)
      .maybeSingle();

    if (existingCustomer?.stripe_customer_id) {
      customerId = existingCustomer.stripe_customer_id;
    } else {
      const customer = await stripe.customers.create({
        email: personalData?.email,
        name: personalData?.full_name,
        phone: personalData?.phone_number,
        metadata: {
          user_id: user_id,
          verification_id: verificationId,
        },
      });
      customerId = customer.id;
    }

    // 5. CREATE STRIPE PRICE ✅ استخدم monthlyPayment الصحيح
    const stripePrice = await stripe.prices.create({
      unit_amount: Math.round(monthlyPayment * 100), // ✅ الصحيح!
      currency: "aed",
      recurring: {
        interval: "month",
        interval_count: 1,
      },
      product_data: {
        name: `${productData.name}${quantity > 1 ? ` (x${quantity})` : ''} - Monthly Payment`,
        metadata: {
          verification_id: verificationId,
          product_id: productData.id,
          color_id: colorId || '',
          variant_id: varientId || '',
          quantity: quantity.toString(),
          total_months: installmentData.months.toString(),
          monthly_amount: monthlyPayment.toFixed(2),
        },
      },
    });

    // 6. CREATE CHECKOUT SESSION
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      payment_method_collection: "always",
      mode: "subscription",
      line_items: [
        {
          price: stripePrice.id,
          quantity: 1,
        },
        {
          price_data: {
            currency: "aed",
            product_data: {
              name: `${productData.name}${quantity > 1 ? ` (x${quantity})` : ''} - Down Payment`,
              description: `${installmentData.deposit_percentage}% down payment`,
              images: main_image ? [main_image] : [],
            },
            unit_amount: Math.round(depositAmount * 100),
          },
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: 30,
        metadata: {
          verification_id: verificationId,
          product_id: productData.id,
          total_months: installmentData.months.toString(),
          monthly_amount: monthlyPayment.toFixed(2),
          total_price: totalPrice.toFixed(2),
        },
      },
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&verification_id=${verificationId}`,
      cancel_url: `${origin}/checkout/cancel?verification_id=${verificationId}`,
      metadata: {
        verification_id: verificationId,
        product_id: productData.id,
        quantity: quantity.toString(),
        deposit_amount: depositAmount.toFixed(2),
        monthly_payment: monthlyPayment.toFixed(2),
        total_price: totalPrice.toFixed(2),
        total_interest: totalInterest.toFixed(2),
        type: "installment_subscription",
      },
    });

    // 7. UPDATE VERIFICATION WITH STRIPE INFO ✅ احفظ البيانات الصحيحة
    await supabaseAdmin
      .from("merchant_verifications")
      .update({
        stripe_customer_id: customerId,
        stripe_subscription_id: session.subscription,
        total_price: totalPrice,
        deposit_amount: depositAmount,
        monthly_amount: monthlyPayment,
        total_payments: installmentData.months,
        shipping_methods_id: shippingMethodId || '',
        updated_at: new Date().toISOString(),
      })
      .eq("id", verificationId);

    return NextResponse.json({
      success: true,
      url: session.url,
      sessionId: session.id,
      verificationId: verificationId,
      paymentDetails: {
        totalPrice,
        depositAmount,
        monthlyPayment,
        months: installmentData.months,
      }
    });

  } catch (error) {
    console.error("Stripe error:", error);
    return NextResponse.json(
      { 
        error: "Failed to create payment session", 
        details: error instanceof Error ? error.message : "Unknown error" 
      },
      { status: 500 }
    );
  }
}