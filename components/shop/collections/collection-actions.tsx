"use client";

import { ShoppingBag, Heart, CreditCard, Loader2, Minus, Plus, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useShopCart } from "@/context/shop-cart-context";

interface CollectionActionsProps {
    collectionId: string;
    quantity: number;
    setQuantity: (q: number) => void;
    currentStock: number;
    unitPrice: number;
    isOutOfStock: boolean;
    onAddToCart: () => void;
    onBuyNow: () => void;
    onWishlist: () => void;
    t: any;
}

export function CollectionActions({
    collectionId,
    quantity,
    setQuantity,
    currentStock,
    unitPrice,
    isOutOfStock,
    onAddToCart,
    onBuyNow,
    onWishlist,
    t
}: CollectionActionsProps) {
    const [isAdding, setIsAdding] = useState(false);
    const [isBuying, setIsBuying] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const { isFavorite, toggleFavorite } = useShopCart();
    
    const favorite = isFavorite(collectionId);

    const handleAddToCart = async () => {
        setIsAdding(true);
        try {
            await onAddToCart();
            setIsSuccess(true);
            setTimeout(() => setIsSuccess(false), 2000);
        } finally {
            setIsAdding(false);
        }
    };

    const handleBuyNow = async () => {
        setIsBuying(true);
        try {
            await onBuyNow();
        } finally {
            setIsBuying(false);
        }
    };

    const handleWishlist = async () => {
        await toggleFavorite(collectionId, "collection");
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-muted-foreground">{t("quantity")}:</span>
                <div className="flex items-center border rounded-lg">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-r-none"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        disabled={quantity <= 1 || isOutOfStock}
                    >
                        <Minus className="w-4 h-4" />
                    </Button>
                    <div className="w-12 text-center font-medium border-x h-10 flex items-center justify-center">
                        {quantity}
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-l-none"
                        onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                        disabled={quantity >= currentStock || isOutOfStock}
                    >
                        <Plus className="w-4 h-4" />
                    </Button>
                </div>
                {currentStock > 0 && (
                    <span className="text-xs text-muted-foreground">
                        {currentStock} {t("inStock")}
                    </span>
                )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
                <Button
                    size="lg"
                    className="flex-1 h-14 text-base font-bold uppercase tracking-wider gap-3"
                    onClick={handleAddToCart}
                    disabled={isAdding || isOutOfStock}
                >
                    {isAdding ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isSuccess ? (
                        <CheckCircle className="w-5 h-5" />
                    ) : (
                        <ShoppingBag className="w-5 h-5" />
                    )}
                    {isSuccess ? t("added") : t("addToCart")}
                </Button>

                <Button
                    size="lg"
                    variant="outline"
                    className="flex-1 h-14 text-base font-bold uppercase tracking-wider gap-3"
                    onClick={handleBuyNow}
                    disabled={isBuying || isOutOfStock}
                >
                    {isBuying ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        <CreditCard className="w-5 h-5" />
                    )}
                    {t("buyNow")}
                </Button>

                <Button
                    size="lg"
                    variant="ghost"
                    className={cn(
                        "h-14 w-14 p-0",
                        favorite && "text-red-500 hover:text-red-600 hover:bg-red-50"
                    )}
                    onClick={handleWishlist}
                >
                    <Heart className={cn("w-6 h-6", favorite && "fill-current")} />
                </Button>
            </div>

            {isOutOfStock && (
                <p className="text-sm text-red-500 font-medium text-center">
                    {t("outOfStockMessage")}
                </p>
            )}
        </div>
    );
}