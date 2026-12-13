"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  ArrowRight,
  Inbox,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/app/[locale]/supabase-client";
import type { Product } from "@/app/[locale]/types";
import { useShopCart } from "@/context/shop-cart-context";
import { cartLineSubtotal, cartLineTax, formatAed, getDiscountedUnitPrice } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ProductCard } from "../product-card";
import { Input } from "../ui/input";
import type { Coupon } from "@/app/[locale]/types";
import { Translate } from "../Translate";
export function CartPageContent() {
  const t = useTranslations("cart");

  const locale = useLocale();
  const {
    cartReady,
    cartLines,
    updateQuantity,
    removeCartLine,
  } = useShopCart();
  const [upsell, setUpsell] = useState<Product[]>([]);
  const [upsellLoading, setUpsellLoading] = useState(true);

  const { subtotal, tax, total } = useMemo(() => {
    let s = 0;
    let tx = 0;
    for (const line of cartLines) {
      s += cartLineSubtotal(line.snapshot, line.quantity);
      tx += cartLineTax(line.snapshot, line.quantity);
    }

    return {
      subtotal: s,
      tax: tx,
      total: s + tx,
    };
  }, [cartLines]);

  useEffect(() => {
    const loadUpsell = async () => {
      if (!cartLines.length) {
        setUpsell([]);
        setUpsellLoading(false);
        return;
      }
      setUpsellLoading(true);
      try {
        const ids = [...new Set(cartLines.map((l) => l.productId).filter((id): id is string => !!id))];
        if (ids.length === 0) {
          // If only collections, just show featured products
          const { data: feat } = await supabase
            .from("products")
            .select(
              `id, name, main_image, price, discount, discount_type, short_description, stock, category_id,
              categories(name), product_colors(code, url_images)`
            )
            .eq("status", "active")
            .eq("is_featured", true)
            .limit(4);
          setUpsell((feat as unknown as Product[]) ?? []);
          setUpsellLoading(false);
          return;
        }
        const { data: rows, error } = await supabase
          .from("products")
          .select("category_id")
          .in("id", ids)
          .limit(1);
        if (error || !rows?.length) {
          const { data: feat } = await supabase
            .from("products")
            .select(
              `id, name, main_image, price, discount, discount_type, short_description, stock, category_id,
              categories(name), product_colors(code, url_images)`
            )
            .eq("status", "active")
            .eq("is_featured", true)
            .limit(4);
          setUpsell((feat as unknown as Product[]) ?? []);
          setUpsellLoading(false);
          return;
        }
        const catId = (rows[0] as { category_id: string }).category_id;
        const exclude = new Set(ids);
        console.log(catId)
        const { data: related } = await supabase
          .from("products")
          .select(
            `id, name, main_image, price, discount, discount_type, short_description, stock, category_id,
            categories(name), product_colors(code, url_images)`
          )
          .eq("status", "active")
          .eq("category_id", catId)
          .limit(24);
        const list = ((related as unknown as Product[]) ?? []).filter((p) => !exclude.has(p.id));
        setUpsell(list.slice(0, 4));
      } catch {
        setUpsell([]);
      } finally {
        setUpsellLoading(false);
      }
    };
    void loadUpsell();
  }, [cartLines]);

  if (!cartReady) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  };
  return (
    <div className="min-h-screen bg-background pb-24 md:pb-16">
      <div className="max-w-[1540px] mx-auto px-4 sm:px-6 md:px-8 pt-24 md:pt-28">
        <header className="mb-8 md:mb-12">
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-primary">
            {t("title")}
          </h1>
          <p className="text-xs md:text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground mt-2">
            {t("subtitle")}
          </p>
        </header>

        {cartLines.length === 0 ? (
          <div className="rounded-2xl border flex flex-col justify-center items-center border-secondary  p-10 md:p-16 text-center space-y-6">
            <div className="flex items-center justify-center border border-secondary p-5 rounded-full w-fit">
              <Inbox className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-lg">{t("empty")}</p>
            <Button asChild className="rounded-xl h-12 px-8 font-bold shadow-lg shadow-primary/20">
              <Link href="/shop">{t("continueShopping")}</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-4">
              {cartLines.map((line) => {
                const unit = getDiscountedUnitPrice(
                  line.snapshot.basePrice,
                  line.snapshot.discount,
                  line.snapshot.discountType
                );
                const lineTotal = cartLineSubtotal(line.snapshot, line.quantity);
                return (
                  <article
                    key={line.clientLineId}
                    className="flex flex-col sm:flex-row gap-4 sm:gap-6 p-4 sm:p-5 rounded-2xl bg-secondary/15 border border-border/40"
                  >
                    <div className="relative w-full sm:w-32 h-40 sm:h-32 shrink-0 rounded-xl overflow-hidden bg-muted/30">
                      {line.snapshot.discount > 0 && (
                        <div className="absolute top-2 left-2 z-10 bg-red-500 text-white text-[10px] font-black px-2 py-1 rounded-lg shadow-md">
                          {line.snapshot.discountType === "fixed"
                            ? `-AED ${line.snapshot.discount}`
                            : `-${line.snapshot.discount}%`}
                        </div>
                      )}
                      {line.snapshot.imageUrl ? (
                        <Image
                          src={line.snapshot.imageUrl}
                          alt={line.snapshot.name}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 100vw, 8rem"
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <h2 className="font-bold text-lg text-foreground leading-tight">
                            <Translate text={line.snapshot.name} />
                          </h2>
                          {line.snapshot.subtitle ? (
                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                              <Translate text={line.snapshot.subtitle} />
                            </p>
                          ) : null}
                          {line.snapshot.discount > 0 ? (
                            <p className="text-xs font-semibold text-primary/80 mt-1">
                              {t("unitPrice")}: {formatAed(unit, locale)}{" "}
                              <span className="text-muted-foreground line-through font-normal">
                                {formatAed(line.snapshot.basePrice, locale)}
                              </span>
                            </p>
                          ) : null}
                        </div>
                        <p className="text-lg font-black text-primary sm:text-right whitespace-nowrap">
                          {formatAed(lineTotal, locale)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 mt-auto">
                        <div className="inline-flex items-center rounded-full bg-background/80 border border-border/60 px-1">
                          <button
                            type="button"
                            className="p-2 rounded-full hover:bg-muted/50 transition-colors"
                            onClick={() =>
                              updateQuantity(line.clientLineId, line.quantity - 1)
                            }
                            aria-label={t("decreaseQty")}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            className="p-2 rounded-full hover:bg-muted/50 transition-colors"
                            onClick={() =>
                              updateQuantity(line.clientLineId, line.quantity + 1)
                            }
                            aria-label={t("increaseQty")}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCartLine(line.clientLineId)}
                          className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                          {t("remove")}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
              <div className="rounded-2xl bg-secondary/25 border border-secondary p-6 shadow-sm">
                <h2 className="text-xl font-black text-primary mb-6">{t("summary")}</h2>
                <dl className="space-y-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t("subtotal")}</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatAed(subtotal, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t("delivery")}</dt>
                    <dd className="font-semibold tabular-nums">{t("deliveryIncluded")}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t("estimatedTax")}</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatAed(tax, locale)}
                    </dd>
                  </div>
                  <div className="h-px bg-border/60 my-2" />
                  <div className="flex justify-between gap-4 items-baseline">
                    <dt className="text-base font-bold">{t("total")}</dt>
                    <dd className="text-2xl font-black text-primary tabular-nums">
                      {formatAed(total, locale)}
                    </dd>
                  </div>
                </dl>
                <Button
                  asChild
                  className="w-full mt-8 h-14 rounded-xl font-bold text-base gap-2 shadow-lg shadow-primary/25"
                >
                  <Link href="/checkout" className="inline-flex items-center justify-center gap-2">
                    {t("completePurchase")}
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </Button>
                <p className="mt-4 flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" />
                  {t("secureCheckout")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border border-secondary p-4 flex gap-3">
                  <ShieldCheck className="h-8 w-8 shrink-0 text-emerald-500" />
                  <div>
                    <p className="font-bold text-sm text-foreground">{t("trust1Title")}</p>
                    <p className="text-xs text-muted-foreground mt-1">{t("trust1Body")}</p>
                  </div>
                </div>
                <div className="rounded-xl border border border-secondary p-4 flex gap-3">
                  <Truck className="h-8 w-8 shrink-0 text-primary" />
                  <div>
                    <p className="font-bold text-sm text-foreground">{t("trust2Title")}</p>
                    <p className="text-xs text-muted-foreground mt-1">{t("trust2Body")}</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {cartLines.length > 0 && (
          <section className="mt-16 md:mt-24">

            {upsellLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : upsell.length === 0 ? null : (
              <div className="flex flex-col">
                <h2 className="text-2xl md:text-3xl font-black text-primary mb-8">
                  {t("completeAtmosphere")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-6">

                  {upsell.map((p) => {
                    const price = getDiscountedUnitPrice(
                      p.price,
                      p.discount,
                      p.discount_type
                    );
                    return (
                      <ProductCard product={p}></ProductCard>

                    );
                  })}
                </div>
              </div>

            )}
          </section>
        )}
      </div>
    </div>
  );
}
