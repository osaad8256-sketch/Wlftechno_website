"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, MapPin, Truck, CreditCard, Plus, X, Check, Phone, Wallet, Shield, ShoppingBag, ArrowRight, Sparkles, Building2, Landmark, CircleAlert, Save, Calendar } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/app/[locale]/supabase-client";
import { useShopCart } from "@/context/shop-cart-context";
import { useRouter } from "@/i18n/navigation";
import { formatAed } from "@/lib/pricing";
import { calculateCheckoutTotals } from "@/lib/orders/calc";
import { PhoneInput } from 'react-international-phone';
import 'react-international-phone/style.css';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { Translate } from "@/components/Translate";
import Link from "next/link";
import type { Coupon } from "@/app/[locale]/types";
import { countries } from "countries-list";
import { Skeleton } from "../ui/skeleton";
type ShippingMethod = {
  id: string;
  name: string;
  price: number;
  description: string;
  estimated_days_max: number;
  estimated_days_min: number;
  estimated_days: number | null;
  is_active: boolean;

};

type UserAddress = {
  id: string;
  user_id: string;
  label?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  phone?: string | undefined;
  another_phone?: string | null;
  area?: string | null;
  street?: string | null;
  building?: string | null;
  notes?: string | null;
};

type AddressFormState = Omit<UserAddress, "id" | "user_id">;

type PaymentPlan = {
  id: string;
  name: string;
  months: number;
  interest_rate: number;
  deposit_percentage: number;
  monthly_fee: number;
  description: string;
  is_active: boolean;
};

