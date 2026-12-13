// app/api/installment/verify-payment/route.ts
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-03-25.dahlia",
});     

export async function POST(req: Request) {
    try {
        const { sessionId, verificationId } = await req.json();

        if (!sessionId || !verificationId) {
            return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
        }

        // 1. Retrieve Stripe session
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (session.payment_status !== "paid") {
            return NextResponse.json({ success: false, error: "Payment not completed" }, { status: 400 });
        }

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!  
        );

        // 3. Check if verification exists
        const { data: verification, error: verificationError } = await supabase
            .from("merchant_verifications")
            .select("*")
            .eq("id", verificationId)
            .single();

        if (verificationError || !verification) {
            console.error("Verification not found:", verificationError);
            return NextResponse.json({ success: false, error: "Verification not found" }, { status: 404 });
        }

        // 4. Get product data from metadata
        const productId = session.metadata?.product_id;
        const depositAmount = parseFloat(session.metadata?.deposit_amount || "0");
        const totalAmount = parseFloat(session.metadata?.product_price || "0");
        const depositPercentage = parseInt(session.metadata?.deposit_percentage || "0");
        const installmentMonths = parseInt(session.metadata?.installment_months || "0");
        const installmentPlan = session.metadata?.installment_plan;
        const remainingAmount = totalAmount - depositAmount;

        // 5. ✅ UPDATE merchant_verifications ONLY - NO ORDER CREATION
        const { data: updatedVerification, error: updateError } = await supabase
            .from("merchant_verifications")
            .update({
                status: "approved",                           
                deposit_paid: true,                         
                submitted_at: new Date().toISOString(),       
                updated_at: new Date().toISOString(),

            })
            .eq("id", verificationId)
            .select()
            .single();

        if (updateError) {
            console.error("Failed to update merchant_verifications:", updateError);
            return NextResponse.json({ success: false, error: "Failed to update verification" }, { status: 500 });
        }

        // 6. Log the decision
        await supabase
            .from("verification_decisions")
            .insert({
                verification_id: verificationId,
                decision_type: "payment_completed",
                decision: "approved",
                notes: `Deposit payment of ${depositAmount} AED received successfully. Verification approved.`,
                made_at: new Date().toISOString(),
            });

        console.log(`✅ Verification ${verificationId} updated: deposit_paid = true, status = approved`);

        return NextResponse.json({ 
            success: true, 
            verificationId: verificationId,
            status: updatedVerification.status,
            deposit_paid: updatedVerification.deposit_paid,
            message: "Payment verified and verification approved successfully"
        });

    } catch (error) {
        console.error("Verification error:", error);
        return NextResponse.json({ success: false, error: "Failed to verify payment" }, { status: 500 });
    }
}