import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { CartLine } from "@/lib/shop/types";
import { calculateCheckoutTotals, toOrderItemRows, type CheckoutTotals } from "@/lib/orders/calc";
import { stripe } from "@/lib/stripe";

type CreateOrderPayload = {
  type?: "product" | "gift_card" | "wallet_topup";
  amount?: number;
  targetWallet?: "cash" | "auction";
  cartLines?: CartLine[];
  addressId?: string;
  shippingMethodId?: string;
  paymentMethod: string;
  paymentPlanId?: string;
  walletAmount?: number;
  giftCardAmount?: number;
  giftCardCode?: string;
  couponCode?: string;
  idempotencyKey?: string;
};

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

function nextOrderNumber(lastOrderNumber: string | null) {
  const fallback = 10001;
  if (!lastOrderNumber) return `ORDER-${fallback}`;

  const numericPart = Number(lastOrderNumber.replace(/[^\d]/g, ""));
  if (!Number.isFinite(numericPart) || numericPart <= 0) return `ORDER-${fallback}`;
  return `ORDER-${numericPart + 1}`;
}

async function createStripeSessionForWalletOrGiftCard(
  amount: number,
  type: string,
  origin: string,
  targetWallet?: string,
  userId?: string,
  userEmail?: string
) {
  try {
    const productName = type === "gift_card" ? "Gift Card Purchase" : "Wallet Topup";
    const description = type === "gift_card"
      ? "Purchase a gift card"
      : `Top up your ${targetWallet === "auction" ? "auction" : "cash"} wallet`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "aed",
            product_data: {
              name: productName,
              description: description,
            },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/${type === "gift_card" ? "gift-cards" : "wallet"}?success=true&amount=${amount}`,
      cancel_url: `${origin}/${type === "gift_card" ? "gift-cards" : "wallet"}?canceled=true`,
      metadata: {
        type: type,
        target_wallet: targetWallet || "",
        amount: amount.toString(),
        user_id: userId || "",
      },
      payment_intent_data: {
        metadata: {
          type: type,
          target_wallet: targetWallet || "",
          user_id: userId || "",
        },
        description: `${productName} - AED ${amount}`,
      },
      expires_at: Math.floor(Date.now() / 1000) + 1800,
    });

    return session;
  } catch (error) {
    console.error("Stripe session creation error for wallet/gift card:", error);
    return null;
  }
}

async function createStripeSessionForOrder(
  order: any,
  remainingAmount: number,
  type: string,
  origin: string,
  targetWallet?: string,
  walletDeduction?: number,
  giftCardDeduction?: number
) {
  try {
    let lineItems: any[] = [];

    if (remainingAmount > 0) {
      lineItems.push({
        price_data: {
          currency: "aed",
          product_data: {
            name: type === "product"
              ? `Order ${order.order_number}`
              : "Payment",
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
      success_url: `${origin}/order/success/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?order_id=${order.id}&status=cancelled`,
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

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as CreateOrderPayload;
    const type = body.type || "product";
    console.log("this is our body", body);

    // Basic Validation based on type
    if (type === "product") {
      if (!body?.cartLines?.length) {
        return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
      }
      if (!body.addressId || !body.shippingMethodId) {
        return NextResponse.json({ error: "Missing address or shipping method" }, { status: 400 });
      }
    } else if (type === "gift_card" || type === "wallet_topup") {
      const isGiftCardPayment = body.paymentMethod === "gift_card";
      if (!isGiftCardPayment && (!body.amount || body.amount <= 0)) {
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
      }
      if (type === "wallet_topup" && !body.targetWallet) {
        return NextResponse.json({ error: "Missing target wallet" }, { status: 400 });
      }
    }

    // ========== WALLET TOPUP or GIFT CARD (NO ORDER CREATION) ==========
    if (type === "wallet_topup" || type === "gift_card") {
      const amount = body.amount!;
      const targetWallet = body.targetWallet || "cash";
      const paymentMethod = body.paymentMethod;

      // Handle direct payment via existing wallet balance
      const isDirectWalletPayment = paymentMethod === "wallet";
      const isGiftCardPayment = paymentMethod === "gift_card";
      const needsStripe = !isDirectWalletPayment && !isGiftCardPayment && amount > 0;

      // Handle gift card payment method (redeeming existing gift card)
      if (isGiftCardPayment && body.giftCardCode) {
        const { data: gc, error: gcError } = await supabase
          .from("gift_cards")
          .select("id, amount, is_used, is_active, code")
          .eq("code", body.giftCardCode)
          .maybeSingle();

        if (gcError || !gc || !gc.is_active || gc.is_used) {
          return NextResponse.json({ error: "Invalid or already used gift card" }, { status: 400 });
        }

        if (gc.amount < amount) {
          return NextResponse.json({ error: "Insufficient gift card balance" }, { status: 400 });
        }

        // Deduct from gift card
        const newAmount = gc.amount - amount;
        await supabase
          .from("gift_cards")
          .update({
            amount: newAmount,
            updated_at: new Date().toISOString()
          })
          .eq("id", gc.id);

        await supabase.from("gift_card_transactions").insert({
          gift_card_id: gc.id,
          user_id: userData.user.id,
          amount: -amount,
          type: type === "gift_card" ? "purchase" : "redeem",
          status: "completed",
          description: type === "gift_card" ? `Purchased gift card` : `Wallet topup using gift card`,
          created_at: new Date().toISOString()
        });

        // If this is a gift_card purchase, create a new gift card
        if (type === "gift_card") {
          const code = `WOLF-${Math.random().toString(36).toUpperCase().substring(2, 10)}`;
          await supabase.from("gift_cards").insert({
            user_id: userData.user.id,
            code: code,
            amount: amount,
            is_active: true,
            is_used: false,
            created_at: new Date().toISOString()
          });
        }

        // If this is wallet_topup, add to wallet
        if (type === "wallet_topup") {
          const balanceField = targetWallet === "cash" ? "balance_cash" : "balance_auction";
          const { data: wallet, error: walletError } = await supabase
            .from("wallets")
            .select("id, balance_cash, balance_auction")
            .eq("user_id", userData.user.id)
            .single();

          if (walletError || !wallet) {
            return NextResponse.json({ error: "Wallet not found" }, { status: 400 });
          }

          const newBalance = (wallet[balanceField] || 0) + amount;
          await supabase
            .from("wallets")
            .update({
              [balanceField]: newBalance,
              updated_at: new Date().toISOString()
            })
            .eq("id", wallet.id);

          await supabase.from("wallet_transactions").insert({
            wallet_id: wallet.id,
            user_id: userData.user.id,
            amount: amount,
            type: "topup",
            status: "completed",
            description: `Wallet topup of AED ${amount}`,
            created_at: new Date().toISOString()
          });
        }

        return NextResponse.json({
          success: true,
          redirectUrl: type === "gift_card" ? "/gift-cards" : "/wallet",
          message: `${type === "gift_card" ? "Gift card" : "Wallet topup"} completed successfully`
        });
      }

      // Handle direct wallet payment
      if (isDirectWalletPayment) {
        const balanceField = type === "wallet_topup" ? (targetWallet === "cash" ? "balance_cash" : "balance_auction") : null;

        // For wallet_topup using wallet balance, just add to wallet (no deduction needed, just add)
        if (type === "wallet_topup") {
          const { data: wallet, error: walletError } = await supabase
            .from("wallets")
            .select("id, balance_cash, balance_auction")
            .eq("user_id", userData.user.id)
            .single();

          if (walletError || !wallet) {
            return NextResponse.json({ error: "Wallet not found" }, { status: 400 });
          }

          const newBalance = (wallet[balanceField!] || 0) + amount;
          await supabase
            .from("wallets")
            .update({
              [balanceField!]: newBalance,
              updated_at: new Date().toISOString()
            })
            .eq("id", wallet.id);

          await supabase.from("wallet_transactions").insert({
            wallet_id: wallet.id,
            user_id: userData.user.id,
            amount: amount,
            type: "topup",
            status: "completed",
            description: `Wallet topup using wallet balance`,
            created_at: new Date().toISOString()
          });
        } else if (type === "gift_card") {
          // For gift_card purchase using wallet balance
          const { data: wallet, error: walletError } = await supabase
            .from("wallets")
            .select("id, balance_cash")
            .eq("user_id", userData.user.id)
            .single();

          if (walletError || !wallet || wallet.balance_cash < amount) {
            return NextResponse.json({ error: "Insufficient wallet balance" }, { status: 400 });
          }

          const newBalance = wallet.balance_cash - amount;
          await supabase
            .from("wallets")
            .update({
              balance_cash: newBalance,
              updated_at: new Date().toISOString()
            })
            .eq("id", wallet.id);

          await supabase.from("wallet_transactions").insert({
            wallet_id: wallet.id,
            user_id: userData.user.id,
            amount: -amount,
            type: "gift_card_purchase",
            status: "completed",
            description: `Gift card purchase of AED ${amount}`,
            created_at: new Date().toISOString()
          });

          // Create the gift card
          const code = `WOLF-${Math.random().toString(36).toUpperCase().substring(2, 10)}`;
          await supabase.from("gift_cards").insert({
            user_id: userData.user.id,
            code: code,
            amount: amount,
            is_active: true,
            is_used: false,
            created_at: new Date().toISOString()
          });
        }

        return NextResponse.json({
          success: true,
          redirectUrl: type === "gift_card" ? "/gift-cards" : "/wallet",
          message: `${type === "gift_card" ? "Gift card" : "Wallet topup"} completed successfully`
        });
      }

      // Handle Stripe payment for wallet topup or gift card purchase
      if (needsStripe) {
        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host");
        let origin = `${protocol}://${host}`;
        if (!host || origin === "http://null" || origin === "https://null") {
          origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
        }

        const stripeSession = await createStripeSessionForWalletOrGiftCard(
          amount,
          type,
          origin,
          targetWallet,
          userData.user.id,
          userData.user.email
        );

        if (!stripeSession) {
          return NextResponse.json({ error: "Failed to create payment session" }, { status: 500 });
        }

        return NextResponse.json({
          success: true,
          checkoutUrl: stripeSession.url,
          redirectUrl: type === "gift_card" ? "/gift-cards" : "/wallet",
          type: type,
          amount: amount
        });
      }

      return NextResponse.json({ error: "Invalid payment method for wallet/gift card operation" }, { status: 400 });
    }

    // ========== PRODUCT ORDER (WITH ORDER CREATION) ==========
    if (type === "product") {
      if (body.idempotencyKey) {
        const { data: existingOrder } = await supabase
          .from("orders")
          .select(`
            id, 
            order_number, 
            total, 
            payment_status, 
            status,
            stripe_session_id,
            created_at
          `)
          .eq("user_id", userData.user.id)
          .in("status", ["pending", "payment_pending", "draft"])
          .in("payment_status", ["pending", "unpaid"])
          .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existingOrder) {
          console.log(`Found existing order: ${existingOrder.id} with status: ${existingOrder.status}`);

          if (existingOrder.stripe_session_id) {
            try {
              const session = await stripe.checkout.sessions.retrieve(existingOrder.stripe_session_id);
              if (session.status === 'open') {
                return NextResponse.json({
                  orderId: existingOrder.id,
                  orderNumber: existingOrder.order_number,
                  total: existingOrder.total,
                  checkoutUrl: session.url,
                  recurring: true,
                  message: "Resuming existing checkout session",
                });
              }
              if (session.status === 'expired') {
                await supabase
                  .from("orders")
                  .update({
                    status: "payment_expired",
                    updated_at: new Date().toISOString()
                  })
                  .eq("id", existingOrder.id);
                return NextResponse.json({
                  error: "Your previous payment session has expired. Please create a new order.",
                  expiredOrderId: existingOrder.id,
                }, { status: 410 });
              }
              if (session.payment_status === 'paid') {
                return NextResponse.json({
                  error: "This order has already been paid for.",
                  orderId: existingOrder.id,
                }, { status: 400 });
              }
            } catch (stripeError) {
              console.error("Error retrieving Stripe session:", stripeError);
            }
          }

          if (existingOrder.status === "draft" || existingOrder.status === "pending") {
            const orderAge = Date.now() - new Date(existingOrder.created_at).getTime();
            if (orderAge < 10 * 60 * 1000) {
              return NextResponse.json({
                error: "You have a pending order that hasn't been processed yet.",
                pendingOrderId: existingOrder.id,
                orderAge: orderAge,
              }, { status: 409 });
            }
            await supabase.from("orders").delete().eq("id", existingOrder.id);
          }
        }
      }

      let totals: CheckoutTotals = { subtotal: 0, tax: 0, shipping_price: 0, total: 0, vate: 0 };
      let shippingMethod = null;

      // Validate Shipping Method
      const { data: sm, error: shippingError } = await supabase
        .from("shipping_methods")
        .select("id, price, is_active")
        .eq("id", body.shippingMethodId!)
        .eq("is_active", true)
        .maybeSingle();

      if (shippingError || !sm) {
        return NextResponse.json({ error: "Invalid shipping method" }, { status: 400 });
      }
      shippingMethod = sm;

      // Validate Address
      const { data: address, error: addressError } = await supabase
        .from("user_addresses")
        .select("id, user_id")
        .eq("id", body.addressId!)
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (addressError || !address) {
        return NextResponse.json({ error: "Invalid address" }, { status: 400 });
      }

      // Handle Coupon Validation
      let couponInfo = undefined;
      if (body.couponCode) {
        const { data: coupon, error: couponError } = await supabase
          .from("coupones")
          .select("*")
          .eq("code", body.couponCode)
          .eq("is_active", true)
          .maybeSingle();

        if (!couponError && coupon && (!coupon.max_usage || coupon.current_usage < coupon.max_usage)) {
          couponInfo = { type: coupon.type as "percentage" | "fixed", value: coupon.value };
        }
      }

      totals = calculateCheckoutTotals(body.cartLines!, Number(shippingMethod.price ?? 0), couponInfo);

      let walletUsed = body.walletAmount || 0;
      let giftCardUsed = body.giftCardAmount || 0;
      let giftCardId = null;
      let giftCardRecord = null;

      if (body.giftCardCode) {
        const { data: gc, error: gcError } = await supabase
          .from("gift_cards")
          .select("id, amount, is_used, is_active, code")
          .eq("code", body.giftCardCode)
          .maybeSingle();

        if (gcError || !gc || !gc.is_active || gc.is_used) {
          return NextResponse.json({ error: "Invalid or already used gift card" }, { status: 400 });
        }

        giftCardId = gc.id;
        giftCardRecord = gc;
        giftCardUsed = gc.amount;
      }

      let couponDeduction = totals.coupon_deduction || 0;
      const baseTotalBeforeCoupon = totals.subtotal + totals.tax + totals.shipping_price;
      const excessCoupon = Math.max(0, couponDeduction - baseTotalBeforeCoupon);
      const amountAfterCoupon = Math.max(0, baseTotalBeforeCoupon - couponDeduction);
      const excessGiftCard = Math.max(0, giftCardUsed - amountAfterCoupon);
      const totalExcess = excessCoupon + excessGiftCard;

      let walletRecord = null;
      console.log("Calculated excess:", totalExcess, "Wallet used:", walletUsed);

      if (walletUsed > 0.0001 || totalExcess > 0) {
        const { data: wallet, error: walletError } = await supabase
          .from("wallets")
          .select("id, balance_cash, is_active")
          .eq("user_id", userData.user.id)
          .maybeSingle();

        if (walletError) {
          return NextResponse.json({ error: "Wallet lookup failed" }, { status: 500 });
        }

        if (!wallet || !wallet.is_active) {
          if (walletUsed > 0) {
            return NextResponse.json({ error: "Wallet not available for deduction" }, { status: 400 });
          }
        }

        if (wallet && walletUsed > 0 && wallet.balance_cash < walletUsed) {
          return NextResponse.json({ error: "Insufficient wallet balance" }, { status: 400 });
        }

        walletRecord = wallet;
      }

      const remainingAmount = totals.total - walletUsed - giftCardUsed;

      const { data: lastOrderRow } = await supabase
        .from("orders")
        .select("order_number")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const orderNumber = nextOrderNumber(lastOrderRow?.order_number ?? null);
      let finalPaymentMethod = body.paymentMethod;
      if (remainingAmount <= 0.01) {
        if (giftCardUsed >= totals.total) {
          finalPaymentMethod = "gift_card";
        } else if (walletUsed >= totals.total) {
          finalPaymentMethod = "wallet";
        } else {
          finalPaymentMethod = "mixed";
        }
      }
      if (remainingAmount > 0.01) {
        finalPaymentMethod = "stripe";
      }

      const isDirectPayment = remainingAmount <= 0.01 || body.paymentMethod === "cash_on_delivery";
      const initialStatus = "pending";
      const initialPaymentStatus =
        remainingAmount <= 0.01
          ? "paid"
          : (walletUsed > 0 || giftCardUsed > 0
            ? "partially_paid"
            : "pending");
      const effectiveCouponAmount = couponDeduction - excessCoupon;
      const effectiveGiftCardAmount = giftCardUsed - excessGiftCard;

      const orderInsertData: any = {
        order_number: orderNumber,
        user_id: userData.user.id,
        status: initialStatus,
        payment_status: initialPaymentStatus,
        payment_method: finalPaymentMethod,
        subtotal: totals.subtotal,
        shipping_price: totals.shipping_price,
        tax: totals.tax,
        vate: totals.vate,
        total: totals.total,
        wallet_amount: walletUsed,
        gift_card_amount: effectiveGiftCardAmount,
        gift_card_id: giftCardId,
        coupon_code: body.couponCode,
        coupon_amount: effectiveCouponAmount,
        type: type,
        idempotency_key: body.idempotencyKey,
        address_id: body.addressId,
        shipping_method_id: body.shippingMethodId,
      };

      if (body.paymentPlanId) {
        orderInsertData.payment_plan_id = body.paymentPlanId;
      }

      const { data: orders, error: orderError } = await supabase
        .from("orders")
        .insert(orderInsertData)
        .select("id, order_number, total, user_id")
        .single();

      if (orderError || !orders) {
        console.error("Order creation error:", orderError);
        return NextResponse.json({ error: `Failed to create order: ${orderError?.message || "unknown error"}` }, { status: 500 });
      }

      const orderItemsPayload = toOrderItemRows(orders.id, body.cartLines!);
      const { error: itemsError } = await supabase.from("order_items").insert(orderItemsPayload);

      if (itemsError) {
        console.error("Order items creation error:", itemsError);
        await supabase.from("orders").delete().eq("id", orders.id);
        return NextResponse.json({ error: `Failed to create order items ${itemsError.message}` }, { status: 500 });
      }

      if (walletUsed > 0 || totalExcess > 0) {
        if (!walletRecord) {
          // If wallet doesn't exist, we can't process deductions or excess
          if (walletUsed > 0) {
            await supabase.from("orders").delete().eq("id", orders.id);
            return NextResponse.json({ error: "Wallet not found. Please contact support." }, { status: 400 });
          }
          // If it's just excess, we might skip it or log it, but the instruction is "only in sign up"
          // We'll skip for now to adhere strictly to the rule
        } else {
          const netChange = totalExcess - walletUsed;
          const newBalance = walletRecord.balance_cash + netChange;

          const { error: wUpdateError } = await supabase
            .from("wallets")
            .update({
              balance_cash: newBalance,
              updated_at: new Date().toISOString()
            })
            .eq("id", walletRecord.id);

          if (wUpdateError) {
            console.error("Wallet update error:", wUpdateError);
            if (walletUsed > 0) {
              await supabase.from("orders").delete().eq("id", orders.id);
              return NextResponse.json({ error: `Wallet update failed: ${wUpdateError.message}` }, { status: 500 });
            }
          }
        }

        if (walletRecord && walletUsed > 0) {
          const { error: transactionError } = await supabase
            .from("wallet_transactions")
            .insert({
              wallet_id: walletRecord.id,
              user_id: userData.user.id,
              amount: -walletUsed,
              type: "order_payment",
              status: "completed",
              reference_id: orders.id,
              description: `Payment for order ${orderNumber}`,
              created_at: new Date().toISOString()
            });

          if (transactionError) {
            console.error("Wallet deduction transaction creation error:", transactionError);
          }
        }

        if (walletRecord && totalExcess > 0) {
          const { error: excessTransactionError } = await supabase
            .from("wallet_transactions")
            .insert({
              wallet_id: walletRecord.id,
              user_id: userData.user.id,
              amount: totalExcess,
              type: "excess_refund",
              status: "completed",
              reference_id: orders.id,
              description: `Excess from coupon/gift card for order ${orderNumber}`,
              created_at: new Date().toISOString()
            });

          if (excessTransactionError) {
            console.error("Wallet excess transaction creation error:", excessTransactionError);
          }
        }
      }

      if (giftCardUsed > 0 && giftCardId && giftCardRecord) {
        const newAmount = giftCardRecord.amount - giftCardUsed;

        const { error: gcUpdateError } = await supabase
          .from("gift_cards")
          .update({
            amount: newAmount,
            is_used: true,
            updated_at: new Date().toISOString()
          })
          .eq("id", giftCardId);

        if (gcUpdateError) {
          console.error("Gift card deduction error:", gcUpdateError);
          if (walletUsed > 0 && walletRecord) {
            await supabase
              .from("wallets")
              .update({
                balance_cash: walletRecord.balance_cash,
                updated_at: new Date().toISOString()
              })
              .eq("user_id", userData.user.id);
          }
          await supabase.from("orders").delete().eq("id", orders.id);
          return NextResponse.json({ error: `Gift card deduction failed: ${gcUpdateError.message}` }, { status: 500 });
        }

        const { error: gcTransactionError } = await supabase
          .from("gift_card_transactions")
          .insert({
            gift_card_id: giftCardId,
            user_id: userData.user.id,
            amount: -giftCardUsed,
            type: "redeem",
            status: "completed",
            description: `Used for order ${orderNumber}`,
            created_at: new Date().toISOString()
          });

        if (gcTransactionError) {
          console.error("Gift card transaction creation error:", gcTransactionError);
        }
      }

      let stripeSession = null;

      try {
        const needsStripe = remainingAmount > 0.01 && body.paymentMethod !== "cash_on_delivery";
        console.log("needs stripe", needsStripe, "amount", remainingAmount);

        if (needsStripe) {
          const protocol = req.headers.get("x-forwarded-proto") || "http";
          const host = req.headers.get("host");
          let origin = `${protocol}://${host}`;
          if (!host || origin === "http://null" || origin === "https://null") {
            origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
          }

          stripeSession = await createStripeSessionForOrder(
            orders,
            remainingAmount,
            type,
            origin,
            body.targetWallet,
            walletUsed,
            giftCardUsed
          );

          if (!stripeSession) {
            throw new Error("Failed to create Stripe checkout session");
          }

          const { error: updateError } = await supabase
            .from("orders")
            .update({
              stripe_session_id: stripeSession.id,
              status: "payment_pending",
              updated_at: new Date().toISOString()
            })
            .eq("id", orders.id);

          if (updateError) {
            console.error("Failed to update order with Stripe session:", updateError);
          }

          return NextResponse.json({
            orderId: orders.id,
            orderNumber: orders.order_number,
            total: orders.total,
            type: type,
            checkoutUrl: stripeSession.url
          });
        } else if (isDirectPayment) {
          const isFullyPaid = remainingAmount <= 0.01;

          const updateData: any = {
            payment_status: isFullyPaid ? "paid" : "partially_paid",
            status: "processing",
            updated_at: new Date().toISOString(),
          };

          if (isFullyPaid) {
            updateData.paid_at = new Date().toISOString();
          }

          const { error: updateError } = await supabase
            .from("orders")
            .update(updateData)
            .eq("id", orders.id);

          if (updateError) {
            console.error("Failed to update order status:", updateError);
            throw new Error("Failed to update order status");
          }

          if (body.couponCode && couponDeduction > 0) {
            const { data: couponData } = await supabase
              .from("coupones")
              .select("id, current_usage")
              .eq("code", body.couponCode)
              .single();

            if (couponData) {
              await supabase
                .from("coupones")
                .update({ current_usage: (couponData.current_usage || 0) + 1 })
                .eq("id", couponData.id);
            }
          }

          return NextResponse.json({
            orderId: orders.id,
            orderNumber: orders.order_number,
            total: orders.total,
            type: type,
            redirectUrl: `/order/success/${orders.id}`
          });
        }
      } catch (paymentError: any) {
        console.error("Payment processing error:", paymentError);

        if (walletUsed > 0 && walletRecord) {
          await supabase
            .from("wallets")
            .update({
              balance_cash: walletRecord.balance_cash,
              updated_at: new Date().toISOString()
            })
            .eq("user_id", userData.user.id);
        }

        if (giftCardUsed > 0 && giftCardRecord) {
          await supabase
            .from("gift_cards")
            .update({
              amount: giftCardRecord.amount,
              is_used: giftCardRecord.is_used,
              updated_at: new Date().toISOString()
            })
            .eq("id", giftCardId);
        }

        await supabase
          .from("orders")
          .update({
            status: "payment_failed",
          })
          .eq("id", orders.id);

        return NextResponse.json(
          { error: `Payment processing failed: ${paymentError.message}` },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ error: "Invalid order type" }, { status: 400 });
  } catch (error) {
    console.error("Unexpected error:", error);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createSupabaseFromAuthHeader(authHeader);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const orderId = url.searchParams.get("orderId");

    if (!orderId) {
      return NextResponse.json({ error: "Order ID required" }, { status: 400 });
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select(`
        *,
        order_items:order_items(*),
        shipping_method:shipping_methods(*),
        address:user_addresses(*)
      `)
      .eq("id", orderId)
      .eq("user_id", userData.user.id)
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error("Error fetching order:", error);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}