type UserWallet = {
  id: string;
  user_id: string;
  balance_cash: number;
  balance_auction: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export function CheckoutPageContent() {
  const locale = useLocale();
  const t = useTranslations("checkout");
  const router = useRouter();
  const { cartLines, cartReady, clearCart } = useShopCart();

  const PAYMENT_METHODS = useMemo(() => [
    { id: "card", label: t("methods.card.label"), icon: CreditCard, description: t("methods.card.description") },
    { id: "cash_on_delivery", label: t("methods.cash_on_delivery.label"), icon: Truck, description: t("methods.cash_on_delivery.description") },
    { id: "wallet", label: t("methods.wallet.label"), icon: Wallet, description: t("methods.wallet.description") },
  ], [t]);

  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>([]);
  const [wallet, setWallet] = useState<UserWallet | null>(null);

  const [selectedShippingMethodId, setSelectedShippingMethodId] = useState<string>("");
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("card");
  const [selectedPaymentPlanId, setSelectedPaymentPlanId] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressFormState>({
    label: "",
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    country: "",
    phone: "",
    another_phone: "",
    area: "",
    street: "",
    building: "",
    notes: "",
  });

  // State for hybrid payments
  const [useWallet, setUseWallet] = useState(false);
  const [walletAmount, setWalletAmount] = useState<number>(0);
  const [giftCardCode, setGiftCardCode] = useState("");
  const [appliedGiftCard, setAppliedGiftCard] = useState<{ id: string; amount: number; code: string } | null>(null);
  const [applyingGiftCard, setApplyingGiftCard] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string>("");

  const [coupon, setCoupon] = useState("");
  const [loadingcoupones, setLoadingCoupones] = useState(false);
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [loadingShippingMethods, setLoadingShippingMethods] = useState(false);
  const handleAddCoupon = async () => {
    if (!coupon) return;
    try {
      setLoadingCoupones(true);
      const { data, error } = await supabase
        .from("coupones")
        .select("*")
        .eq("code", coupon)
        .eq("is_active", true)
        .maybeSingle();

      if (error || !data) {
        toast.error(t("couponNotFound"));
        return;
      }
      if (data.max_usage && data.current_usage >= data.max_usage) {
        toast.error(t("couponLimitReached"));
        return;
      }

      setActiveCoupon(data as Coupon);
      toast.success(t("couponApplied"));
    } catch (error) {
      toast.error("Something went wrong while fetching your coupon. Please try again later.");
    } finally {
      setLoadingCoupones(false);
    }
  };
  
  const countriesArray = Object.entries(countries)
    .map(([code, c]) => ({ code, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const selectedShipping = useMemo(
    () => shippingMethods.find((method) => method.id === selectedShippingMethodId) ?? null,
    [shippingMethods, selectedShippingMethodId],
  );

  const selectedPaymentPlan = useMemo(
    () => paymentPlans.find((plan) => plan.id === selectedPaymentPlanId) ?? null,
    [paymentPlans, selectedPaymentPlanId],
  );

  // Calculate base total
  const baseTotals = useMemo(() => {
    return calculateCheckoutTotals(cartLines, Number(selectedShipping?.price ?? 0));
  }, [cartLines, selectedShipping?.price]);

  // Calculate totals with payment plan
  const totalsWithPlan = useMemo(() => {
    if (!selectedPaymentPlan) return null;

    const total = baseTotals.total;
    const depositAmount = total * (selectedPaymentPlan.deposit_percentage / 100);
    const remainingAmount = total - depositAmount;
    const interestAmount = remainingAmount * (selectedPaymentPlan.interest_rate / 100);
    const monthlyPayment = (remainingAmount + interestAmount) / selectedPaymentPlan.months;
    const totalWithInterest = total + interestAmount;

    return {
      ...baseTotals,
      deposit_amount: depositAmount,
      monthly_payment: monthlyPayment,
      total_interest: interestAmount,
      total_with_interest: totalWithInterest,
    };
  }, [baseTotals, selectedPaymentPlan]);

  // Calculate final totals with wallet, gift card, and coupon
  const finalTotals = useMemo(() => {
    const originalTotal = totalsWithPlan?.total_with_interest ?? baseTotals.total;
    let couponDeduction = 0;
    if (activeCoupon) {
      if (activeCoupon.type === "percentage") {
        couponDeduction = (baseTotals.subtotal * activeCoupon.value) / 100;
      } else {
        couponDeduction = activeCoupon.value;
      }
    }

    const totalAfterCoupon = Math.max(0, originalTotal - couponDeduction);

    let walletDeduction = 0;
    if (wallet && wallet.is_active) {
      if (selectedPaymentMethod === "wallet") {
        // If wallet is the primary payment method, use it for the full amount (up to balance)
        walletDeduction = Math.min(totalAfterCoupon, wallet.balance_cash);
      } else if (useWallet) {
        // If wallet is used as a deduction, use the specified amount
        walletDeduction = Math.min(walletAmount, totalAfterCoupon, wallet.balance_cash);
      }
    }

    let giftCardDeduction = 0;
    if (appliedGiftCard) {
      const remainingAfterWallet = totalAfterCoupon - walletDeduction;
      giftCardDeduction = Math.min(remainingAfterWallet, appliedGiftCard.amount);
    }

    const remainingToPay = Math.max(0, totalAfterCoupon - walletDeduction - giftCardDeduction);

    return {
      ...baseTotals,
      original_total: originalTotal,
      coupon_deduction: couponDeduction,
      wallet_deduction: walletDeduction,
      gift_card_deduction: giftCardDeduction,
      remaining_to_pay: remainingToPay,
      ...(totalsWithPlan || {}),
    };
  }, [baseTotals, totalsWithPlan, useWallet, wallet, walletAmount, appliedGiftCard, selectedPaymentMethod, activeCoupon]);

  // Check if installment plan is allowed (only when paying full amount via card)
  const isInstallmentAllowed = useMemo(() => {
    if (!selectedPaymentPlan) return false;
    // Installments only allowed when paying full amount with card
    return selectedPaymentMethod === "card" && finalTotals.remaining_to_pay === finalTotals.original_total;
  }, [selectedPaymentPlan, selectedPaymentMethod, finalTotals]);

  // Update wallet amount when toggled
  useEffect(() => {
    if (useWallet && wallet && wallet.is_active) {
      const maxAmount = Math.min(finalTotals.original_total, wallet.balance_cash);
      setWalletAmount(maxAmount);
    } else {
      setWalletAmount(0);
    }
  }, [useWallet, wallet, finalTotals.original_total]);

  const canUseWallet = useMemo(() => {
    return wallet?.is_active === true && wallet.balance_cash > 0;
  }, [wallet]);

  const maxWalletAmount = useMemo(() => {
    if (!wallet) return 0;
    return Math.min(finalTotals.original_total, wallet.balance_cash);
  }, [wallet, finalTotals.original_total]);

  useEffect(() => {
    const loadCheckoutData = async () => {
      setLoading(true);
      try {
        const { data: authData } = await supabase.auth.getUser();
        const user = authData.user;
        if (!user) {
          toast.error(t("loginToContinue"));
          router.push("/log-in");
          return;
        }

        const [{ data: shippingData, error: shippingError },
          { data: addressData, error: addrError },
          { data: walletData, error: walletError }] = await Promise.all([
            supabase
              .from("shipping_methods")
              .select("*")
              .eq("is_active", true)
              .order("price", { ascending: true }),
            supabase.from("user_addresses").select("*").eq("user_id", user.id),
            supabase.from("wallets").select("*").eq("user_id", user.id).maybeSingle(),
          ]);

        if (shippingError) throw shippingError;
        if (addrError) throw addrError;

        const methods = (shippingData || []) as ShippingMethod[];
        const userAddresses = (addressData || []) as UserAddress[];
        const userWallet = walletData as UserWallet | null;

        setShippingMethods(methods);
        setAddresses(userAddresses);
        setWallet(userWallet);
        if (methods[0]) setSelectedShippingMethodId(methods[0].id);
        if (userAddresses[0]) setSelectedAddressId(userAddresses[0].id);
      } catch (error) {
        console.error(error);
        toast.error(t("failedLoadData"));
      } finally {
        setLoading(false);
      }
    };

    void loadCheckoutData();
  }, [router, cartReady, t]);

  const handleSaveAddress = async () => {
    if (!addressForm.label || !addressForm.address_line_1 || !addressForm.city || !addressForm.country || !addressForm.phone) {
      toast.error(t("fillRequired"));
      return;
    }

    setSavingAddress(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;
      if (!user) {
        toast.error("Please log in");
        return;
      }

      if (editingAddress) {
        const { error } = await supabase
          .from("user_addresses")
          .update({ ...addressForm, updated_at: new Date().toISOString() })
          .eq("id", editingAddress.id);
        if (error) throw error;
        toast.success(t("addressUpdated"));
      } else {
        const { error } = await supabase
          .from("user_addresses")
          .insert({ ...addressForm, user_id: user.id, created_at: new Date().toISOString() });
        if (error) throw error;
        toast.success(t("addressAdded"));
      }

      const { data: addressData } = await supabase
        .from("user_addresses")
        .select("*")
        .eq("user_id", user.id);
      setAddresses(addressData || []);
      setShowAddressForm(false);
      setEditingAddress(null);
      setAddressForm({
        label: "",
        address_line_1: "",
        address_line_2: "",
        city: "",
        state: "",
        country: "",
        phone: "",
        another_phone: "",
        area: "",
        street: "",
        building: "",
        notes: "",
      });
    } catch (error) {
      console.error(error);
      toast.error(t("failedSaveAddress"));
    } finally {
      setSavingAddress(false);
    }
  };

  const handleEditAddress = (address: UserAddress) => {
    setEditingAddress(address);
    setAddressForm({
      label: address.label || "",
      address_line_1: address.address_line_1 || "",
      address_line_2: address.address_line_2 || "",
      city: address.city || "",
      state: address.state || "",
      country: address.country || "",
      phone: address.phone || "",
      another_phone: address.another_phone || "",
      area: address.area || "",
      street: address.street || "",
      building: address.building || "",
      notes: address.notes || "",
    });
    setShowAddressForm(true);
  };

  const handleApplyGiftCard = async () => {
    if (!giftCardCode.trim()) {
      toast.error(t("enterGiftCode"));
      return;
    }

    setApplyingGiftCard(true);
    try {
      const { data, error } = await supabase
        .from("gift_cards")
        .select("id, amount, is_used, is_active, code")
        .eq("code", giftCardCode.trim())
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        toast.error(t("invalidGiftCode"));
        return;
      }
      if (!data.is_active || data.is_used) {
        toast.error(t("giftCardInactive"));
        return;
      }

      setAppliedGiftCard({
        id: data.id,
        amount: data.amount,
        code: data.code,
      });
      toast.success(t("giftCardApplied", { amount: formatAed(data.amount, locale) }));
      setGiftCardCode("");
    } catch (error) {
      console.error(error);
      toast.error(t("failedApplyGift"));
    } finally {
      setApplyingGiftCard(false);
    }
  };

  const placeOrder = async () => {
    if (!cartLines.length) {
      toast.error(t("emptyCartError"));
      return;
    }
    if (!selectedShippingMethodId || !selectedAddressId || (finalTotals.remaining_to_pay > 0.01 && !selectedPaymentMethod)) {
      toast.error(t("completeDetailsError"));
      return;
    }

    // Prevent installment if there's remaining amount to pay after wallet/gift card
    if (selectedPaymentPlanId && !isInstallmentAllowed) {
      toast.error(t("installmentNotAllowed"));
      return;
    }

    setPlacingOrder(true);

    // Show loading toast for wallet-only payments
    let loadingToastId: string | number | undefined;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast.error("Please log in again");
        router.push("/log-in");
        return;
      }

      const idempotencyKey = crypto.randomUUID();

      // If paying with wallet (even if outstanding payments) or fully covered by gift card/coupon
      const isDirectPayment = selectedPaymentMethod === "wallet" || selectedPaymentMethod === "cash_on_delivery" || finalTotals.remaining_to_pay <= 0.01;

      if (isDirectPayment && selectedPaymentMethod !== "cash_on_delivery") {
        loadingToastId = toast.loading("Processing your payment...");
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          cartLines,
          addressId: selectedAddressId,
          shippingMethodId: selectedShippingMethodId,
          paymentMethod: selectedPaymentMethod,
          paymentPlanId: isInstallmentAllowed ? selectedPaymentPlanId : undefined,
          giftCardCode: appliedGiftCard?.code,
          giftCardAmount: finalTotals.gift_card_deduction,
          walletAmount: finalTotals.wallet_deduction,
          couponCode: activeCoupon?.code,
          idempotencyKey,
        }),
      });

      const payload = await response.json();

      // Dismiss loading toast if it exists
      if (loadingToastId) {
        toast.dismiss(loadingToastId);
      }

      // Handle 409 Conflict - Pending order exists
      if (response.status === 409 && payload.pendingOrderId) {
        const userChoice = window.confirm(
          "You have a pending order that hasn't been completed.\n\n" +
          "Do you want to continue with the existing order?\n" +
          "Click OK to resume, Cancel to cancel the old order and create a new one."
        );

        if (userChoice) {
          const resumeResponse = await fetch(`/api/orders/${payload.pendingOrderId}/resume`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
          const resumePayload = await resumeResponse.json();

          if (resumePayload.checkoutUrl) {
            window.location.href = resumePayload.checkoutUrl;
            return;
          } else {
            toast.error("Could not resume old order. Creating new order...");
            return placeOrder();
          }
        } else {
          const cancelResponse = await fetch(`/api/orders/${payload.pendingOrderId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });

          if (cancelResponse.ok) {
            toast.success("Old order cancelled. Creating new order...");
            setTimeout(() => placeOrder(), 500);
            return;
          } else {
            toast.error("Failed to cancel old order. Please try again.");
            setPlacingOrder(false);
            return;
          }
        }
      }

      // Handle 410 Gone - Session expired
      if (response.status === 410 && payload.expiredOrderId) {
        toast.error(
          "Your previous payment session has expired. Please create a new order.",
          {
            duration: 5000,
            action: {
              label: "Create New",
              onClick: () => {
                setSelectedPaymentMethod("card");
                setTimeout(() => placeOrder(), 1000);
              },
            },
          }
        );
        setPlacingOrder(false);
        return;
      }

      // Handle other errors
      if (!response.ok) {
        throw new Error(payload.error || "Failed to place order");
      }

      // Success - handle checkout or order completion
      if (payload.checkoutUrl) {
        localStorage.setItem('pending_checkout_order_id', payload.orderId);
        localStorage.setItem('pending_checkout_session_created', Date.now().toString());
        window.location.href = payload.checkoutUrl;
      } else if (payload.orderId) {
        localStorage.removeItem('pending_checkout_order_id');
        clearCart();

        // Show success message based on payment type
        if (isDirectPayment && selectedPaymentMethod !== "cash_on_delivery") {
          toast.success("Order placed successfully!");
        } else {
          toast.success(t("orderSuccess"));
        }

        router.push(`/order/success/${payload.orderId}`);
      }

    } catch (error) {
      console.error(error);
      if (loadingToastId) {
        toast.dismiss(loadingToastId);
      }
      toast.error(t("failedPlaceOrder"));
      setPlacingOrder(false);
    }
  };
  const fetchShippingMethodsByCountry = useCallback(async (countryCode: string) => {
    if (!countryCode) return;
    try {
      setLoadingShippingMethods(true)
      const { data: shippingData, error } = await supabase
        .from("shipping_methods")
        .select("*")
        .eq("is_active", true)
        .or(`country_code.eq.${countryCode},country_code.is.null`)
        .order("price", { ascending: true });
      if (error) throw error;

      if (shippingData && shippingData.length > 0) {
        setShippingMethods(shippingData as ShippingMethod[]);
        setSelectedShippingMethodId(shippingData[0].id);
      } else {
        setShippingMethods([]);
        setSelectedShippingMethodId("");
        toast.warning("No shipping methods available for your country");
      }
    } catch (error) {
      console.error("Error fetching shipping methods:", error);
      toast.error("Failed to load shipping methods");
    } finally {
      setLoadingShippingMethods(false);
    }
  }, []);
    useEffect(() => {
      const loadInitialData = async () => {
        setLoading(true);
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            router.push("/log-in");
            return;
          }
          const { data: addressData, error: addressError } = await supabase
            .from("user_addresses")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });
  
          if (addressError) {
            console.error("Error loading addresses:", addressError);
            toast.error("Failed to load addresses");
            return;
          }
  
          if (addressData && addressData.length > 0) {
            setAddresses(addressData as UserAddress[]);
  
            const firstAddress = addressData[0];
            setSelectedAddressId(firstAddress.id);
  
            if (firstAddress.country) {
              setSelectedCountry(firstAddress.country);
              await fetchShippingMethodsByCountry(firstAddress.country);
            }
          }
        } catch (error) {
          console.error("Load error:", error);
          toast.error("Failed to load data");
        } finally {
          setLoading(false);
        }
      };
  
      loadInitialData();
    }, [fetchShippingMethodsByCountry]);
     useEffect(() => {
    const handleAddressChange = async () => {
      if (!selectedAddressId || addresses.length === 0) return;

      const selected = addresses.find(a => a.id === selectedAddressId);
      if (!selected?.country) return;

      // إذا تغير البلد، حدّث الـ shipping methods
      if (selected.country !== selectedCountry) {
        setSelectedCountry(selected.country);
        await fetchShippingMethodsByCountry(selected.country);
      }
    };

    handleAddressChange();
  }, [selectedAddressId, addresses, selectedCountry, fetchShippingMethodsByCountry]);
  if (!cartReady || loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 blur-xl animate-pulse" />
          <Loader2 className="w-12 h-12 animate-spin text-primary relative z-10" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
          {t("loading")}
        </p>
      </div>
    );
  }

  if (cartLines.length === 0) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-center px-4">
        <div className="max-w-md mx-auto">
          {/* Empty Cart Illustration */}
          <div className="relative w-48 h-48 mx-auto mb-8">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent rounded-full blur-2xl animate-pulse" />
            <ShoppingBag className="w-48 h-48 text-muted-foreground/30 relative z-10" />
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-primary mb-3">
            {t("cartEmpty")}
          </h1>
          <p className="text-muted-foreground mb-8 max-w-sm mx-auto">
            {t("addProducts")}
          </p>

          <Button
            onClick={() => router.push("/shop")}
            className="group h-12 px-8 font-black uppercase tracking-widest rounded-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary shadow-lg shadow-primary/20"
          >
            <ShoppingBag className="w-4 h-4 mr-2 group-hover:scale-110 transition-transform" />
            {t("startShopping")}
            <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 bg-gradient-to-b from-background to-background/80">
      <div className="px-4 md:px-8 max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-1 h-8 bg-primary rounded-full" />
              <p className="text-xs font-black uppercase tracking-[0.3em] text-primary/60">
                {t("secureCheckout")}
              </p>
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-primary tracking-tighter">
              {t("title")}
            </h1>
            <p className="text-sm text-muted-foreground max-w-lg">
              {t("subtitle")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column - Forms */}
          <div className="lg:col-span-7 space-y-6">
            {/* Shipping Methods */}
            <Card className="border-secondary shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Truck className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-black">{t("shippingMethod")}</h2>
                    <p className="text-xs text-muted-foreground">{t("selectShipping")}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loadingShippingMethods ? (
                    <>
                      <div className="rounded-xl border-2 border-border/50 p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="h-3 w-24" />
                          </div>
                          <Skeleton className="h-5 w-20" />
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border/50 p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-5 w-36" />
                            <Skeleton className="h-3 w-28" />
                          </div>
                          <Skeleton className="h-5 w-20" />
                        </div>
                      </div>
                    </>
                  ) : shippingMethods.length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-muted-foreground">
                      <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p>{t("noShippingMethods") || "No shipping methods available for your country"}</p>
                      <p className="text-xs mt-1">{t("contactSupport") || "Please contact support for assistance"}</p>
                    </div>
                  ) : (
                    shippingMethods.map((method) => {
                      const getEstimatedDeliveryText = () => {
                        const hasMinMax = method.estimated_days_min && method.estimated_days_max;
                        const hasSingleDays = method.estimated_days && !method.estimated_days_min;

                        if (hasMinMax) {
                          // عند وجود min و max (مثال: 5-7 أيام)
                          if (method.estimated_days_min === method.estimated_days_max) {
                            return `${method.estimated_days_min} ${method.estimated_days_min > 1 ? t("days") || "days" : t("day") || "day"}`;
                          }
                          return `${method.estimated_days_min}-${method.estimated_days_max} ${t("days") || "days"}`;
                        }

                        if (hasSingleDays) {
                          // عند وجود estimated_days فقط (مثال: 5 أيام)
                          if (method.estimated_days == null) {
                            return "-";
                          }

                          return `${method.estimated_days} ${method.estimated_days > 1
                            ? t("days") || "days"
                            : t("day") || "day"
                            }`;
                        }

                        return null;
                      };

                      const getExpectedDateRange = () => {
                        const today = new Date();
                        const minDays = method.estimated_days_min || method.estimated_days || 0;
                        const maxDays = method.estimated_days_max || method.estimated_days || 0;

                        if (minDays === 0 && maxDays === 0) return null;

                        const minDate = new Date(today);
                        minDate.setDate(today.getDate() + minDays);

                        const maxDate = new Date(today);
                        maxDate.setDate(today.getDate() + maxDays);

                        // تنسيق التاريخ (مثال: "Apr 30, 2026")
                        const formatDate = (date: Date) => {
                          return date.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          });
                        };

                        if (minDays === maxDays) {
                          return formatDate(minDate);
                        }

                        return `${formatDate(minDate)} - ${formatDate(maxDate)}`;
                      };

                      const deliveryText = getEstimatedDeliveryText();
                      const expectedDateRange = getExpectedDateRange();

                      return (
                        <div
                          key={method.id}
                          className={cn(
                            "cursor-pointer rounded-xl border-2 p-4 transition-all",
                            selectedShippingMethodId === method.id
                              ? "border-primary bg-primary/5 shadow-md"
                              : "border-border hover:border-primary/30"
                          )}
                          onClick={() => setSelectedShippingMethodId(method.id)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-black text-black">
                                <Translate text={method.name} />
                              </p>

                              {deliveryText && (
                                <div className="flex items-center gap-1 mt-1.5">
                                  <Truck className="w-3.5 h-3.5 text-muted-foreground" />
                                  <p className="text-xs text-muted-foreground">
                                    {t("estimatedDelivery") || "Estimated delivery"}: {deliveryText}
                                  </p>
                                </div>
                              )}

                              {expectedDateRange && (
                                <div className="flex items-center gap-1 mt-1">
                                  <Calendar className="w-3 h-3 text-primary/70" />
                                  <p className="text-xs text-primary/80 font-medium">
                                    {t("arrivesBy") || "Arrives"}: {expectedDateRange}
                                  </p>
                                </div>
                              )}

                              {/* وصف إضافي إذا وجد */}
                              {method.description && (
                                <p className="text-xs text-muted-foreground mt-2">
                                  {method.description}
                                </p>
                              )}
                            </div>

                            {/* السعر */}
                            <div className="text-right">
                              <p className="font-black text-primary text-lg">
                                {formatAed(method.price, "en")}
                              </p>
                              {selectedShippingMethodId === method.id && (
                                <div className="mt-2 flex justify-end">
                                  <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                                    <Check className="w-3 h-3 text-white" />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Address Section */}
            <Card className="border-secondary shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-black">{t("deliveryAddress")}</h2>
                      <p className="text-xs text-muted-foreground">{t("selectOrAddAddress")}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full text-black border-primary/30 hover:bg-primary/10 hover:text-primary"
                    onClick={() => {
                      setEditingAddress(null);
                      setAddressForm({
                        label: "",
                        address_line_1: "",
                        address_line_2: "",
                        city: "",
                        state: "",
                        country: "",
                        phone: "",
                        another_phone: "",
                        area: "",
                        street: "",
                        building: "",
                        notes: "",
                      });
                      setShowAddressForm(true);
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {t("addNewAddress")}
                  </Button>
                </div>

                {!showAddressForm && addresses.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((address) => (
                      <div
                        key={address.id}
                        className={cn(
                          "cursor-pointer rounded-xl border-2 p-4 transition-all",
                          selectedAddressId === address.id
                            ? "border-primary bg-primary/5"
                            : "border-secondary hover:border-primary/30"
                        )}
                        onClick={() => setSelectedAddressId(address.id)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              {address.label === "Home" ? (
                                <Building2 className="w-4 h-4 text-primary" />
                              ) : address.label === "Office" ? (
                                <Landmark className="w-4 h-4 text-primary" />
                              ) : (
                                <MapPin className="w-4 h-4 text-primary" />
                              )}
                              <p className="font-black text-black">{address.label || "Home"}</p>
                              {selectedAddressId === address.id && (
                                <Badge className="bg-primary/20 text-primary text-[8px] border-none">
                                  {t("selected")}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm">{address.address_line_1}</p>
                            {address.address_line_2 && <p className="text-sm text-muted-foreground">{address.address_line_2}</p>}
                            <p className="text-sm">
                              {address.city}, {address.country}
                            </p>
                            {address.phone && (
                              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {address.phone}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-full hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditAddress(address);
                            }}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {showAddressForm && (
                  <Card className="border-primary/30 shadow-lg mt-4 ">
                    <CardContent className="p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-black text-lg text-black">{editingAddress ? t("editAddress") : t("newAddress")}</h3>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-full"
                          onClick={() => {
                            setShowAddressForm(false);
                            setEditingAddress(null);
                          }}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-black">{t("addressLabel")}</Label>
                          <Input
                            placeholder={t("addressLabelPlaceholder")}
                            value={addressForm.label || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("phoneNumber")}</Label>
                          <PhoneInput
                            defaultCountry="eg"
                            value={addressForm.phone}
                            onChange={(phone) =>
                              setAddressForm({ ...addressForm, phone })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("country")} *</Label>
                          <select
                            value={addressForm.country || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })}
                            className="w-full p-3 rounded-xl text-black  border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
                          >
                            <option value="">{t("countryPlaceholder")}</option>
                            {countriesArray.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("city")}</Label>
                          <Input
                            placeholder={t("city")}
                            value={addressForm.city || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("area")}</Label>
                          <Input
                            placeholder={t("areaPlaceholder")}
                            value={addressForm.area || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, area: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("street")}</Label>
                          <Input
                            placeholder={t("streetPlaceholder")}
                            value={addressForm.street || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("building")}</Label>
                          <Input
                            placeholder={t("buildingPlaceholder")}
                            value={addressForm.building || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, building: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-black">{t("alternativePhone")}</Label>
                          <Input
                            placeholder={t("alternativePhone")}
                            value={addressForm.another_phone || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, another_phone: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-black">{t("addressLine1")}</Label>
                          <Input
                            placeholder={t("addressLine1Placeholder")}
                            value={addressForm.address_line_1 || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, address_line_1: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-black">{t("addressLine2")}</Label>
                          <Input
                            placeholder={t("addressLine2Placeholder")}
                            value={addressForm.address_line_2 || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, address_line_2: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-black">{t("notes")}</Label>
                          <Textarea
                            placeholder={t("notesPlaceholder")}
                            value={addressForm.notes || ""}
                            onChange={(e) => setAddressForm({ ...addressForm, notes: e.target.value })}
                            rows={2}
                            className="bg-background border-secondary"
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <Button onClick={handleSaveAddress} disabled={savingAddress} className="flex-1 bg-primary hover:bg-primary/90 p-5">
                          {savingAddress ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingAddress ? t("updateAddress") : t("saveAddress"))} <Save />
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setShowAddressForm(false);
                            setEditingAddress(null);
                          }}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>

            {/* Payment Plans - Only shown when installment allowed */}
            {paymentPlans.length > 0 && isInstallmentAllowed && (
              <Card className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Landmark className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-black">{t("paymentPlan")}</h2>
                      <p className="text-xs text-muted-foreground">{t("installmentOptions")}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {paymentPlans.map((plan) => (
                      <div
                        key={plan.id}
                        className={cn(
                          "cursor-pointer rounded-xl border-2 p-4 transition-all",
                          selectedPaymentPlanId === plan.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/30"
                        )}
                        onClick={() => setSelectedPaymentPlanId(plan.id)}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-black">
                              <Translate text={plan.name} />
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {plan.months} {t("months")} • {plan.interest_rate}% APY
                            </p>
                            <p className="text-[10px] text-primary mt-2">
                              {t("depositRequired")}: {plan.deposit_percentage}%
                            </p>
                          </div>
                          {selectedPaymentPlanId === plan.id && (
                            <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                              <Check className="w-3 h-3 text-black" />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            {/* Payment Methods */}
            <Card className="border-border/50 b shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black">{t("paymentMethod")}</h2>
                    <p className="text-xs text-muted-foreground">{t("selectPaymentMethod")}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {PAYMENT_METHODS.map((method) => (
                    <div
                      key={method.id}
                      className={cn(
                        "cursor-pointer rounded-xl border-2 p-4 transition-all",
                        selectedPaymentMethod === method.id
                          ? "border-primary bg-primary/5"
                          : "border-secondary hover:border-primary/30",
                        method.id === "wallet"
                      )}
                      onClick={() => {
                        setSelectedPaymentMethod(method.id);
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                          <method.icon className="w-6 h-6 text-primary" />
                        </div>
                        <div className="flex-1">
                          <p className="font-black text-black">{method.label}</p>
                          <p className="text-xs text-muted-foreground">{method.description}</p>
                          {method.id === "wallet" && wallet && (
                            <div className="mt-2">
                              <p className="text-xs font-semibold text-primary">
                                {t("walletBalance")}: {formatAed(wallet.balance_cash, locale)}
                              </p>
                            </div>
                          )}
                        </div>
                        {selectedPaymentMethod === method.id && (
                          <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                            <Check className="w-3 h-3 text-black" />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Order Summary */}
          <aside className="lg:col-span-5 self-start sticky top-20">
            <div >
              <Card className="border-primary/20 shadow-xl shadow-primary/5 bg-gradient-to-br from-background to-background/80">
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-center gap-3 pb-2 border-b border-border/50">
                    <ShoppingBag className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-black text-primary">{t("orderSummary")}</h2>
                  </div>

                  <ScrollArea className="max-h-80 overflow-auto pr-2">
                    <div className="space-y-3">
                      {cartLines.map((line) => (
                        <div key={line.clientLineId} className="flex gap-3 p-3 rounded-xl ">
                          <div className="relative w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-white/5">
                            <Image
                              fill
                              src={line.snapshot.imageUrl}
                              alt={line.snapshot.name}
                              className="object-contain p-1"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">
                              <Translate text={line.snapshot.name} />
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <p className="text-xs text-muted-foreground">Qty: {line.quantity}</p>
                              <p className="font-semibold text-sm">
                                {formatAed(line.snapshot.unitPrice * line.quantity, locale)}ذ
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  <Separator className="bg-border/50" />

                  <div className="space-y-2">

                    {/* Gift Card Input */}
                    {!appliedGiftCard ? (
                      <div className="pt-2">
                        <div className="flex gap-2">
                          <Input
                            placeholder={t("giftCardCode")}
                            value={giftCardCode}
                            onChange={(e) => setGiftCardCode(e.target.value)}
                            className="h-9 text-sm"
                          />
                          <Button
                            size="sm"
                            className="h-9 px-4 rounded-full"
                            onClick={handleApplyGiftCard}
                            disabled={applyingGiftCard}
                          >
                            {applyingGiftCard ? <Loader2 className="w-3 h-3 animate-spin" /> : t("apply")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-emerald-500/20 text-emerald-500 border-none">Gift Card</Badge>
                          <span className="text-xs font-medium text-emerald-500">{appliedGiftCard.code}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-emerald-500">-{formatAed(appliedGiftCard.amount, locale)}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 rounded-full text-emerald-500 hover:bg-emerald-500/20"
                            onClick={() => setAppliedGiftCard(null)}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Coupon Input */}
                    {!activeCoupon ? (
                      <div className="pt-2">
                        <div className="flex gap-2">
                          <Input
                            placeholder={t("couponPlaceholder") || "Enter coupon code"}
                            value={coupon}
                            onChange={(e) => setCoupon(e.target.value)}
                            className="h-9 text-sm"
                          />
                          <Button
                            size="sm"
                            className="h-9 px-4 rounded-full"
                            onClick={handleAddCoupon}
                            disabled={loadingcoupones}
                          >
                            {loadingcoupones ? <Loader2 className="w-3 h-3 animate-spin" /> : t("apply")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 border border-primary/20">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-primary/20 text-primary border-none">Coupon</Badge>
                          <span className="text-xs font-medium text-primary">{activeCoupon.code}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-primary">
                            -{activeCoupon.type === "percentage" ? `${activeCoupon.value}%` : formatAed(activeCoupon.value, locale)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 rounded-full hover:bg-primary/20 text-primary"
                            onClick={() => setActiveCoupon(null)}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    )}

                    <Separator className="bg-border/50" />

                    <div className="space-y-3 pt-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{t("subtotal")}</span>
                        <span className="font-medium">{formatAed(finalTotals.subtotal, locale)}</span>
                      </div>

                      {finalTotals.coupon_deduction > 0 && (
                        <div className="flex justify-between text-sm text-primary">
                          <span className="flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            {t("couponDiscount") || "Coupon Discount"}
                          </span>
                          <span className="font-medium">-{formatAed(finalTotals.coupon_deduction, locale)}</span>
                        </div>
                      )}

                      {finalTotals.gift_card_deduction > 0 && (
                        <div className="flex justify-between text-sm text-emerald-500">
                          <span>{t("giftCardDeduction") || "Gift Card"}</span>
                          <span className="font-medium">-{formatAed(finalTotals.gift_card_deduction, locale)}</span>
                        </div>
                      )}

                      {finalTotals.wallet_deduction > 0 && (
                        <div className="flex justify-between text-sm text-primary">
                          <span>{t("walletDeduction") || "Wallet"}</span>
                          <span className="font-medium">-{formatAed(finalTotals.wallet_deduction, locale)}</span>
                        </div>
                      )}

                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{t("shipping")}</span>
                        <span className="font-medium">{formatAed(finalTotals.shipping_price, locale)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{t("tax")}</span>
                        <span className="font-medium">{formatAed(finalTotals.tax, locale)}</span>
                      </div>
                      {finalTotals.vate > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{t("vat")}</span>
                          <span className="font-medium">{formatAed(finalTotals.vate, locale)}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-border/50">
                      <div className="flex justify-between items-baseline">
                        <span className="text-lg font-black">{t("total")}</span>
                        <div className="text-right">
                          <span className="text-2xl font-black text-primary">
                            {formatAed(finalTotals.remaining_to_pay, locale)}
                          </span>
                          {finalTotals.remaining_to_pay < finalTotals.original_total && (
                            <p className="text-[10px] text-muted-foreground line-through">
                              {formatAed(finalTotals.original_total, locale)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {selectedPaymentMethod === "wallet" && finalTotals.remaining_to_pay > 0 && (
                      <p className="text-xs text-destructive flex items-center justify-center gap-2  text-center">
                        <CircleAlert />{t("remainingAfterWallet", { amount: formatAed(finalTotals.remaining_to_pay, locale) })}
                      </p>
                    )}

                    {selectedPaymentPlanId && !isInstallmentAllowed && (
                      <p className="text-xs text-destructive flex items-center justify-center gap-2 text-center">
                        <CircleAlert />{t("installmentNotAllowedWithPartial")}
                      </p>
                    )}
                  </div>

                  <Button
                    className="w-full h-14 text-lg font-black rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all "
                    onClick={placeOrder}
                    disabled={placingOrder || (finalTotals.remaining_to_pay > 0.01 && !selectedPaymentMethod)}
                  >
                    {placingOrder ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>{t("processing")}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-5 h-5" />
                        <span>
                          {finalTotals.remaining_to_pay <= 0.01
                            ? t("completePayment")
                            : selectedPaymentMethod === "card"
                              ? t("payNow")
                              : selectedPaymentMethod === "wallet" && finalTotals.remaining_to_pay > 0
                                ? `${t("payWithWallet")} + ${formatAed(finalTotals.remaining_to_pay, locale)}`
                                : selectedPaymentMethod === "wallet"
                                  ? t("payWithWallet")
                                  : t("placeOrderNow")}
                        </span>
                      </div>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground">
                    <Shield className="w-3 h-3" />
                    <span>{t("secureSSL")}</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
                    <span>256-bit SSL</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
                    <span>PCI DSS</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}