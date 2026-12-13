"use client";

import { useState, useMemo, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CreditCard,
  Wallet,
  Truck,
  Loader2,
  Gift,
  Tag,
  CheckCircle2,
  XCircle
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/app/[locale]/supabase-client";
import { formatAed } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type PaymentDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  order: {
    id: string;
    order_number: string;
    status: string;
    payment_status: string;
    payment_method: string;
    subtotal: number;
    vate: number;
    shipping_price: number | null;
    tax: number;
    total: number;
    total_interest?: number;
    wallet_amount?: number;
    gift_card_amount?: number;
    coupon_code?: string | null;
    coupon_amount?: number | null;
    address_id: string;
    shipping_method_id: string;
    created_at: string;
    delivered_at?: string;
    paid_at?: string; // ✅ أضفها
    cancellable_until?: string;
    returnable_until?: string;
    type?: string;
  };
  onSuccess: () => void;
};

export function PaymentDialog({ isOpen, onClose, order, onSuccess }: PaymentDialogProps) {
  const locale = useLocale();
  const t = useTranslations("checkout");
  const [loading, setLoading] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<"card" | "wallet" | "cash_on_delivery">("card");

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; deduction: number } | null>(null);

  // Gift Card state
  const [giftCardCode, setGiftCardCode] = useState("");
  const [applyingGiftCard, setApplyingGiftCard] = useState(false);
  const [appliedGiftCard, setAppliedGiftCard] = useState<{ code: string; amount: number } | null>(null);

  // Wallet state
  const [wallet, setWallet] = useState<{ balance_cash: number } | null>(null);
  const [useWallet, setUseWallet] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const fetchWallet = async () => {
        const { data: authData } = await supabase.auth.getUser();
        if (authData.user) {
          const { data } = await supabase
            .from("wallets")
            .select("balance_cash")
            .eq("user_id", authData.user.id)
            .maybeSingle();
          setWallet(data);
        }
      };
      fetchWallet();
    }
  }, [isOpen]);

  const totals = useMemo(() => {
    let currentTotal = order.total;
    let deduction = 0;

    if (appliedCoupon) {
      deduction += appliedCoupon.deduction;
      currentTotal = Math.max(
        0,
        order.subtotal +
        order.tax +
        order.vate +
        (order.shipping_price ?? 0) -
        deduction
      );
    }

    let walletDeduction = 0;
    if (useWallet && wallet) {
      walletDeduction = Math.min(wallet.balance_cash, currentTotal);
    }

    let giftCardDeduction = 0;
    if (appliedGiftCard) {
      giftCardDeduction = Math.min(appliedGiftCard.amount, currentTotal - walletDeduction);
    }

    const remaining = Math.max(0, currentTotal - walletDeduction - giftCardDeduction);

    return {
      total: currentTotal,
      walletDeduction,
      giftCardDeduction,
      remaining,
      couponDeduction: appliedCoupon?.deduction || 0
    };
  }, [order, appliedCoupon, appliedGiftCard, useWallet, wallet]);

  const handleApplyCoupon = async () => {
    if (!couponCode || order.coupon_code) return;
    setApplyingCoupon(true);
    try {
      const { data, error } = await supabase
        .from("coupones")
        .select("*")
        .eq("code", couponCode)
        .eq("is_active", true)
        .maybeSingle();

      if (error || !data) {
        toast.error(t("couponNotFound"));
        return;
      }

      let deduction = 0;
      if (data.type === "percentage") {
        deduction = (order.subtotal * data.value) / 100;
      } else {
        deduction = data.value;
      }

      setAppliedCoupon({ code: couponCode, deduction });
      toast.success(t("couponApplied"));
    } catch (err) {
      toast.error("Failed to apply coupon");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleApplyGiftCard = async () => {
    if (!giftCardCode || order.gift_card_amount) return;
    setApplyingGiftCard(true);
    try {
      const { data, error } = await supabase
        .from("gift_cards")
        .select("*")
        .eq("code", giftCardCode)
        .eq("is_active", true)
        .eq("is_used", false)
        .maybeSingle();

      if (error || !data) {
        toast.error(t("invalidGiftCode"));
        return;
      }

      setAppliedGiftCard({ code: giftCardCode, amount: data.amount });
      toast.success(t("giftCardApplied", { amount: formatAed(data.amount, locale) }));
    } catch (err) {
      toast.error("Failed to apply gift card");
    } finally {
      setApplyingGiftCard(false);
    }
  };

  const handlePayment = async () => {
    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paymentMethod: selectedMethod,
          walletAmount: totals.walletDeduction,
          giftCardCode: appliedGiftCard?.code,
          couponCode: appliedCoupon?.code,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Payment failed");

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        toast.success("Payment completed successfully");
        onSuccess();
        onClose();
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-white max-w-md p-0 overflow-hidden rounded-2xl border-none shadow-2xl">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle className="text-2xl font-black text-primary tracking-tight">
            {t("paymentMethod")}
          </DialogTitle>
          <DialogDescription className="text-foreground/60">
            Order #{order.order_number}
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {/* Payment Methods */}
          <div className="grid grid-cols-1 gap-3">
            {[
              { id: "card", label: t("methods.card.label"), icon: CreditCard },
              { id: "wallet", label: t("methods.wallet.label"), icon: Wallet },
              { id: "cash_on_delivery", label: t("methods.cash_on_delivery.label"), icon: Truck },
            ].map((method) => (
              <button
                key={method.id}
                onClick={() => setSelectedMethod(method.id as any)}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 transition-all duration-200 text-left",
                  selectedMethod === method.id
                    ? "border-primary bg-primary/5 shadow-md"
                    : "border-primary/10 hover:border-primary/20 bg-background"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
                  selectedMethod === method.id ? "bg-primary text-white" : "bg-primary/10 text-primary"
                )}>
                  <method.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="font-bold">{method.label}</p>
                  {method.id === "wallet" && wallet && (
                    <p className="text-xs text-foreground/50">
                      Balance: {formatAed(wallet.balance_cash, locale)}
                    </p>
                  )}
                </div>
                {selectedMethod === method.id && (
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                )}
              </button>
            ))}
          </div>

          {/* Coupons & Gift Cards */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-foreground/40">
                Coupon or Gift Card
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    placeholder="Enter code"
                    value={couponCode || giftCardCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      setGiftCardCode(e.target.value);
                    }}
                    className="pl-9 bg-primary/5 border-primary/10 focus:border-primary transition-all rounded-xl"
                  />
                  <Tag className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary/40" />
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleApplyCoupon();
                    handleApplyGiftCard();
                  }}
                  disabled={applyingCoupon || applyingGiftCard || (!couponCode && !giftCardCode)}
                  className="rounded-xl font-bold"
                >
                  Apply
                </Button>
              </div>
            </div>

            {/* Applied Items */}
            {(appliedCoupon || appliedGiftCard || useWallet) && (
              <div className="space-y-2">
                {appliedCoupon && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-green-50 border border-green-100 text-green-700">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      <span className="text-xs font-bold">{appliedCoupon.code}</span>
                    </div>
                    <span className="text-xs font-black">-{formatAed(appliedCoupon.deduction, locale)}</span>
                  </div>
                )}
                {appliedGiftCard && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-700">
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4" />
                      <span className="text-xs font-bold">{appliedGiftCard.code}</span>
                    </div>
                    <span className="text-xs font-black">-{formatAed(appliedGiftCard.amount, locale)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="bg-primary/5 rounded-2xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-foreground/60">Subtotal</span>
              <span className="font-bold">{formatAed(order.subtotal, locale)}</span>
            </div>
            {order.tax > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-foreground/60">Tax</span>
                <span className="font-bold">{formatAed(order.tax, locale)}</span>
              </div>
            )}
            {order.vate > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-foreground/60">VAT</span>
                <span className="font-bold">{formatAed(order.vate, locale)}</span>
              </div>
            )}
            {(order.shipping_price ?? 0) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-foreground/60">Shipping</span>

                <span className="font-bold">
                  {formatAed(order.shipping_price ?? 0, locale)}
                </span>
              </div>
            )}
            {totals.couponDeduction > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Coupon</span>
                <span className="font-bold">-{formatAed(totals.couponDeduction, locale)}</span>
              </div>
            )}
            {totals.giftCardDeduction > 0 && (
              <div className="flex justify-between text-sm text-blue-600">
                <span>Gift Card</span>
                <span className="font-bold">-{formatAed(totals.giftCardDeduction, locale)}</span>
              </div>
            )}
            {totals.walletDeduction > 0 && (
              <div className="flex justify-between text-sm text-purple-600">
                <span>Wallet</span>
                <span className="font-bold">-{formatAed(totals.walletDeduction, locale)}</span>
              </div>
            )}
            <div className="pt-2 mt-2 border-t border-primary/10 flex justify-between items-center">
              <span className="font-black text-lg">Total</span>
              <span className="font-black text-2xl text-primary">{formatAed(totals.remaining, locale)}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="p-6 bg-primary/5 mt-0">
          <Button
            onClick={handlePayment}
            disabled={
              loading ||
              (
                selectedMethod === "wallet" &&
                totals.remaining > 0 &&
                (wallet?.balance_cash ?? 0) < totals.remaining
              )
            } className="w-full h-12 rounded-xl text-lg font-black shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-black/60" />
            ) : (
              `Pay ${formatAed(totals.remaining, locale)}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
