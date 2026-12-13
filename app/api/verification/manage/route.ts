// app/api/verification/manage/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});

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
    const { action, verificationId, notes, adminId } = body;

    if (!verificationId || !action) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get verification details
    const { data: verification, error: fetchError } = await supabaseAdmin
      .from("merchant_verifications")
      .select(`
        *,
        product:products(*),
        installment_plan:installment_plans(*)
      `)
      .eq("id", verificationId)
      .single();

    if (fetchError || !verification) {
      return NextResponse.json(
        { error: "Verification not found" },
        { status: 404 }
      );
    }

    let updateData: any = {
      updated_at: new Date().toISOString(),
    };

    switch (action) {
      case "approve_stuff":
        // Staff approval
        updateData = {
          ...updateData,
          status: "pending_admin",
          stuff_approved: true,
          stuff_approved_at: new Date().toISOString(),
          stuff_approved_by: adminId,
          stuff_notes: notes || null,
        };
        break;

      case "approve_admin":
        // Admin final approval - CREATE ORDER HERE
        updateData = {
          ...updateData,
          status: "active_subscription",
          admin_approved: true,
          admin_approved_at: new Date().toISOString(),
          admin_approved_by: adminId,
          admin_notes: notes || null,
        };

        // Create order after admin approval
        const orderCreated = await createOrderFromVerification(
          supabaseAdmin,
          verification
        );

        if (!orderCreated.success) {
          return NextResponse.json(
            { error: "Failed to create order: " + orderCreated.error },
            { status: 500 }
          );
        }

        // Deduct stock from product
        await deductProductStock(
          supabaseAdmin,
          verification.product_id,
          1
        );

        break;

      case "reject":
        // Rejection
        updateData = {
          ...updateData,
          status: "rejected",
          rejection_reason: notes || "Rejected by admin",
          cancelled_at: new Date().toISOString(),
        };
        break;

      case "cancel":
        // Cancellation
        updateData = {
          ...updateData,
          status: "cancelled",
          cancellation_reason: notes || "Cancelled by user",
          cancelled_at: new Date().toISOString(),
        };

        // Restore stock if order was created
        if (verification.product_id) {
          await restoreProductStock(
            supabaseAdmin,
            verification.product_id,
            1
          );
        }
        break;

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

    // Update verification status
    const { error: updateError } = await supabaseAdmin
      .from("merchant_verifications")
      .update(updateData)
      .eq("id", verificationId);

    if (updateError) {
      console.error("Update error:", updateError);
      return NextResponse.json(
        { error: "Failed to update verification" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      action,
      verificationId,
      message: `Verification ${action.replace('_', ' ')} successfully`,
    });

  } catch (error) {
    console.error("Manage verification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function createOrderFromVerification(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  verification: any
) {
  try {
    // Get last order number
    const { data: lastOrder } = await supabaseAdmin
      .from("orders")
      .select("order_number")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    const fallback = 10001;
    let newOrderNumber = fallback;
    if (lastOrder?.order_number) {
      const numericPart = Number(lastOrder.order_number.replace(/[^\d]/g, ""));
      if (Number.isFinite(numericPart) && numericPart > 0) {
        newOrderNumber = numericPart + 1;
      }
    }
    const orderNumber = `ORDER-${newOrderNumber}`;

    // Get product and calculate totals
    const product = verification.product;
    const plan = verification.installment_plan;

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    // Calculate prices
    const basePrice = product.price || 0;
    const discountPercent = product.discount || 0;
    const discountAmount = basePrice * (discountPercent / 100);
    const priceAfterDiscount = basePrice - discountAmount;

    const taxPercent = product.taxes || 0;
    const taxAmount = priceAfterDiscount * (taxPercent / 100);

    const priceForVat = priceAfterDiscount + taxAmount;
    const vatePercent = product.vate || 0;
    const vateAmount = priceForVat * (vatePercent / 100);

    const total = priceForVat + vateAmount;

    // Calculate deposit and monthly
    const depositPercent = plan?.deposit || 0;
    const depositAmount = (total * depositPercent) / 100;
    const remaining = total - depositAmount;
    const interestRate = plan?.interest_rate || 0;
    const interestAmount = (remaining * interestRate) / 100;
    const totalWithInterest = remaining + interestAmount;
    const monthlyAmount = totalWithInterest / (plan?.months || 1);

    // Get delivery data
    const deliveryData = verification.delivery_data || {};
    const addressId = deliveryData.address_id;

    // Create order
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        user_id: verification.user_id,
        address_id: addressId,
        shipping_method_id: deliveryData.shipping_method_id,
        order_number: orderNumber,
        status: "confirmed",
        subtotal: priceAfterDiscount,
        shipping_price: deliveryData.shipping_price || 0,
        total: total,
        payment_method: "installment",
        tax: taxAmount,
        vate: vateAmount,
        payment_status: "deposit_paid",
        type: "installment",
        installment_id: verification.installment_plan_id,
        deposit_amount: depositAmount,
        monthly_amount: monthlyAmount,
        total_payments: plan?.months || 0,
        payments_made: 0,
      })
      .select()
      .single();

    if (orderError) {
      console.error("Order creation error:", orderError);
      return { success: false, error: orderError.message };
    }

    // Update verification with order ID
    await supabaseAdmin
      .from("merchant_verifications")
      .update({ 
        deposit_paid: true,
        deposit_paid_at: new Date().toISOString(),
        deposit_amount: depositAmount,
        monthly_amount: monthlyAmount,
        total_payments: plan?.months || 0,
      })
      .eq("id", verification.id);

    return { success: true, orderId: order.id, orderNumber };
  } catch (error) {
    console.error("Create order error:", error);
    return { success: false, error: String(error) };
  }
}

async function deductProductStock(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  productId: string,
  quantity: number
) {
  try {
    // Get current stock
    const { data: product } = await supabaseAdmin
      .from("products")
      .select("stock")
      .eq("id", productId)
      .single();

    if (!product) {
      console.error("Product not found for stock deduction:", productId);
      return;
    }

    const newStock = (product.stock || 0) - quantity;
    
    // Update stock
    await supabaseAdmin
      .from("products")
      .update({
        stock: Math.max(0, newStock),
        updated_at: new Date().toISOString(),
      })
      .eq("id", productId);

    console.log(`✅ Deducted ${quantity} from product ${productId}. New stock: ${newStock}`);
  } catch (error) {
    console.error("Deduct stock error:", error);
  }
}

async function restoreProductStock(
  supabaseAdmin: ReturnType<typeof createSupabaseAdmin>,
  productId: string,
  quantity: number
) {
  try {
    // Get current stock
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
    
    // Update stock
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