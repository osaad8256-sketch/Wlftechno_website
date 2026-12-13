"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  ArrowLeft,
  Truck,
  XCircle,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Clock,
  X,
  Upload,
  Undo2,
  CreditCard,
  TrendingUp,
  Gift,
  Tag,
  Wallet,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/app/[locale]/supabase-client";
import { formatAed } from "@/lib/pricing";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Translate } from "@/components/Translate";
import { PaymentDialog } from "./payment-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
type OrderRow = {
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

type ShippingMethod = {
  id: string;
  name: string;
  estimated_days: number | null;
  price: number;
};

type Address = {
  id: string;
  label?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  phone?: string | null;
};

type OrderItem = {
  id: string;
  name_snapshot: string;
  image_snapshot: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  discount_amount?: number;
  discount_type?: string;
  vate?: number;
};

type CancellationRequest = {
  id: string;
  reason: string;
  notes: string;
  status: string;
  created_at: string;
};

type ReturnRequest = {
  id: string;
  reason: string;
  notes: string;
  images: string[];
  status: string;
  created_at: string;
};

type InstallmentPlan = {
  id: string;
  name: string;
  months: number;
  Deposit: number;
  interest_rate: number;
  is_active: boolean;
};

const TIMELINE = ["pending", "processing", "shipped", "delivered"];

function formatAddress(address: Address | null) {
  if (!address) return "No address available";
  const parts = [
    address.label,
    address.address_line_1,
    address.address_line_2,
    address.city,
    address.state,
    address.country,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : address.id;
}

export function OrderDetailsContent({ orderId }: { orderId: string }) {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("orders");
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [shipping, setShipping] = useState<ShippingMethod | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [cancellationRequest, setCancellationRequest] = useState<CancellationRequest | null>(null);
  const [returnRequest, setReturnRequest] = useState<ReturnRequest | null>(null);
  const [installmentPlan, setInstallmentPlan] = useState<InstallmentPlan | null>(null);

  // Modal states
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showReturnDialog, setShowReturnDialog] = useState(false);
  const [showUndoCancelDialog, setShowUndoCancelDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelNotes, setCancelNotes] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [returnNotes, setReturnNotes] = useState("");
  const [returnImages, setReturnImages] = useState<File[]>([]);
  const [returnImagePreviews, setReturnImagePreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // حساب إجمالي الخصم من جميع المنتجات (مع مراعاة الكمية)
  const totalDiscount = useMemo(() => {
    return items.reduce((sum, item) => {
      const discountPerItem = item.discount_amount || 0;
      return sum + discountPerItem;
    }, 0);
  }, [items]);

  // حساب إجمالي الكمية
  const totalQuantity = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }, [items]);

  // حساب قيمة الشحن الصحيحة
  const shippingCost = useMemo(() => {
    return order?.shipping_price ?? shipping?.price ?? 0;
  }, [order, shipping]);

  // حساب السعر بعد الخصم
  const afterDiscount = useMemo(() => {
    return (order?.subtotal || 0) - totalDiscount;
  }, [order, totalDiscount]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data: authData } = await supabase.auth.getUser();
        if (!authData.user) {
          setLoading(false);
          return;
        }

        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select(`
            *,
            users (*),
            order_items (*),
            user_addresses (*),
            installment_plans (*),
            shipping_methods (*)
          `)
          .eq("id", orderId)
          .eq("user_id", authData.user.id)
          .maybeSingle();

        if (orderError) throw orderError;
        if (!orderData) {
          setOrder(null);
          setLoading(false);
          return;
        }

        setOrder(orderData as OrderRow);

        if (orderData.installment_plans) {
          setInstallmentPlan(orderData.installment_plans as InstallmentPlan);
        }

        const [itemRes, shippingRes, addressRes, cancelRes, returnRes] = await Promise.all([
          supabase
            .from("order_items")
            .select("*")
            .eq("order_id", orderId)
            .order("created_at", { ascending: true }),
          supabase
            .from("shipping_methods")
            .select("*")
            .eq("id", orderData.shipping_method_id)
            .maybeSingle(),
          supabase.from("user_addresses").select("*").eq("id", orderData.address_id).maybeSingle(),
          supabase
            .from("cancellation_requests")
            .select("*")
            .eq("order_id", orderId)
            .eq("user_id", authData.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("return_requests")
            .select("*")
            .eq("order_id", orderId)
            .eq("user_id", authData.user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (itemRes.error) throw itemRes.error;
        if (shippingRes.error) throw shippingRes.error;
        if (addressRes.error) throw addressRes.error;

        setItems((itemRes.data || []) as OrderItem[]);
        setShipping((shippingRes.data as ShippingMethod | null) ?? null);
        setAddress((addressRes.data as Address | null) ?? null);
        setCancellationRequest(cancelRes.data as CancellationRequest | null);
        setReturnRequest(returnRes.data as ReturnRequest | null);
      } catch (error) {
        console.error(error);
        toast.error("Error loading order details");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [orderId]);

  const canCancel = useMemo(() => {
    if (!order) return false;
    if (cancellationRequest) return false;
    if (order.status === "delivered") return false;
    if (order.status === "cancelled") return false;
    if (order.status === "shipped") return false;
    if (order.status === "pending" && order.cancellable_until) {
      return new Date() < new Date(order.cancellable_until);
    }
    return order.status === "pending" || order.status === "processing";
  }, [order, cancellationRequest]);

  const canUndoCancel = useMemo(() => {
    if (!cancellationRequest) return false;
    return cancellationRequest.status === "pending";
  }, [cancellationRequest]);

  const canReturn = useMemo(() => {
    if (!order) return false;
    if (returnRequest) return false;
    if (order.status !== "delivered") return false;
    if (!order.delivered_at) return false;
    const deliveredDate = new Date(order.delivered_at);
    const now = new Date();
    const daysSinceDelivery = (now.getTime() - deliveredDate.getTime()) / (1000 * 3600 * 24);
    return daysSinceDelivery <= 14;
  }, [order, returnRequest]);

  const canPay = useMemo(() => {
    if (!order) return false;
    const pendingStatuses = ["pending", "payment_pending", "payment_failed"];
    return pendingStatuses.includes(order.status) && order.payment_status !== "paid";
  }, [order]);

  const uploadImages = async (files: File[]): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    for (const file of files) {
      const fileExt = file.name.split(".").pop();
      const fileName = `${orderId}_${Date.now()}_${Math.random()}.${fileExt}`;
      const filePath = `returns/${Date.now()}/${fileName}`;

      const { error } = await supabase.storage
        .from("order-returns")
        .upload(filePath, file);

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from("order-returns")
        .getPublicUrl(filePath);

      uploadedUrls.push(publicUrl);
    }
    return uploadedUrls;
  };

  const handleCancelOrder = async () => {
    if (!cancelReason) {
      toast.error("Please select a reason");
      return;
    }

    setSubmitting(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("cancellation_requests")
        .insert({
          order_id: orderId,
          user_id: authData.user.id,
          reason: cancelReason,
          notes: cancelNotes,
          status: "pending",
        });

      if (error) throw error;

      const response = await fetch("/api/orders/cancel", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        },
        body: JSON.stringify({ orderId, reason: cancelReason, notes: cancelNotes, autoApprove: true }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to cancel order");
      }

      setShowCancelDialog(false);
      setCancelReason("");
      setCancelNotes("");

      toast.success("Order cancelled successfully");
      router.refresh();
    } catch (error) {
      console.error("Cancel error:", error);
      toast.error("Failed to cancel order");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUndoCancel = async () => {
    setSubmitting(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error("Not authenticated");

      const response = await fetch("/api/orders/undo-cancel", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        },
        body: JSON.stringify({ orderId, cancellationRequestId: cancellationRequest?.id }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to undo cancellation");
      }

      setShowUndoCancelDialog(false);
      toast.success("Cancellation reversed");
      router.refresh();
    } catch (error) {
      console.error("Undo cancel error:", error);
      toast.error("Failed to undo cancellation");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnOrder = async () => {
    if (!returnReason || !returnNotes) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error("Not authenticated");

      let imageUrls: string[] = [];
      if (returnImages.length > 0) {
        imageUrls = await uploadImages(returnImages);
      }

      const refundAmount = order?.total || 0;

      const { error } = await supabase
        .from("return_requests")
        .insert({
          order_id: orderId,
          user_id: authData.user.id,
          reason: returnReason,
          notes: returnNotes,
          images: imageUrls,
          status: "pending",
          order_amount: refundAmount,
          items_count: items.length,
          refund_amount: refundAmount,
          created_at: new Date().toISOString(),
        });

      if (error) throw error;

      setShowReturnDialog(false);
      setReturnImages([]);
      setReturnImagePreviews([]);
      setReturnReason("");
      setReturnNotes("");

      toast.success("Return request submitted");
      router.refresh();
    } catch (error) {
      console.error("Return error:", error);
      toast.error("Failed to submit return request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + returnImages.length > 5) {
      toast.error("Maximum 5 images allowed");
      return;
    }

    setReturnImages([...returnImages, ...files]);

    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReturnImagePreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setReturnImages(prev => prev.filter((_, i) => i !== index));
    setReturnImagePreviews(prev => prev.filter((_, i) => i !== index));
  };
  // أضف الدالة دي في الكود التاني بنفس الطريقة اللي في الكود الأول
  const calculateOrderTotals = useMemo(() => {
    if (!order || items.length === 0) {
      return {
        itemsSubtotal: 0,
        totalDiscount: 0,
        priceAfterDiscount: 0,
        taxAmount: 0,
        vatAmount: 0,
        interestAmount: 0,
        shippingCost: shippingCost || 0,
        walletDeduction: order?.wallet_amount || 0,
        giftCardDeduction: order?.gift_card_amount || 0,
        couponDeduction: order?.coupon_amount || 0,
        totalDeductions: 0,
        calculatedTotal: order?.total || 0,
        totalItems: 0,
      };
    }

    // ✅ احسب الـ itemsSubtotal من جمع total_price بتاع كل item
    let itemsSubtotal = 0;
    let totalDiscount = 0;

    items.forEach((item) => {
      const itemSubtotal = item.total_price || (item.unit_price * item.quantity);
      itemsSubtotal += itemSubtotal;

      // احسب الخصم لكل item
      if (item.discount_amount) {
        totalDiscount += item.discount_amount;
      }
    });

    const priceAfterDiscount = itemsSubtotal - totalDiscount;

    // ✅ استخدم القيم من الـ order نفسها
    const taxAmount = order?.tax || 0;
    const vatAmount = order?.vate || 0;
    const interestAmount = order?.total_interest || 0;
    const shippingAmount = shippingCost;

    // ✅ الخصومات الإضافية
    const walletDeduction = order?.wallet_amount || 0;
    const giftCardDeduction = order?.gift_card_amount || 0;
    const couponDeduction = order?.coupon_amount || 0;
    const totalDeductions = walletDeduction + giftCardDeduction + couponDeduction;

    // ✅ المجموع النهائي المحسوب
    const calculatedTotal = priceAfterDiscount + taxAmount + vatAmount + shippingAmount - totalDeductions;

    return {
      itemsSubtotal,
      totalDiscount,
      priceAfterDiscount,
      taxAmount,
      vatAmount,
      interestAmount,
      shippingCost: shippingAmount,
      walletDeduction,
      giftCardDeduction,
      couponDeduction,
      totalDeductions,
      calculatedTotal,
      totalItems: items.length,
    };
  }, [order, items, shippingCost]);
  const activeStep = useMemo(() => {
    if (!order) return -1;
    return TIMELINE.indexOf(order.status);
  }, [order]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <AlertCircle className="w-12 h-12 text-foreground/40" />
        <p className="text-lg text-foreground/60">Order not found.</p>
        <Button asChild variant="outline">
          <Link href="/orders">Back to Orders</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Content */}
        <section className="lg:col-span-8 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <Link href="/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:gap-3 transition-all duration-200">
              <ArrowLeft className="w-4 h-4" />
              Back to Orders
            </Link>

            <div className="flex items-center gap-3">
              {canPay && (
                <Button
                  variant="default"
                  onClick={() => setShowPaymentDialog(true)}
                  className="gap-2 bg-primary text-white hover:bg-primary/90"
                >
                  <CreditCard className="w-4 h-4" />
                  Pay Now
                </Button>
              )}
              {canUndoCancel && (
                <Button
                  variant="outline"
                  onClick={() => setShowUndoCancelDialog(true)}
                  className="gap-2 border-amber-200 text-amber-600"
                >
                  <Undo2 className="w-4 h-4" />
                  Undo Cancellation
                </Button>
              )}
              {canCancel && (
                <Button
                  variant="outline"
                  onClick={() => setShowCancelDialog(true)}
                  className="gap-2 border-rose-200 text-rose-600"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Order
                </Button>
              )}
              {canReturn && (
                <Button
                  variant="outline"
                  onClick={() => setShowReturnDialog(true)}
                  className="gap-2 border-amber-200 text-amber-600"
                >
                  <RefreshCw className="w-4 h-4" />
                  Return Order
                </Button>
              )}
            </div>
          </div>

          {/* Order Header */}
          <div className="rounded-2xl border-2 border-primary/10 p-6 bg-gradient-to-r from-primary/5 via-background to-background">
            <h1 className="text-3xl font-black text-primary tracking-tight">
              Order #{order.order_number}
            </h1>
            <p className="text-sm text-foreground/60 mt-1">
              Placed on {new Date(order.created_at).toLocaleString(locale, {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>

            {/* Status Timeline */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                {TIMELINE.map((step, index) => (
                  <div key={step} className="text-center flex-1">
                    <div
                      className={`mx-auto w-8 h-8 rounded-full border-2 flex items-center justify-center text-[11px] font-bold transition-all duration-300 ${index <= activeStep
                        ? "bg-primary text-primary-foreground border-primary shadow-md"
                        : "bg-background text-foreground/40 border-primary/20"
                        }`}
                    >
                      {index + 1}
                    </div>
                    <p className={`text-[10px] font-semibold mt-1.5 uppercase tracking-wide ${index <= activeStep ? "text-primary" : "text-foreground/40"
                      }`}>
                      {t(`status.${step}`)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="h-1.5 bg-primary/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-700 ease-out"
                  style={{
                    width: `${activeStep < 0 ? 0 : ((activeStep + 1) / TIMELINE.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Order Items */}
          <div className="rounded-2xl border-2 border-primary/10 p-6">
            <h2 className="text-xl font-black text-primary mb-4">
              Order Items ({totalQuantity} items)
            </h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-primary/10 p-3 hover:border-primary/20 hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-16 h-16 rounded-lg border border-primary/10 overflow-hidden bg-primary/5 flex-shrink-0">
                      {item.image_snapshot ? (
                        <img
                          src={item.image_snapshot}
                          alt={item.name_snapshot}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Truck className="w-6 h-6 text-primary/40" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">
                        <Translate text={item.name_snapshot} />
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <p className="text-xs text-foreground/50">
                          Qty: {item.quantity}
                        </p>
                        <p className="text-xs text-foreground/50">
                          {formatAed(item.unit_price, locale)} each
                        </p>
                        {item.discount_amount && item.discount_amount > 0 && (
                          <p className="text-xs text-green-600">
                            -{formatAed(item.discount_amount, locale)} discount
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-black text-primary">{formatAed(item.total_price, locale)}</p>
                    {item.unit_price && item.quantity && item.unit_price * item.quantity !== item.total_price && (
                      <p className="text-xs text-foreground/40 line-through">
                        {formatAed(item.unit_price * item.quantity, locale)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Cancellation Request Alert */}
          {cancellationRequest && (
            <div className={`rounded-xl p-4 border-2 transition-all ${cancellationRequest.status === 'approved' || cancellationRequest.status === 'completed'
              ? 'bg-rose-50 border-rose-200'
              : 'bg-amber-50 border-amber-200'
              }`}>
              <div className="flex items-start gap-3">
                {cancellationRequest.status === 'approved' || cancellationRequest.status === 'completed' ? (
                  <XCircle className="w-5 h-5 text-rose-600 mt-0.5 flex-shrink-0" />
                ) : (
                  <Clock className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <p className={`font-bold ${cancellationRequest.status === 'approved' || cancellationRequest.status === 'completed'
                    ? 'text-rose-600'
                    : 'text-amber-600'
                    }`}>
                    {cancellationRequest.status === 'approved' || cancellationRequest.status === 'completed'
                      ? 'Order Cancelled'
                      : 'Cancellation Request Pending'}
                  </p>
                  <p className="text-sm mt-1">Reason: {cancellationRequest.reason}</p>
                  {cancellationRequest.notes && (
                    <p className="text-xs mt-1 opacity-75">Note: {cancellationRequest.notes}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Return Request Alert */}
          {returnRequest && (
            <div className={`rounded-xl p-4 border-2 transition-all ${returnRequest.status === 'approved'
              ? 'bg-emerald-50 border-emerald-200'
              : returnRequest.status === 'rejected'
                ? 'bg-rose-50 border-rose-200'
                : 'bg-amber-50 border-amber-200'
              }`}>
              <div className="flex items-start gap-3">
                {returnRequest.status === 'approved' ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                ) : returnRequest.status === 'rejected' ? (
                  <XCircle className="w-5 h-5 text-rose-600 mt-0.5 flex-shrink-0" />
                ) : (
                  <Clock className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <p className={`font-bold ${returnRequest.status === 'approved'
                    ? 'text-emerald-600'
                    : returnRequest.status === 'rejected'
                      ? 'text-rose-600'
                      : 'text-amber-600'
                    }`}>
                    Return Request {
                      returnRequest.status === 'approved'
                        ? 'Approved'
                        : returnRequest.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending'
                    }
                  </p>
                  <p className="text-sm mt-1">Reason: {returnRequest.reason}</p>
                  {returnRequest.notes && (
                    <p className="text-xs mt-1 opacity-75">Note: {returnRequest.notes}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Shipping Info */}
          <div className="rounded-2xl border-2 border-primary/10 bg-primary text-primary-foreground p-5">
            <p className="text-xs uppercase tracking-widest opacity-80 font-bold">Courier</p>
            <p className="text-xl font-black mt-1">
              {shipping?.name ? <Translate text={shipping.name} /> : "Standard Shipping"}
            </p>
            <p className="text-sm opacity-90 mt-1 flex items-center gap-2">
              <Truck className="w-4 h-4" />
              ETA: {shipping?.estimated_days ? `${shipping.estimated_days} days` : "N/A"}
            </p>
            {shippingCost > 0 && (
              <p className="text-sm opacity-80 mt-2">
                Cost: {formatAed(shippingCost, locale)}
              </p>
            )}
          </div>

          {/* Order Summary - مع الحسابات الصحيحة */}
          <div className="rounded-2xl border-2 border-primary/10 p-5 space-y-3">
            <h3 className="text-lg font-black text-primary">Order Summary</h3>

            <div className="space-y-2">
              {/* Items Summary */}
              <div className="flex justify-between text-sm pb-2 border-b border-primary/10">
                <span className="text-foreground/60">Total Items</span>
                <span className="font-semibold">{totalQuantity} pieces</span>
              </div>

              {/* Items Subtotal (من الـ items نفسها مش من order.subtotal) */}
              <div className="flex justify-between text-sm">
                <span className="text-foreground/60">Items Subtotal</span>
                <span className="font-semibold">
                  {formatAed(items.reduce((sum, item) => sum + (item.total_price || (item.unit_price * item.quantity)), 0), locale)}
                </span>
              </div>

              {/* Product Discount (من الـ items) */}
              {totalDiscount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span className="flex items-center gap-1">
                    <Tag className="h-3 w-3" /> Product Discount
                  </span>
                  <span className="font-medium">-{formatAed(totalDiscount, locale)}</span>
                </div>
              )}

              {/* Price After Product Discount */}
              {totalDiscount > 0 && (
                <div className="flex justify-between text-sm pl-4">
                  <span className="text-foreground/40 text-xs">After product discount</span>
                  <span className="text-xs">{formatAed(afterDiscount, locale)}</span>
                </div>
              )}

              {/* Shipping */}
              <div className="flex justify-between text-sm">
                <span className="text-foreground/60 flex items-center gap-1">
                  <Truck className="h-3 w-3" /> Shipping
                </span>
                <span className="font-semibold">{formatAed(shippingCost, locale)}</span>
              </div>

              {/* Tax */}
              {order.tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-foreground/60">Tax</span>
                  <span className="font-semibold">{formatAed(order.tax, locale)}</span>
                </div>
              )}

              {/* VAT */}
              {order.vate > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-foreground/60">VAT</span>
                  <span className="font-semibold">{formatAed(order.vate, locale)}</span>
                </div>
              )}


              {/* ============ DEDUCTIONS SECTION ============ */}
              {((order.gift_card_amount || 0) > 0 ||
                (order.coupon_amount || 0) > 0 ||
                (order.wallet_amount || 0) > 0) && (
                  <div className="border-t border-primary/10 pt-2 mt-1">
                    <p className="text-xs font-semibold text-foreground/60 mb-2">
                      Deductions
                    </p>

                    {/* Gift Card */}
                    {(order.gift_card_amount || 0) > 0 && (
                      <div className="flex justify-between text-sm text-amber-600">
                        <span className="flex items-center gap-1">
                          <Gift className="h-3 w-3" /> Gift Card
                        </span>

                        <span className="font-medium">
                          -{formatAed(order.gift_card_amount || 0, locale)}
                        </span>
                      </div>
                    )}

                    {/* Coupon */}
                    {(order.coupon_amount || 0) > 0 && (
                      <div className="flex justify-between text-sm text-emerald-600">
                        <span className="flex items-center gap-1">
                          <Tag className="h-3 w-3" /> Coupon{" "}
                          {order.coupon_code && `(${order.coupon_code})`}
                        </span>

                        <span className="font-medium">
                          -{formatAed(order.coupon_amount || 0, locale)}
                        </span>
                      </div>
                    )}

                    {/* Wallet */}
                    {(order.wallet_amount || 0) > 0 && (
                      <div className="flex justify-between text-sm text-blue-600">
                        <span className="flex items-center gap-1">
                          <Wallet className="h-3 w-3" /> Wallet
                        </span>

                        <span className="font-medium">
                          -{formatAed(order.wallet_amount || 0, locale)}
                        </span>
                      </div>
                    )}

                    {/* Total Deductions */}
                    <div className="flex justify-between text-sm pt-1 border-t border-dashed border-primary/10 mt-1">
                      <span className="text-foreground/50 text-xs">
                        Total Deductions
                      </span>

                      <span className="text-xs font-medium text-red-500">
                        -
                        {formatAed(
                          (order.gift_card_amount || 0) +
                          (order.coupon_amount || 0) +
                          (order.wallet_amount || 0),
                          locale
                        )}
                      </span>
                    </div>
                  </div>
                )}

              <div className="flex justify-between font-black text-lg text-primary pt-3 border-t-2 border-primary/10 mt-2">
                <span>Total</span>
                <span>
                  {formatAed(items.reduce((sum, item) => sum + (item.total_price || (item.unit_price * item.quantity)), 0), locale)}

                </span>
              </div>

              {/* Installment Details */}
              {installmentPlan && order.type === "installment" && (
                <div className="pt-4 border-t-2 border-primary/10 space-y-2 bg-primary/5 p-3 rounded-lg mt-2">
                  <p className="text-xs font-bold text-primary uppercase tracking-wider mb-2">
                    Installment Plan: {installmentPlan.name}
                  </p>

                  <div className="flex justify-between text-xs">
                    <span className="text-foreground/50">Duration</span>
                    <span className="font-semibold">{installmentPlan.months} months</span>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="text-foreground/50">Interest Rate</span>
                    <span className="font-semibold text-primary">{installmentPlan.interest_rate}%</span>
                  </div>

                  {/* ✅ السعر بعد خصم المنتج (قبل أي إضافات) */}
                  <div className="flex justify-between text-xs pt-2 border-t border-primary/20">
                    <span className="text-foreground/50">Product Price (after discount)</span>
                    <span className="font-semibold">{formatAed(afterDiscount, locale)}</span>
                  </div>

                  {/* ✅ الفائدة المضافة على السعر */}
                  <div className="flex justify-between text-xs text-primary">
                    <span className="text-foreground/50">Interest Amount ({installmentPlan.interest_rate}%)</span>
                    <span className="font-semibold">
                      {formatAed((afterDiscount * installmentPlan.interest_rate) / 100, locale)}
                    </span>
                  </div>

                  {/* ✅ السعر بعد إضافة الفائدة */}
                  <div className="flex justify-between text-xs pt-1 border-b border-primary/20 pb-2">
                    <span className="text-foreground/50">Price with Interest</span>
                    <span className="font-semibold">
                      {formatAed(afterDiscount + (afterDiscount * installmentPlan.interest_rate) / 100, locale)}
                    </span>
                  </div>

                  {/* ✅ الدفعة المقدمة (Down Payment) */}
                  <div className="flex justify-between text-xs mt-2">
                    <span className="text-foreground/50">Down Payment ({installmentPlan.Deposit}%)</span>
                    <span className="font-semibold text-primary">
                      {formatAed((afterDiscount * installmentPlan.Deposit) / 100, locale)}
                    </span>
                  </div>

                  {/* ✅ القيمة المتبقية بعد الدفعة المقدمة (مع الفائدة) */}
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground/50">Remaining Balance</span>
                    <span className="font-semibold">
                      {formatAed(
                        (afterDiscount + (afterDiscount * installmentPlan.interest_rate) / 100) -
                        ((afterDiscount * installmentPlan.Deposit) / 100),
                        locale
                      )}
                    </span>
                  </div>

                  {/* ✅ الدفعة الشهرية */}
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground/50">Monthly Payment</span>
                    <span className="font-semibold text-primary text-sm">
                      {formatAed(
                        ((afterDiscount + (afterDiscount * installmentPlan.interest_rate) / 100) -
                          ((afterDiscount * installmentPlan.Deposit) / 100)) / installmentPlan.months,
                        locale
                      )}/month
                    </span>
                  </div>

                  {/* ✅ إجمالي المدفوعات */}
                  <div className="flex justify-between text-xs pt-2 border-t border-primary/20 mt-1">
                    <span className="text-foreground/50">Total to Pay (including interest)</span>
                    <span className="font-semibold">
                      {formatAed(
                        afterDiscount + (afterDiscount * installmentPlan.interest_rate) / 100,
                        locale
                      )}
                    </span>
                  </div>

                  {/* ✅ المقارنة بالسعر الأصلي */}
                  <div className="flex justify-between text-xs text-foreground/40 pt-1">
                    <span>Original price (without installment)</span>
                    <span>{formatAed(order.total + (order.gift_card_amount || 0) + (order.coupon_amount || 0) + (order.wallet_amount || 0), locale)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Info */}
            <div className="text-xs space-y-1 pt-3 border-t border-primary/10">
              <div className="flex justify-between">
                <span className="text-foreground/50">Payment Method:</span>
                <span className="font-semibold capitalize">{order.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground/50">Payment Status:</span>
                <span className={`font-semibold capitalize ${order.payment_status === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                  {order.payment_status}
                </span>
              </div>
              {order.paid_at && (
                <div className="flex justify-between">
                  <span className="text-foreground/50">Paid At:</span>
                  <span className="text-xs">
                    {new Date(order.paid_at).toLocaleDateString(locale)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Shipping Address */}
          <div className="rounded-2xl border-2 border-primary/10 p-5">
            <h3 className="text-sm font-black uppercase tracking-widest text-foreground/50 mb-3">
              Shipping Address
            </h3>
            {address ? (
              <div className="text-sm space-y-1">
                {address.address_line_1 && <p className="font-medium">{address.address_line_1}</p>}
                {address.address_line_2 && <p className="text-foreground/70">{address.address_line_2}</p>}
                <p className="text-foreground/70">
                  {address.city && `${address.city}, `}{address.state}
                </p>
                <p className="text-foreground/70">{address.country}</p>
                {address.phone && <p className="text-foreground/50 text-xs mt-2">📞 {address.phone}</p>}
              </div>
            ) : (
              <p className="text-sm text-foreground/50">No address available</p>
            )}
          </div>
        </aside>
      </div>

      {/* Cancel Order Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-primary">Cancel Order</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel order #{order.order_number}?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="cancel-reason" className="text-black">Reason *</Label>
              <Select value={cancelReason} onValueChange={setCancelReason}>
                <SelectTrigger id="cancel-reason">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="changed_mind">Changed my mind</SelectItem>
                  <SelectItem value="found_cheaper">Found cheaper elsewhere</SelectItem>
                  <SelectItem value="ordered_by_mistake">Ordered by mistake</SelectItem>
                  <SelectItem value="shipping_too_slow">Shipping too slow</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cancel-notes" className="text-black">Notes (optional)</Label>
              <Textarea
                id="cancel-notes"
                value={cancelNotes}
                onChange={(e) => setCancelNotes(e.target.value)}
                rows={3}
                placeholder="Additional details..."
                className="resize-none text-black"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Order
            </Button>
            <Button
              onClick={handleCancelOrder}
              disabled={submitting || !cancelReason}
              variant="destructive"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Cancel Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Undo Cancel AlertDialog */}
      <AlertDialog open={showUndoCancelDialog} onOpenChange={setShowUndoCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo Cancellation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reactivate your order.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Cancellation</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleUndoCancel}
              disabled={submitting}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Undo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Return Order Dialog */}
      <Dialog open={showReturnDialog} onOpenChange={setShowReturnDialog}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-primary">Return Order</DialogTitle>
            <DialogDescription>
              Request a return for order #{order.order_number}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="return-reason" className="text-black">Reason *</Label>
              <Select value={returnReason} onValueChange={setReturnReason}>
                <SelectTrigger id="return-reason">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="defective">Defective / damaged</SelectItem>
                  <SelectItem value="wrong_item">Wrong item</SelectItem>
                  <SelectItem value="size_issue">Wrong size</SelectItem>
                  <SelectItem value="not_as_described">Not as described</SelectItem>
                  <SelectItem value="changed_mind">Changed mind</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="return-notes" className="text-black">Details *</Label>
              <Textarea
                id="return-notes"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                rows={3}
                placeholder="Describe the issue..."
                className="text-black"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-black">Photos (up to 5)</Label>
              <div className="border-2 border-dashed border-primary/20 rounded-xl p-4 text-center hover:border-primary/40 transition-all cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                  id="return-images"
                />
                <label htmlFor="return-images" className="cursor-pointer flex flex-col items-center gap-2">
                  <Upload className="w-8 h-8 text-primary/40" />
                  <span className="text-sm text-primary">Click to upload</span>
                  <span className="text-xs text-foreground/40">PNG, JPG (max 5MB)</span>
                </label>
              </div>

              {returnImagePreviews.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  {returnImagePreviews.map((preview, idx) => (
                    <div key={idx} className="relative group">
                      <div className="aspect-square rounded-xl overflow-hidden border-2 border-primary/10 bg-primary/5">
                        <img
                          src={preview}
                          alt={`Photo ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <button
                        onClick={() => removeImage(idx)}
                        className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full p-1 hover:bg-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowReturnDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReturnOrder}
              variant="destructive"
              disabled={submitting || !returnReason || !returnNotes}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {order && (
        <PaymentDialog
          isOpen={showPaymentDialog}
          onClose={() => setShowPaymentDialog(false)}
          order={order}
          onSuccess={() => {
            router.refresh();
            setShowPaymentDialog(false);
          }}
        />
      )}
    </div>
  );
}