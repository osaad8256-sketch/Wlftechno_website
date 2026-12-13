"use client";

import { useEffect, useState, useRef } from "react";
import { useShopCart } from "@/context/shop-cart-context";
import { Check, CircleCheckBig, Copy, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/app/[locale]/supabase-client";
import { formatAed } from "@/lib/pricing";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { toast } from "sonner";
import { Translate } from "@/components/Translate";
import { motion } from "framer-motion";

type OrderRow = {
  id: string;
  order_number: string;
  total: number;
  wallet_amount?: number;
  gift_card_amount?: number;
  created_at: string;
};

type OrderItemRow = {
  id: string;
  name_snapshot: string;
  image_snapshot: string | null;
  unit_price: number;
  quantity: number;
  total_price: number;
};

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

const successVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: "spring" as const, stiffness: 200, damping: 20, delay: 0.1 },
  },
};

export function OrderSuccessContent({ orderId }: { orderId: string }) {
  const locale = useLocale();
  const t = useTranslations("orders");
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);

  const { clearCart } = useShopCart();
  const clearedRef = useRef(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (!session?.user) {
          setLoading(false);
          return;
        }

        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select("id, order_number, total, wallet_amount, gift_card_amount, created_at")
          .eq("id", orderId)
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (orderError) throw orderError;
        if (!orderData) {
          setOrder(null);
          setItems([]);
          setLoading(false);
          return;
        }

        const { data: itemData, error: itemError } = await supabase
          .from("order_items")
          .select("id, name_snapshot, image_snapshot, unit_price, quantity, total_price")
          .eq("order_id", orderId)
          .order("created_at", { ascending: true });

        if (itemError) throw itemError;

        setOrder(orderData as OrderRow);
        setItems((itemData || []) as OrderItemRow[]);

        // Clear the cart via context to ensure state and DB are synced correctly
        // Only clear once per order success view
        if (!clearedRef.current) {
          clearCart();
          clearedRef.current = true;
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [orderId, clearCart]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ repeat: Infinity, duration: 1, repeatType: "reverse" }}
        >
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </motion.div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-muted-foreground"
        >
          {t("noOrdersFound")}
        </motion.p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-20 pb-12 md:pt-24">
      <div className="max-w-4xl mx-auto px-4 md:px-6 space-y-6">
        {/* Success Card */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 md:p-8 shadow-sm"
        >
          <motion.div variants={itemVariants} className="flex flex-col items-center text-center mb-6">
            <motion.div
              variants={successVariants}
              className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-4 shadow-inner"
            >
              <CircleCheckBig className="w-14 h-14 text-emerald-600" />
            </motion.div>
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold uppercase text-emerald-800">
              {t("orderSuccess.completed")}
            </h1>
            <div className="w-12 h-0.5 bg-emerald-200 mt-3 rounded-full" />
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="space-y-2 text-center bg-white/50 rounded-xl p-4 mt-2"
          >
            <div className="flex justify-center items-center gap-3 text-sm text-emerald-700/80 flex-wrap">
              <span>{t("orderSuccess.orderNumber")}:</span>
              <span className="font-mono font-bold text-emerald-800">{order.order_number}</span>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  navigator.clipboard.writeText(order.order_number);
                  toast.success(t("orderSuccess.copied"));
                }}
                className="text-primary cursor-pointer hover:text-primary/80 transition-colors"
              >
                <Copy className="w-4 h-4" />
              </motion.button>
            </div>
            <p className="text-sm text-emerald-700/80">
              {t("orderSuccess.total")}:
              <span className="font-bold text-emerald-800 ml-1">{formatAed(order.total, locale)}</span>
            </p>
            {order.wallet_amount ? (
              <p className="text-xs text-emerald-600">
                {t("orderSuccess.paidViaWallet")}:
                <span className="font-semibold ml-1">{formatAed(order.wallet_amount, locale)}</span>
              </p>
            ) : null}
            {order.gift_card_amount ? (
              <p className="text-xs text-emerald-600">
                {t("orderSuccess.paidViaGiftCard")}:
                <span className="font-semibold ml-1">{formatAed(order.gift_card_amount, locale)}</span>
              </p>
            ) : null}
            {(order.wallet_amount || order.gift_card_amount) ? (
              <p className="text-xs text-emerald-700 mt-1 pt-1 border-t border-emerald-100">
                {t("orderSuccess.remainingViaCard")}:
                <span className="font-bold ml-1">
                  {formatAed(order.total - (order.wallet_amount || 0) - (order.gift_card_amount || 0), locale)}
                </span>
              </p>
            ) : null}
          </motion.div>
        </motion.div>

        {/* Order Items Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="rounded-2xl border border-border/60 p-6"
        >
          <h2 className="text-xl font-black text-primary mb-4">{t("orderSuccess.orderItems")}</h2>
          <div className="space-y-3">
            {items.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + index * 0.05, duration: 0.3 }}
                className="flex items-start gap-4 border border-border/50 rounded-xl p-4 hover:shadow-md transition-shadow"
              >
                {/* Product Image */}
                <div className="relative w-20 h-20 md:w-24 md:h-24 flex-shrink-0 rounded-xl overflow-hidden bg-gray-50">
                  <Image
                    fill
                    src={item.image_snapshot || "/placeholder-image.png"}
                    alt={item.name_snapshot || ""}
                    className="object-contain p-2"
                  />
                </div>

                {/* Product Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {/* Product Name with line clamp for long names */}
                      <p className="font-semibold text-sm md:text-base line-clamp-2 md:line-clamp-2 break-words">
                        <Translate text={item.name_snapshot} />
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <p className="text-xs text-muted-foreground">
                          {formatAed(item.unit_price, locale)}
                        </p>
                        <span className="text-xs text-muted-foreground">×</span>
                        <p className="text-xs font-medium text-primary">
                          {item.quantity}
                        </p>
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="font-bold text-base md:text-lg whitespace-nowrap">
                        {formatAed(item.total_price, locale)}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Button
              size="lg"
              asChild
              className="px-6 py-3 md:px-8 md:py-4 text-sm md:text-base rounded-xl transition-all duration-300 hover:scale-105"
            >
              <Link href={`/orders/${order.id}`}>{t("orderSuccess.trackOrder")}</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="px-5 py-3 md:px-6 md:py-4 text-sm md:text-base rounded-xl transition-all duration-300 hover:border-primary hover:bg-secondary hover:scale-105"
            >
              <Link href="/orders">{t("orderSuccess.viewAllOrders")}</Link>
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}