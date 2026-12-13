"use client";

import { Heart, Minus, Plus, ShoppingBag, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProductColor, Variant } from "@/app/[locale]/types";

interface ProductActionsProps {
    quantity: number;
    setQuantity: (q: number) => void;
    currentStock: number;
    isOutOfStock: boolean;
    requiresVariant: boolean;
    selectedVariant: Variant | null;
    requiresColor: boolean;
    selectedColor: ProductColor | null;
    isFavorite: boolean;
    onAddToCart: () => void;
    onBuyNow: () => void;
    onWishlist: () => void;
    t: any;
}

export function ProductActions({
    quantity,
    setQuantity,
    currentStock,
    isOutOfStock,
    requiresVariant,
    selectedVariant,
    requiresColor,
    selectedColor,
    isFavorite,
    onAddToCart,
    onBuyNow,
    onWishlist,
    t
}: ProductActionsProps) {
    return (
        <div className="space-y-6 pt-8 border-t border-border/40">
            {/* Quantity Selector */}
            <div className="space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/60">
                    {t("selectQuantity")}
                </label>
                <div className="flex items-center gap-6">
                    <div className="flex items-center rounded-2xl p-1 border border-secondary">
                        <button
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                            disabled={quantity <= 1 || isOutOfStock}
                            className="w-12 h-12 flex items-center justify-center cursor-pointer rounded-xl hover:bg-background transition-all disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-12 text-center font-black text-lg">
                            {quantity}
                        </span>
                        <button
                            onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                            disabled={quantity >= currentStock || isOutOfStock}
                            className="w-12 h-12 flex items-center justify-center cursor-pointer rounded-xl hover:bg-background transition-all disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    </div>
                    {currentStock > 0 && currentStock <= 5 && (
                        <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest animate-pulse">
                            {t("only")} {currentStock} {t("leftInStock")}
                        </p>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex flex-1 flex-col-reverse flex-col  gap-4">
                    <Button
                        onClick={onAddToCart}
                        disabled={isOutOfStock}
                        variant="outline"
                        aria-label="add to cart"
                        className="flex-1 rounded-2xl p-4 border-2 border-primary/20 font-black uppercase tracking-widest text-[10px] hover:bg-primary hover:text-white hover:border-primary transition-all group"
                    >
                        <ShoppingBag className="w-4 h-4 mr-2 group-hover:scale-110 transition-transform" />
                        {t("addToCart")}
                    </Button>
                    <Button
                        onClick={onBuyNow}
                        disabled={isOutOfStock}
                        variant="default"
                        aria-label="bey now"
                        className="flex-[1.5]  rounded-2xl p-4 font-black uppercase tracking-widest text-[10px] shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all"
                    >
                        <ShoppingCart />
                        {t("buyNow")}
                    </Button>
                </div>

                <Button
                    onClick={onWishlist}
                    variant="outline"
                    aria-label="add to wishlist"
                    className={cn(
                        "h-16 w-16 rounded-2xl border-2 transition-all group flex-shrink-0",
                        isFavorite ? "border-red-500 bg-red-50 text-red-500" : "border-primary/20 hover:border-red-500 hover:text-red-500"
                    )}
                >
                    <Heart className={cn(
                        "w-5 h-5 transition-transform group-hover:scale-110",
                        isFavorite && "fill-current"
                    )} />
                </Button>
            </div>

            {/* Selection Warning */}
            <div className="space-y-2">
                {requiresVariant && !selectedVariant && (
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest text-center">
                        {t("pleaseSelectVariantToContinue")}
                    </p>
                )}
                {requiresColor && !selectedColor && (
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest text-center">
                        {t("pleaseSelectColorToContinue")}
                    </p>
                )}
            </div>
        </div>
    );
}
