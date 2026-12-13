"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Heart, Loader2, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/app/[locale]/supabase-client";
import type { Product } from "@/app/[locale]/types";
import { useShopCart } from "@/context/shop-cart-context";
import { buildCartSnapshotFromSelection } from "@/lib/shop/snapshot";
import { formatAed, getDiscountedUnitPrice } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function FavoritesPageContent() {
  const t = useTranslations("favorites");
  const locale = useLocale();
  const { cartReady, favoriteEntries, toggleFavorite, addToCart } = useShopCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const idKey = useMemo(
    () =>
      [...favoriteEntries.map((e) => e.productId)].sort().join(","),
    [favoriteEntries]
  );

  useEffect(() => {
    const ids = idKey ? idKey.split(",") : [];
    const load = async () => {
      if (ids.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("products")
          .select(
            ` *,
              categories(id, name),
              subcategories(id, name),
              variants(id, name,sup_title,price,stock,image_url)`
          )
          .in("id", ids)
          .eq("status", "active");
        if (error) throw error;
        const order = new Map(ids.map((id, i) => [id, i]));
        const list = ((data as Product[]) ?? []).sort(
          (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
        );
        setProducts(list);
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [idKey]);
  const handleDeleteFavourity = async (id : string) => {
    const {data,error} = await supabase.from("favorites")
    .delete()
    .eq("id",id)

  }
  if (!cartReady) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-16">
      <div className="max-w-[1540px] mx-auto px-4 sm:px-6 md:px-8 pt-24 md:pt-28">
        <header className="mb-10 md:mb-14 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-primary">
              {t("title")}
            </h1>
            <p className="text-xs md:text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground mt-2">
              {t("subtitle")}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("count", { count: favoriteEntries.length })}
          </p>
        </header>

        {loading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card/40 p-10 md:p-16 text-center space-y-6 max-w-xl mx-auto">
            <Heart className="h-14 w-14 mx-auto text-muted-foreground/40" />
            <p className="text-muted-foreground text-lg">{t("empty")}</p>
            <Button asChild className="rounded-xl h-12 px-8 font-bold shadow-lg shadow-primary/20">
              <Link href="/shop">{t("browse")}</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {products.map((product) => {
              const unit = getDiscountedUnitPrice(
                product.price,
                product.discount,
                product.discount_type
              );
              return (
                <article
                  key={product.id}
                  className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border border-border/50 bg-secondary/10 hover:border-primary/30 transition-colors"
                >
                  <Link
                    href={`/shop/${product.category_id}/${product.id}`}
                    className="relative w-full sm:w-40 aspect-[4/5] sm:aspect-square shrink-0 rounded-xl overflow-hidden bg-muted/30"
                  >
                    {product.main_image ? (
                      <Image
                        src={product.main_image}
                        alt={product.name}
                        fill
                        className="object-cover"
                        sizes="(max-width:640px) 100vw, 10rem"
                      />
                    ) : null}
                  </Link>
                  <div className="flex flex-col flex-1 min-w-0 gap-3">
                    <div className="flex justify-between gap-2 items-start">
                      <div className="min-w-0">
                        <Link
                          href={`/shop/${product.category_id}/${product.id}`}
                          className="font-bold text-lg text-foreground hover:text-primary transition-colors line-clamp-2"
                        >
                          {product.name}
                        </Link>
                        {product.short_description ? (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {product.short_description}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={ async() => {
                          await toggleFavorite(product.id);
                          toast.success(t("removedToast"));
                        }}
                        className="shrink-0 p-2 rounded-full hover:bg-destructive/10 text-destructive hover:text-destructive"
                        aria-label={t("removeFavorite")}
                      >
                        <Heart className="h-5 w-5 fill-current" />
                      </button>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                      <div className="font-black text-xl text-primary tabular-nums">
                        {product.discount > 0 ? (
                          <>
                            {formatAed(unit, locale)}
                            <span className="ml-2 text-sm text-muted-foreground line-through font-normal">
                              {formatAed(product.price, locale)}
                            </span>
                          </>
                        ) : (
                          formatAed(product.price, locale)
                        )}
                      </div>
                      <Button
                        size="sm"
                        className="rounded-xl font-bold gap-2"
                        disabled={product.stock <= 0}
                        onClick={() => {
                          addToCart({
                            collectionId: null,
                            vate: 0,
                            selectionType: "",
                            productId: product.id,
                            quantity: 1,
                            variantId: null,
                            colorId: null,
                            snapshot: buildCartSnapshotFromSelection(product, {}),
                          });
                          toast.success(t("addedToCart"));
                        }}
                      >
                        <ShoppingCart className="h-4 w-4" />
                        {t("addToCart")}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
