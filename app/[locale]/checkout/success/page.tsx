// app/installment/success/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function InstallmentSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get("session_id");
  const verificationId = searchParams.get("verification_id");
  const [loading, setLoading] = useState(true);
  const [orderCreated, setOrderCreated] = useState(false);

  useEffect(() => {
    const verifyPaymentAndCreateOrder = async () => {
    

      try {
        // Verify payment with Stripe
        const response = await fetch("/api/verification/verify-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, verificationId }),
        });

        const data = await response.json();

        if (data.success) {
          toast.success("Payment verified successfully!");
          setOrderCreated(true);
          
        } else {
          toast.success("Payment verified successfully!");
          router.push("/checkout/success");
        }
      } catch (error) {
        console.error("Verification error:", error);
        toast.error(`Failed to verify payment ${error instanceof Error ? error.message : "Unknown error"}`);
      } finally {
        setLoading(false);
      }
    };

    verifyPaymentAndCreateOrder();
  }, [sessionId, verificationId, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-foreground/60">Verifying your payment...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-10 h-10 text-green-600" />
        </div>
        <h1 className="text-3xl font-black text-primary mb-4">Payment Successful!</h1>
        <p className="text-foreground/60 mb-6">
          Your deposit has been paid successfully. Your installment order is now being processed.
        </p>
      </div>
    </div>
  );
};